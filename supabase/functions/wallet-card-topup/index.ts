import Stripe from 'npm:stripe@23.2.0';
import { createClient } from 'npm:@supabase/supabase-js@2';
import { serveWithSentry } from '../_shared/serveWithSentry.ts';

const uuid = /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  Response.json(body, { status, headers: cors });

serveWithSentry('wallet-card-topup', async request => {
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
  if (request.method !== 'POST') return json({ status: 'method_not_allowed' }, 405);
  try {
    const url = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const authorization = request.headers.get('Authorization');
    if (!url || !anonKey || !serviceKey) return json({ status: 'not_available' });
    if (!authorization) return json({ status: 'unauthenticated' }, 401);
    const auth = createClient(url, anonKey, { global: { headers: { Authorization: authorization } } });
    const { data: { user }, error: authError } = await auth.auth.getUser();
    if (authError || !user) return json({ status: 'unauthenticated' }, 401);

    const { action, requestId, amountCents, policyVersion } = await request.json();
    const providerKey = Deno.env.get('WALLET_STRIPE_API_KEY');
    const returnUrl = Deno.env.get('WALLET_STRIPE_RETURN_URL');
    const paymentMethods = Deno.env.get('WALLET_STRIPE_PAYMENT_CONFIGURATION');
    const enabled = Deno.env.get('WALLET_STRIPE_FUNDING_APPROVED') === 'true'
      && !!providerKey && !!returnUrl?.startsWith('https://') && !!paymentMethods;
    if (action === 'availability') return json({ status: enabled ? 'available' : 'not_available' });
    if (typeof requestId !== 'string' || !uuid.test(requestId)) return json({ status: 'invalid_request' }, 400);
    const db = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    if (action === 'status') {
      const { data, error } = await db.rpc('wallet_card_topup_status', { p_user: user.id, p_id: requestId });
      if (error) return json({ status: 'temporary_error' }, 503);
      return json(data ?? { status: 'unknown_request' });
    }
    if (action !== 'start' || !Number.isSafeInteger(amountCents) || amountCents < 1 || amountCents > 2147483647) {
      return json({ status: 'invalid_request' }, 400);
    }
    if (!enabled || !providerKey || !returnUrl || !paymentMethods) return json({ status: 'not_available' });
    const { data: reserved, error: reservationError } = await db.rpc('wallet_card_topup_reserve', {
      p_user: user.id, p_id: requestId, p_cents: amountCents, p_policy_version: policyVersion ?? null,
    });
    if (reservationError) return json({ status: 'temporary_error' }, 503);
    if (reserved?.status !== 'awaiting_payment') return json({ status: reserved?.status ?? 'temporary_error' });

    if (!Number.isSafeInteger(reserved.total_cents) || reserved.total_cents < amountCents) return json({ status: 'temporary_error' }, 503);

    const stripe = new Stripe(providerKey, { apiVersion: '2026-11-18.endive' as Stripe.LatestApiVersion });
    const session = reserved.session_id
      ? await stripe.checkout.sessions.retrieve(reserved.session_id)
      : await stripe.checkout.sessions.create({
        mode: 'payment',
        payment_method_configuration: paymentMethods,
        adaptive_pricing: { enabled: false },
        integration_identifier: 'wantiss_wallet_card_jrvkqhxp',
        success_url: returnUrl,
        cancel_url: returnUrl,
        customer_email: user.email,
        metadata: { wallet_topup: requestId },
        payment_intent_data: { metadata: { wallet_topup: requestId } },
        line_items: [{ price_data: {
          currency: 'usd', unit_amount: reserved.total_cents, product_data: { name: 'Wantiss Wallet top-up' },
        }, quantity: 1 }],
      }, { idempotencyKey: 'wallet-topup:' + requestId });

    const { data: attached, error: attachmentError } = await db.rpc('wallet_card_topup_attach', {
      p_user: user.id, p_id: requestId, p_session: session.id,
    });
    if (attachmentError || attached !== true) return json({ status: 'temporary_error' }, 503);
    if (session.status !== 'open' || !session.url) return json({ status: 'processing' });
    return json({ status: 'checkout', url: session.url });
  } catch {
    return json({ status: 'temporary_error' }, 503);
  }
});
