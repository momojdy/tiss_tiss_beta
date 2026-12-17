const twoDecimalCurrencies = new Set(['USD', 'HTG', 'DOP', 'CAD', 'PHP']);

type WalletPaymentTerms = {
  amount: unknown;
  currency: unknown;
  stripe_payment_intent_id: string | null;
};

type CapturedPayment = {
  id: string;
  status: string;
  currency: string;
  amount_received: number;
};

export function verifyMoneyRequestPayment(
  expectedIntent: string,
  payment: WalletPaymentTerms,
  captured: CapturedPayment,
) {
  if (captured.id !== expectedIntent || captured.status !== 'succeeded') {
    throw new Error('The Stripe PaymentIntent could not be verified.');
  }
  if (payment.stripe_payment_intent_id !== null && payment.stripe_payment_intent_id !== captured.id) {
    throw new Error('The wallet payment is linked to another PaymentIntent.');
  }

  const currency = typeof payment.currency === 'string' ? payment.currency.toUpperCase() : '';
  if (!twoDecimalCurrencies.has(currency) || captured.currency.toUpperCase() !== currency) {
    throw new Error('Captured currency does not match the wallet payment.');
  }

  const amount = typeof payment.amount === 'number' || typeof payment.amount === 'string'
    ? String(payment.amount)
    : '';
  const parts = /^(\d+)(?:\.(\d{1,2}))?$/.exec(amount);
  if (!parts) throw new Error('The wallet payment amount is invalid.');
  const minorUnits = BigInt(parts[1]) * 100n + BigInt((parts[2] ?? '').padEnd(2, '0'));
  if (minorUnits <= 0n || !Number.isSafeInteger(captured.amount_received) ||
      minorUnits !== BigInt(captured.amount_received)) {
    throw new Error('Captured amount does not match the wallet payment.');
  }
}
