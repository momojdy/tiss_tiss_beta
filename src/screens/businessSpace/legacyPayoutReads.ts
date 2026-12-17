import {rpc} from './BusinessSpaceShared';

export function isPayoutAmount(value: unknown): value is number | string {
  return (typeof value === 'number' || (typeof value === 'string' && !!value.trim()))
    && Number.isFinite(Number(value));
}

export async function readLegacyPayoutSummary(businessId: string, from: string, to: string) {
  const data = await rpc<{available?: unknown; pending?: unknown} | null>('dashboard_range', {
    p_business: businessId, p_from: from, p_to: to, p_feature: null,
  });
  if (!data || !isPayoutAmount(data.available) || !isPayoutAmount(data.pending)) {
    throw new Error('Payout summary unavailable.');
  }
  return {available: Number(data.available), pending: Number(data.pending)};
}
