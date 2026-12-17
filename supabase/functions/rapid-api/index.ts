import { serveWithSentry } from '../_shared/serveWithSentry.ts';
import { verifyMoneyRequestPayment } from '../_shared/moneyRequestPaymentVerification.ts';
import Stripe from "npm:stripe@18.5.0";
import {
  resolveGoodiesDisputeState,
  resolveGoodiesPaymentIntentState,
  resolveGoodiesRefundState,
} from "./goodiesStripeState.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const stripe = new Stripe(Deno.env.get("STRIPE_SECRET_KEY")!);

const cryptoProvider = Stripe.createSubtleCryptoProvider();

const supabase = createClient(
Deno.env.get("SUPABASE_URL")!,
Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!
);


async function reconcileGoodiesPaymentIntent(
  paymentIntent: Stripe.PaymentIntent,
  state: string,
  event: Stripe.Event,
  refundedAmountCents = 0,
) {
  const orderId = paymentIntent.metadata?.goodies_order_id;
  if (paymentIntent.metadata?.wantiss_purpose !== "goodies_order" || !orderId) return false;

  const { data: claimToken, error: claimError } = await supabase.rpc("claim_goodies_stripe_webhook_event", {
    p_event_id: event.id, p_event_type: event.type, p_livemode: event.livemode,
  });
  if (claimError) throw claimError;
  if (!claimToken) {
    const { data: existingStatus, error: statusError } = await supabase.rpc(
      "get_goodies_stripe_webhook_event_status",
      { p_event_id: event.id },
    );
    if (statusError) throw statusError;
    if (existingStatus === "processed") return true;
    // Do not acknowledge an in-flight delivery: Stripe should retry if its
    // original delivery fails before the stale-claim timeout.
    throw new Error("Stripe event is already being processed; retry delivery");
  }

  try {
    const { error } = await supabase.rpc("process_goodies_card_payment_event", {
      p_order_id: orderId,
      p_payment_intent_id: paymentIntent.id,
      p_event_state: state,
      p_amount_cents: paymentIntent.amount,
      p_currency: paymentIntent.currency,
      p_refunded_amount_cents: refundedAmountCents,
      p_event_created: event.created,
    });
    if (error) throw error;
    // A late successful payment for a terminal order sets payment_status to
    // refund_pending. The database trigger enqueues it for the refund worker.
    // Keep Stripe refund creation in that worker only to prevent competing
    // webhook and queue-worker refunds for the same PaymentIntent.
    const { error: completeError } = await supabase.rpc("complete_goodies_stripe_webhook_event", {
      p_event_id: event.id,
      p_claim_token: claimToken,
    });
    if (completeError) throw completeError;
  } catch (error) {
    await supabase.rpc("fail_goodies_stripe_webhook_event", {
      p_event_id: event.id,
      p_claim_token: claimToken,
      p_error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  }
  return true;
}
async function paymentIntentFromCharge(charge: Stripe.Charge) {
  const id = typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id;
  return id ? await stripe.paymentIntents.retrieve(id) : null;
}

async function paymentIntentFromRefund(refund: Stripe.Refund) {
  const chargeId = typeof refund.charge === "string" ? refund.charge : refund.charge?.id;
  const charge = chargeId ? await stripe.charges.retrieve(chargeId) : null;
  const refundPaymentIntent = typeof refund.payment_intent === "string"
    ? refund.payment_intent
    : refund.payment_intent?.id;
  const chargePaymentIntent = charge
    ? (typeof charge.payment_intent === "string" ? charge.payment_intent : charge.payment_intent?.id)
    : null;
  const paymentIntentId = refundPaymentIntent || chargePaymentIntent;
  const paymentIntent = paymentIntentId ? await stripe.paymentIntents.retrieve(paymentIntentId) : null;
  return paymentIntent;
}

async function succeededRefundAmountCents(paymentIntentId: string) {
  let total = 0;
  let startingAfter: string | undefined;
  for (;;) {
    const page = await stripe.refunds.list({
      payment_intent: paymentIntentId,
      limit: 100,
      ...(startingAfter ? { starting_after: startingAfter } : {}),
    });
    total += page.data.filter(refund => refund.status === "succeeded")
      .reduce((sum, refund) => sum + refund.amount, 0);
    if (!page.has_more) break;
    const last = page.data[page.data.length - 1];
    if (!last) throw new Error("Stripe refund history pagination did not advance");
    startingAfter = last.id;
  }
  return total;
}

serveWithSentry('rapid-api', async (req) => {
try {
const signature = req.headers.get("Stripe-Signature");

if (!signature) {
return new Response(
JSON.stringify({
success: false,
error: "Missing Stripe signature.",
}),
{
headers: { "Content-Type": "application/json" },
status: 400,
}
);
}

const body = await req.text();

let event: Stripe.Event;

try {
event = await stripe.webhooks.constructEventAsync(
body,
signature,
Deno.env.get("STRIPE_WEBHOOK_SECRET")!,
undefined,
cryptoProvider
);
} catch (error) {
console.error("Stripe signature verification failed:", error);

return new Response(
JSON.stringify({
success: false,
error: "Invalid Stripe signature.",
}),
{
headers: { "Content-Type": "application/json" },
status: 400,
}
);
}

console.log(`Stripe event received: ${event.id} (${event.type})`);

// Existing Stripe webhook: handle Goodies payments before money-request events.
if (event.type === "payment_intent.succeeded" ||
    event.type === "payment_intent.payment_failed" ||
    event.type === "payment_intent.canceled") {
  const receivedPi = event.data.object as Stripe.PaymentIntent;
  // Stripe events can arrive out of order. Re-read the canonical PaymentIntent
  // so an older failure snapshot cannot overwrite a later success or cancel.
  const pi = await stripe.paymentIntents.retrieve(receivedPi.id);
  const state = resolveGoodiesPaymentIntentState(event.type, pi.status);
  if (!state) {
    return new Response(JSON.stringify({success:true,goodies:true,ignored:true,state:pi.status}), {headers:{"Content-Type":"application/json"},status:200});
  }
  if (await reconcileGoodiesPaymentIntent(pi, state, event)) {
    return new Response(JSON.stringify({success:true,goodies:true,state}), {headers:{"Content-Type":"application/json"},status:200});
  }
}
if (event.type === "charge.refunded") {
  const charge = event.data.object as Stripe.Charge;
  const pi = await paymentIntentFromCharge(charge);
  if (pi?.metadata?.wantiss_purpose === "goodies_order" && pi.metadata.goodies_order_id) {
    const refundedAmountCents = await succeededRefundAmountCents(pi.id);
    if (await reconcileGoodiesPaymentIntent(pi, "refund_updated", event, refundedAmountCents)) {
      const state = resolveGoodiesRefundState(refundedAmountCents, pi.amount);
      return new Response(JSON.stringify({success:true,goodies:true,state}), {headers:{"Content-Type":"application/json"},status:200});
    }
  }
}
if (event.type === "refund.updated" || event.type === "refund.failed") {
  const refund = event.data.object as Stripe.Refund;
  const paymentIntent = await paymentIntentFromRefund(refund);
  if (paymentIntent?.metadata?.wantiss_purpose === "goodies_order" && paymentIntent.metadata.goodies_order_id) {
    const refundedAmountCents = await succeededRefundAmountCents(paymentIntent.id);
    if (await reconcileGoodiesPaymentIntent(paymentIntent, "refund_updated", event, refundedAmountCents)) {
      const state = resolveGoodiesRefundState(refundedAmountCents, paymentIntent.amount);
      return new Response(JSON.stringify({success:true,goodies:true,state}), {headers:{"Content-Type":"application/json"},status:200});
    }
  }
}

if (event.type === "charge.dispute.created" ||
    event.type === "charge.dispute.updated" ||
    event.type === "charge.dispute.closed" ||
    event.type === "charge.dispute.funds_reinstated" ||
    event.type === "charge.dispute.funds_withdrawn") {
  const receivedDispute = event.data.object as Stripe.Dispute;
  // A delayed dispute.created event must not undo a later dispute closure.
  const dispute = await stripe.disputes.retrieve(receivedDispute.id);
  const chargeId = typeof dispute.charge === "string" ? dispute.charge : dispute.charge.id;
  const charge = await stripe.charges.retrieve(chargeId);
  const pi = await paymentIntentFromCharge(charge);
  const state = resolveGoodiesDisputeState(dispute.status);
  if (pi && await reconcileGoodiesPaymentIntent(pi, state, event)) {
    return new Response(JSON.stringify({success:true,goodies:true,state}), {headers:{"Content-Type":"application/json"},status:200});
  }
}


// ==========================================================
// EXISTING MONEY REQUEST PAYMENT FLOW
// ==========================================================

if (event.type === "payment_intent.succeeded") {
const paymentIntent =
event.data.object as Stripe.PaymentIntent;

const moneyRequestId =
paymentIntent.metadata?.money_request_id;

if (!moneyRequestId) {
return new Response(
JSON.stringify({
success: true,
ignored: true,
reason: "No money_request_id metadata.",
}),
{
headers: { "Content-Type": "application/json" },
status: 200,
}
);
}

// The payment row was saved with no PaymentIntent ID
// because Stripe creates it only after checkout is confirmed.
// Find the Checkout Session for this PaymentIntent.
const sessions = await stripe.checkout.sessions.list({
payment_intent: paymentIntent.id,
limit: 1,
});

const sessionId = sessions.data[0]?.id;

if (!sessionId) {
throw new Error(
"Checkout session not found for Stripe PaymentIntent."
);
}

const { data: walletPayment, error: paymentError } =
await supabase
.from("wallet_payments")
.select("id, status, money_request_id, amount, currency, stripe_payment_intent_id")
.eq("money_request_id", moneyRequestId)
.eq(
"metadata->>stripe_checkout_session_id",
sessionId
)
.maybeSingle();

if (paymentError) {
throw paymentError;
}

if (!walletPayment) {
throw new Error(
"Wallet payment not found for Stripe checkout session."
);
}

const verifiedPaymentIntent =
await stripe.paymentIntents.retrieve(
paymentIntent.id
);

verifyMoneyRequestPayment(paymentIntent.id, walletPayment, verifiedPaymentIntent);

// Claim the unbound row without overwriting a concurrent binding.
if (walletPayment.stripe_payment_intent_id === null) {
  const { data: bound, error: updateError } = await supabase
    .from("wallet_payments")
    .update({ stripe_payment_intent_id: verifiedPaymentIntent.id })
    .eq("id", walletPayment.id)
    .is("stripe_payment_intent_id", null)
    .select("stripe_payment_intent_id")
    .maybeSingle();

  if (updateError) throw updateError;
  if (!bound) {
    const { data: concurrent, error: bindingError } = await supabase
      .from("wallet_payments")
      .select("stripe_payment_intent_id")
      .eq("id", walletPayment.id)
      .maybeSingle();
    if (bindingError) throw bindingError;
    if (concurrent?.stripe_payment_intent_id !== verifiedPaymentIntent.id) {
      throw new Error("The wallet payment binding changed before settlement.");
    }
  }
}

const {
data: settled,
error: settlementError,
} = await supabase.rpc(
"settle_card_money_request",
{
p_wallet_payment_id: walletPayment.id,
p_stripe_payment_intent_id:
verifiedPaymentIntent.id,
}
);

if (settlementError) {
throw settlementError;
}

return new Response(
JSON.stringify({
success: true,
settled: settled === true,
money_request_id: moneyRequestId,
payment_intent_id:
verifiedPaymentIntent.id,
}),
{
headers: { "Content-Type": "application/json" },
status: 200,
}
);
}

// ==========================================================
// SAVED CARD FLOW
// ==========================================================

if (event.type === "setup_intent.succeeded") {
const setupIntent =
event.data.object as Stripe.SetupIntent;

// --------------------------------------------------------
// Verify this SetupIntent belongs to Wantiss card saving
// --------------------------------------------------------

const wantissPurpose =
setupIntent.metadata?.wantiss_purpose;

const userId =
setupIntent.metadata?.wantiss_user_id;

if (
wantissPurpose !== "save_card" ||
!userId
) {
return new Response(
JSON.stringify({
success: true,
ignored: true,
reason:
"SetupIntent is not a Wantiss save-card operation.",
}),
{
headers: { "Content-Type": "application/json" },
status: 200,
}
);
}

// --------------------------------------------------------
// Verify Stripe Customer
// --------------------------------------------------------

const stripeCustomerId =
typeof setupIntent.customer === "string"
? setupIntent.customer
: setupIntent.customer?.id;

if (!stripeCustomerId) {
throw new Error(
"SetupIntent has no Stripe Customer."
);
}

const { data: stripeCustomerRecord, error: customerError } =
await supabase
.from("stripe_customers")
.select("user_id, stripe_customer_id")
.eq("user_id", userId)
.eq("stripe_customer_id", stripeCustomerId)
.maybeSingle();

if (customerError) {
throw customerError;
}

if (!stripeCustomerRecord) {
throw new Error(
"Stripe Customer does not belong to the Wantiss user."
);
}

// --------------------------------------------------------
// Get PaymentMethod from SetupIntent
// --------------------------------------------------------

const paymentMethodId =
typeof setupIntent.payment_method === "string"
? setupIntent.payment_method
: setupIntent.payment_method?.id;

if (!paymentMethodId) {
throw new Error(
"SetupIntent has no PaymentMethod."
);
}

const paymentMethod =
await stripe.paymentMethods.retrieve(
paymentMethodId
);

// --------------------------------------------------------
// Only cards are allowed by this flow
// --------------------------------------------------------

if (paymentMethod.type !== "card") {
throw new Error(
"SetupIntent returned a non-card PaymentMethod."
);
}

if (!paymentMethod.card) {
throw new Error(
"Stripe PaymentMethod does not contain card details."
);
}

// --------------------------------------------------------
// Verify the PaymentMethod belongs to this Customer
// --------------------------------------------------------

const paymentMethodCustomer =
typeof paymentMethod.customer === "string"
? paymentMethod.customer
: paymentMethod.customer?.id;

if (
paymentMethodCustomer !== stripeCustomerId
) {
throw new Error(
"PaymentMethod does not belong to the expected Stripe Customer."
);
}

// --------------------------------------------------------
// Idempotency check
// --------------------------------------------------------

const { data: existingPaymentMethod, error: existingError } =
await supabase
.from("user_payment_methods")
.select("id")
.eq(
"stripe_payment_method_id",
paymentMethod.id
)
.maybeSingle();

if (existingError) {
throw existingError;
}

if (existingPaymentMethod) {
console.log(
`PaymentMethod ${paymentMethod.id} already exists.`
);

return new Response(
JSON.stringify({
success: true,
saved: true,
already_exists: true,
payment_method_id: paymentMethod.id,
}),
{
headers: { "Content-Type": "application/json" },
status: 200,
}
);
}

// --------------------------------------------------------
// Save safe card metadata only
// NEVER store PAN or CVV
// --------------------------------------------------------

const { data: savedPaymentMethod, error: insertError } =
await supabase
.from("user_payment_methods")
.insert({
user_id: userId,
stripe_customer_id: stripeCustomerId,
stripe_payment_method_id: paymentMethod.id,
type: "card",
brand: paymentMethod.card.brand,
last4: paymentMethod.card.last4,
expiry_month: paymentMethod.card.exp_month,
expiry_year: paymentMethod.card.exp_year,
})
.select(
"id, type, brand, last4, expiry_month, expiry_year, is_default"
)
.single();

if (insertError) {
// A duplicate webhook delivery may race with another
// successful delivery. Treat the unique PaymentMethod
// constraint as an idempotent success.
if (insertError.code === "23505") {
console.log(
`PaymentMethod ${paymentMethod.id} was already saved.`
);

return new Response(
JSON.stringify({
success: true,
saved: true,
already_exists: true,
payment_method_id: paymentMethod.id,
}),
{
headers: {
"Content-Type": "application/json",
},
status: 200,
}
);
}

throw insertError;
}

console.log(
`Saved card ${paymentMethod.card.brand} ****${paymentMethod.card.last4} for user ${userId}.`
);

return new Response(
JSON.stringify({
success: true,
saved: true,
already_exists: false,
payment_method: savedPaymentMethod,
}),
{
headers: { "Content-Type": "application/json" },
status: 200,
}
);
}

// ==========================================================
// ALL OTHER STRIPE EVENTS
// ==========================================================

return new Response(
JSON.stringify({
success: true,
ignored: true,
event_type: event.type,
}),
{
headers: { "Content-Type": "application/json" },
status: 200,
}
);
} catch (error) {
console.error(
"Stripe webhook error:",
error
);

return new Response(
JSON.stringify({
success: false,
error: "Webhook processing failed.",
}),
{
headers: { "Content-Type": "application/json" },
status: 500,
}
);
}
});
