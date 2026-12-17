// Old direct PaymentIntents lack the reserved Checkout and its locked terms.
// The active app uses create-money-request-checkout for new card confirmations.
import { serveWithSentry } from "../_shared/serveWithSentry.ts";

serveWithSentry("create-money-request-payment", request => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
  };
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  return Promise.resolve(Response.json({ status: "quote_checkout_required" },
    { status: request.method === "POST" ? 409 : 405, headers }));
});
