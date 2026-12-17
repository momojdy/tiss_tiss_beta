import { createHmac, randomBytes } from "node:crypto";
import Stripe from "npm:stripe@18.5.0";
import { moneyRequestCheckoutParams, reconcileMoneyRequestStripe, type MoneyRequestDatabase } from "../_shared/moneyRequestStripe.ts";
import { verifyMoneyRequestPayment } from "../_shared/moneyRequestPaymentVerification.ts";

function equal(actual: unknown, expected: unknown) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error("Unexpected result: " + JSON.stringify(actual));
  }
}

function fixture({ direct = false, state = "refund_required", captureMinor = 60000, sessionId = "cs_test" } = {}) {
  const intent = {
    id: "pi_test", status: "succeeded", currency: "dop", amount_received: captureMinor,
    metadata: { purpose: "money_request", money_request_id: "request", ...(!direct && { wallet_payment_id: "payment" }) },
  } as unknown as Stripe.PaymentIntent;
  const calls: unknown[] = [];
  let providerRefunded = 0;
  let refundPending = false;
  const stripe = {
    checkout: { sessions: { list: () => Promise.resolve({ data: direct ? [] : [{ id: sessionId }] }) } },
    refunds: {
      async *list() {
        if (providerRefunded) yield { amount: providerRefunded, status: "succeeded" };
        if (refundPending) yield { amount: 60000, status: "pending" };
      },
      create: ({ amount }: { amount: number }, options: { idempotencyKey: string }) => {
        calls.push({ amount, idempotencyKey: options.idempotencyKey });
        providerRefunded += amount;
        return Promise.resolve({ status: "succeeded" });
      },
    },
  } as unknown as Stripe;
  const search = {
    select: () => search,
    eq: (key: string, val: string) => {
      calls.push([key, val]);
      return search;
    },
    maybeSingle: () => Promise.resolve({ data: { id: "payment", amount: "600.00", currency: "DOP",
      stripe_payment_intent_id: direct ? "pi_test" : null } }),
  };
  const db = {
    from: () => search,
    rpc: (name: string, arguments_: { p_refunded_minor: number }) => {
      calls.push([name, arguments_]);
      if (state !== "refund_required") return Promise.resolve({ data: { status: state } });
      return Promise.resolve({ data: { status: arguments_.p_refunded_minor === 60000 ? "refunded" : state,
        remaining_minor: 60000 - arguments_.p_refunded_minor } });
    },
  } as unknown as MoneyRequestDatabase;
  return { intent, calls,
    reconcile: (approved: boolean, verified = intent) => reconcileMoneyRequestStripe(db, stripe, verified, approved),
    setRefunded: (amount: number) => { providerRefunded = amount; }, setPending: () => { refundPending = true; } };
}

Deno.test("Checkout preserves exact local currency and disables provider conversion", () => {
  for (const currency of ["USD", "HTG", "DOP", "CAD", "PHP"]) {
    const params = moneyRequestCheckoutParams("request", "payment", 60000, currency,
      "https://example.test/paid", "https://example.test/unpaid");
    equal(params.adaptive_pricing?.enabled, false);
    equal(params.line_items?.[0].price_data?.currency, currency.toLowerCase());
    equal(params.line_items?.[0].price_data?.unit_amount, 60000);
    equal(params.payment_intent_data?.metadata, params.metadata);
  }
});

Deno.test("uncredited capture refunds only the unpaid remainder with stable provider idempotency", async () => {
  const item = fixture();
  item.setRefunded(10000);
  equal((await item.reconcile(true))?.status, "refunded");
  equal((await item.reconcile(true))?.status, "refunded");
  equal(item.calls.filter(call => !Array.isArray(call)), [{ amount: 50000, idempotencyKey: "money-request-uncredited:payment:10000" }]);
});

Deno.test("pending, approval-gated and already credited refunds make no provider mutation", async () => {
  const gated = fixture();
  equal((await gated.reconcile(false))?.status, "refund_required");
  const pending = fixture();
  pending.setPending();
  equal((await pending.reconcile(true))?.status, "refund_required");
  const credited = fixture({ state: "credited_refund_review" });
  credited.setRefunded(60000);
  equal((await credited.reconcile(true))?.status, "credited_refund_review");
  for (const item of [gated, pending, credited]) equal(item.calls.every(Array.isArray), true);
});

Deno.test("canonical Checkout and previously bound direct intents carry different database bindings", async () => {
  const checkout = fixture({ state: "credited" });
  await checkout.reconcile(false);
  equal(checkout.calls[1], ["metadata->>stripe_checkout_session_id", "cs_test"]);
  equal((checkout.calls[2] as [string, { p_session: string }])[1].p_session, "cs_test");
  const direct = fixture({ direct: true, state: "credited" });
  await direct.reconcile(false);
  equal(direct.calls[1], ["stripe_payment_intent_id", "pi_test"]);
  equal((direct.calls[2] as [string, { p_session: null }])[1].p_session, null);
});

Deno.test("capture validation rejects a provider amount or currency mismatch before the database", async () => {
  const wrong = fixture({ captureMinor: 59999 });
  let rejected = false;
  try { await wrong.reconcile(true); } catch { rejected = true; }
  equal(rejected, true);
  equal(wrong.calls.length, 2);
  rejected = false;
  try {
    verifyMoneyRequestPayment(wrong.intent.id, { amount: "600.00", currency: "PHP", stripe_payment_intent_id: null },
      { ...wrong.intent, amount_received: 60000 });
  } catch { rejected = true; }
  equal(rejected, true);
});

Deno.test("a signed money request callback retains exact capture terms and rejects changed bytes", async () => {
  const item = fixture({ state: "credited" });
  const signer = new Stripe("sk_test_local_signature_verification_only");
  const secret = randomBytes(32).toString("hex");
  const provider = Stripe.createSubtleCryptoProvider();
  const event = { id: "evt_money_fixture", type: "payment_intent.succeeded", object: "event",
    data: { object: item.intent }, livemode: false };
  const body = JSON.stringify(event);
  const at = Math.floor(Date.now() / 1000);
  const signature = "t=" + at + ",v1=" + createHmac("sha256", secret).update(at + "." + body).digest("hex");
  let rejected = false;
  try { await signer.webhooks.constructEventAsync(body + " ", signature, secret, undefined, provider); }
  catch { rejected = true; }
  equal(rejected, true);
  equal(item.calls, []);
  const verified = await signer.webhooks.constructEventAsync(body, signature, secret, undefined, provider);
  equal(verified.data.object, item.intent);
  equal((await item.reconcile(false, verified.data.object as Stripe.PaymentIntent))?.status, "credited");
  const args = (item.calls[2] as [string, { p_amount_minor: number; p_currency: string }])[1];
  equal([args.p_amount_minor, args.p_currency], [60000, "dop"]);
});
