import { supabase } from './supabase';

export const defaultWalletPricing = {
  version: 1,
  standard_withdrawal_htg: 50000,
  enhanced_withdrawal_htg: 500000,
  withdrawal_fee_bps: 200,
  mobile_min_cents: 5000,
  digital_min_cents: 5000,
  bank_min_cents: 1000,
  card_min_cents: 1000,
  mobile_fee_bps: 0,
  digital_fee_bps: 0,
  bank_fee_bps: 0,
  card_fee_bps: 0,
};
export type WalletPricing = typeof defaultWalletPricing;

export async function readWalletPricing(): Promise<WalletPricing> {
  const { data, error } = await supabase.rpc('get_wallet_pricing_policy');
  if (error || !data || !Object.keys(defaultWalletPricing).every(key => Number.isSafeInteger(data[key]))) {
    throw error ?? new Error('Wallet pricing is unavailable.');
  }
  return data;
}
