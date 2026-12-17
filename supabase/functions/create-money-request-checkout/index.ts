import Stripe from "npm:stripe@18.5.0";
import { createClient } from "npm:@supabase/supabase-js@2";
import { serveWithSentry } from "../_shared/serveWithSentry.ts";
import { moneyRequestCheckoutParams } from "../_shared/moneyRequestStripe.ts";

const id = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const json = (body: unknown, status = 200) => Response.json(body, { status, headers: cors });

serveWithSentry("create-money-request-checkout", async request => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers: cors });
  if (request.method !== "POST") return json({ status: "method_not_allowed" }, 405);
  try {
    const authorization = request.headers.get("Authorization");
    const url = Deno.env.get("SUPABASE_URL");
    const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
    const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    if (!authorization || !url || !anonKey || !serviceKey) return json({ status: "unauthenticated" }, 401);
    const auth = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
    const { data: { user }, error: authError } = await auth.auth.getUser();
    if (authError || !user || user.is_anonymous) return json({ status: "unauthenticated" }, 401);
    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) return json({ status: "invalid_request" }, 400);

    const providerKey = Deno.env.get("STRIPE_SECRET_KEY");
    const successUrl = Deno.env.get("WANTISS_MONEY_REQUEST_SUCCESS_URL");
    const cancelUrl = Deno.env.get("WANTISS_MONEY_REQUEST_CANCEL_URL");
    const enabled = Deno.env.get("WANTISS_MONEY_REQUEST_CARD_APPROVED") === "true";
    if (!enabled || !providerKey || !successUrl?.startsWith("https://") || !cancelUrl?.startsWith("https://")) {
      return json({ status: "not_available" });
    }
    if (body.action === "availability") return json({ status: "available" });
    const requestId = body.money_request_id;
    const quoteId = body.quote_id;
    if (typeof requestId !== "string" || !id.test(requestId) || typeof quoteId !== "string" || !id.test(quoteId)) {
      return json({ status: "refresh_quote" }, 409);
    }

    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: reserved, error } = await db.rpc("reserve_money_request_checkout", {
      p_payer: user.id, p_request_id: requestId, p_quote_id: quoteId,
    });
    if (error?.code === "PT409") return json({ status: "refresh_quote" }, 409);
    if (error?.code === "42501") return json({ status: "unavailable" }, 403);
    if (error || !reserved) return json({ status: "temporary_error" }, 503);
    if (reserved.status !== "reserved") return json({ status: reserved.status });

    const stripe = new Stripe(providerKey);
    const session = reserved.session_id ? await stripe.checkout.sessions.retrieve(reserved.session_id)
      : await stripe.checkout.sessions.create(
        moneyRequestCheckoutParams(requestId, reserved.payment_id, reserved.amount_minor, reserved.currency, successUrl, cancelUrl),
        { idempotencyKey: "money-request-checkout:" + reserved.payment_id },
      );
    if (session.metadata?.wallet_payment_id !== reserved.payment_id ||
        session.metadata?.money_request_id !== requestId ||
        session.amount_total !== reserved.amount_minor || session.currency?.toUpperCase() !== reserved.currency) {
      return json({ status: "temporary_error" }, 503);
    }
    const { data: attached, error: attachError } = await db.rpc("attach_money_request_checkout", {
      p_payment: reserved.payment_id, p_session: session.id,
    });
    if (attachError) return json({ status: "temporary_error" }, 503);
    if (!attached) return json({ status: "processing" });
    if (session.status === "expired" && session.payment_status === "unpaid") {
      const { error: expireError } = await db.rpc("expire_money_request_checkout", {
        p_payment: reserved.payment_id, p_session: session.id,
      });
      return expireError ? json({ status: "temporary_error" }, 503) : json({ status: "refresh_quote" });
    }
    if (session.status !== "open" || !session.url) return json({ status: "processing" });
    return json({ status: "checkout", success: true, checkout_url: session.url,
      checkout_session_id: session.id, money_request_id: requestId });
  } catch {
    return json({ status: "temporary_error" }, 503);
  }
});
