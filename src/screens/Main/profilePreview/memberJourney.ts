const millisecondsPerDay = 24 * 60 * 60 * 1000;
export const memberDaysRoute = 'journey-days';

export function readMemberTenure(createdAt?: string | null, now = Date.now()) {
  const joinedAt = createdAt ? new Date(createdAt) : undefined;
  const started = joinedAt?.getTime();
  if (!joinedAt || started === undefined || !Number.isFinite(started) || started > now) return null;
  return { joinedAt, days: Math.floor((now - started) / millisecondsPerDay) };
}

export const journeyFinanceLabels = {
  total_saved: 'Total saved',
  year_savings: 'Year savings',
  month_spend: 'Month spend',
} as const;

export type JourneyFinanceMetric = keyof typeof journeyFinanceLabels;
export type JourneyFinanceRow = {
  feature: string;
  currency: string;
  total_saved: number;
  year_savings: number;
  month_spend: number;
  dates_incomplete: boolean;
};
export type JourneyFinanceState =
  | { status: 'loading' | 'error' }
  | { status: 'ready'; rows: JourneyFinanceRow[] };

export function isJourneyFinanceMetric(value: string): value is JourneyFinanceMetric {
  return Object.prototype.hasOwnProperty.call(journeyFinanceLabels, value);
}

export function journeyCurrencyTotals(rows: JourneyFinanceRow[], metric: JourneyFinanceMetric) {
  const totals = new Map<string, number>();
  for (const row of rows) {
    const cents = Math.round(row[metric] * 100);
    if (cents > 0) totals.set(row.currency, (totals.get(row.currency) ?? 0) + cents);
  }
  return [...totals].map(([currency, cents]) => ({ currency, amount: cents / 100 }));
}

export function formatJourneyMoney(amount: number, currency: string, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency, currencyDisplay: 'code' }).format(amount);
}
