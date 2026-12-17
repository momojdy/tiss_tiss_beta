import type Stripe from "npm:stripe@18.5.0";
import { verifyMoneyRequestPayment } from "./moneyRequestPaymentVerification.ts";

type Settlement = {
  status: "credited" | "credited_refund_review" | "refund_required" | "refunded";
  remaining_minor?: number;
};
type Payment = {
  id: string;
  amount: unknown;
  currency: unknown;
  stripe_payment_intent_id: string | null;
};
type PaymentLookup = {
  eq(key: string, value: string): PaymentLookup;
  maybeSingle(): PromiseLike<{ data: Payment | null; error: unknown }>;
};
type Capture = {
  p_payment: string;
  p_intent: string;
  p_session: string | null;
  p_amount_minor: number;
  p_currency: string;
  p_refunded_minor: number;
};
export type MoneyRequestDatabase = {
  from(table: "wallet_payments"): { select(columns: string): PaymentLookup };
  rpc(name: "record_money_request_capture", capture: Capture): PromiseLike<{ data: Settlement | null; error: unknown }>;
};

export function moneyRequestCheckoutParams(
  requestId: string,
  paymentId: string,
  amountMinor: number,
  currency: string,
  successUrl: string,
  cancelUrl: string,
): Stripe.Checkout.SessionCreateParams {
  if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0 ||
      !["USD", "HTG", "DOP", "CAD", "PHP"].includes(currency)) {
    throw new Error("Invalid reserved money request");
  }
  const metadata = { purpose: "money_request", money_request_id: requestId, wallet_payment_id: paymentId };
  return {
    mode: "payment",
    payment_method_types: ["card"],
    adaptive_pricing: { enabled: false },
    metadata,
    payment_intent_data: { metadata },
    success_url: successUrl,
    cancel_url: cancelUrl,
    line_items: [{
      price_data: {
        currency: currency.toLowerCase(),
        unit_amount: amountMinor,
        product_data: { name: "Wantiss Money Request" },
      },
      quantity: 1,
    }],
  };
}

async function refundSnapshot(stripe: Stripe, intent: string) {
  let refunded = 0;
  let pending = false;
  for await (const refund of stripe.refunds.list({ payment_intent: intent, limit: 100 })) {
    if (refund.status === "succeeded") refunded += refund.amount;
    if (refund.status === "pending" || refund.status === "requires_action") pending = true;
  }
  return { refunded, pending };
}

export async function reconcileMoneyRequestStripe(
  db: MoneyRequestDatabase, stripe: Stripe, intent: Stripe.PaymentIntent, allowRefund: boolean,
): Promise<Settlement | null> {
  const requestId = intent.metadata?.money_request_id;
  if (!requestId || intent.status !== "succeeded") return null;
  const sessions = await stripe.checkout.sessions.list({ payment_intent: intent.id, limit: 1 });
  const session = sessions.data[0];
  const candidates = db.from("wallet_payments")
    .select("id,amount,currency,stripe_payment_intent_id")
    .eq("money_request_id", requestId);
  // Legacy direct intents are eligible only when they already have an exact
  // stored binding. New payments use the reserved Checkout session.
  if (!session && intent.metadata.purpose !== "money_request") throw new Error("Money request Checkout session unavailable");
  const { data: payment, error } = await (session
    ? candidates.eq("metadata->>stripe_checkout_session_id", session.id)
    : candidates.eq("stripe_payment_intent_id", intent.id)).maybeSingle();
  if (error || !payment) throw new Error("Money request payment binding unavailable");
  if (intent.metadata.wallet_payment_id && intent.metadata.wallet_payment_id !== payment.id) {
    throw new Error("Money request payment metadata does not match");
  }
  verifyMoneyRequestPayment(intent.id, payment, intent);

  const record = async (refundedMinor: number): Promise<Settlement> => {
    const { data, error } = await db.rpc("record_money_request_capture", {
      p_payment: payment.id, p_intent: intent.id, p_session: session?.id ?? null,
      p_amount_minor: intent.amount_received, p_currency: intent.currency, p_refunded_minor: refundedMinor,
    });
    if (error || !data) throw new Error("Money request capture could not be reconciled");
    return data;
  };

  const provider = await refundSnapshot(stripe, intent.id);
  const result = await record(provider.refunded);
  if (result.status !== "refund_required" || !allowRefund || provider.pending) return result;
  const remaining = result.remaining_minor;
  if (!Number.isSafeInteger(remaining) || !remaining || remaining !== intent.amount_received - provider.refunded) {
    // A concurrent refund changed the recorded amount. A fresh provider read can reconcile it.
    throw new Error("Money request refund balance changed");
  }
  const refund = await stripe.refunds.create({
    payment_intent: intent.id,
    amount: remaining,
    metadata: { purpose: "uncredited_money_request", wallet_payment_id: payment.id },
  }, { idempotencyKey: "money-request-uncredited:" + payment.id + ":" + provider.refunded });
  if (refund.status !== "succeeded") return result;
  const settled = await refundSnapshot(stripe, intent.id);
  return await record(settled.refunded);
}
