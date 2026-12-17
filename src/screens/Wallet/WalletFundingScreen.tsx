import { defaultWalletPricing, readWalletPricing } from '../../lib/walletPricingPolicy';
import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import WalletWithdrawalLimit from './WalletWithdrawalLimit';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { supabase } from '../../lib/supabase';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';

export type WalletFundingKind = 'topup' | 'withdraw' | 'utility';
const titles = { topup: 'Top up', withdraw: 'Withdraw', utility: 'Utility' } as const;
const statusText: Record<string, string> = {
  not_available: 'Card top-ups are unavailable until Stripe approves Wallet funding.',
  amount_out_of_range: 'Enter an amount within the current card top-up limits.',
  policy_changed: 'Wallet pricing changed. Review the updated fee before continuing.',
  identity_required: 'Verify your identity in Wallet Account to continue.',
  rate_unavailable: 'The HTG exchange rate is unavailable. Try again later.',
  pending_topup: 'You have a pending top-up. Check its status before starting another.',
  awaiting_payment: 'Stripe is waiting for payment confirmation.',
  processing: 'Payment is still being confirmed.',
  held: 'Stripe confirmed payment. The funds are pending release.',
  credited: 'Your top-up was credited.',
  review: 'This top-up is under review.',
  expired: 'This checkout session expired.',
  failed: 'Payment failed. You can start a new top-up.',
  wallet_unavailable: 'This Wallet cannot receive top-ups.',
  temporary_error: 'Could not confirm top-up status. Try again.',
};

function requestKey() {
  return globalThis.crypto?.randomUUID?.()
    ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, letter => {
      const value = Math.floor(Math.random() * 16);
      return (letter === 'x' ? value : (value & 3) | 8).toString(16);
    });
}

export default function WalletFundingScreen({ kind, onBack }: { kind: WalletFundingKind; onBack: () => void }) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletfundingscreen");

  const { styles, dark } = useWalletTheme(lightStyles);
  const [available, setAvailable] = useState(false);
  const [loading, setLoading] = useState(kind === 'topup');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [pricing, setPricing] = useState(defaultWalletPricing);
  const [pricingReady, setPricingReady] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const pending = useRef<{ id: string; cents: number; version: number } | null>(null);
  const locked = useRef(false);

  useEffect(() => {
    if (kind === 'utility') return;
    let active = true;
    void readWalletPricing().then(value => { if (active) { setPricing(value); setPricingReady(true); } }).catch(() => undefined);
    if (kind !== 'topup') return () => { active = false; };
    void (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('wallet-card-topup', { body: { action: 'availability' } });
        if (active) setAvailable(!error && data?.status === 'available');
      } catch {
        if (active) setAvailable(false);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [kind]);

  async function runTopup(action: 'start' | 'status') {
    if (locked.current) return;
    if (action === 'start' && !pending.current) {
      if (!pricingReady || !/^\d+(?:\.\d{1,2})?$/.test(amount.trim()) || !Number.isSafeInteger(cents) || cents < pricing.card_min_cents || cents > 2147483647) {
        setMessage('Enter an amount within the current card top-up limits.');
        return;
      }
      if (!reviewing) {
        setMessage('');
        setReviewing(true);
        return;
      }
      pending.current = { id: requestKey(), cents, version: pricing.version };
    }
    if (!pending.current) return;
    locked.current = true;
    setBusy(true);
    setMessage('');
    try {
      const { data, error } = await supabase.functions.invoke('wallet-card-topup', {
        body: { action, requestId: pending.current.id, amountCents: pending.current.cents, policyVersion: pending.current.version },
      });
      if (error || typeof data?.status !== 'string') throw error ?? new Error('Invalid top-up status');
      if (data.status === 'checkout') {
        const checkout = new URL(data.url);
        if (checkout.protocol !== 'https:' || checkout.hostname !== 'checkout.stripe.com') throw new Error('Invalid Stripe Checkout URL');
        await Linking.openURL(checkout.href);
        setMessage('Return to Wallet to check your payment status.');
        return;
      }
      if (data.status === 'policy_changed') {
        pending.current = null;
        setReviewing(false);
        setPricingReady(false);
        try { setPricing(await readWalletPricing()); setPricingReady(true); } catch { /* Checkout must wait for current pricing. */ }
      }
      if (['amount_out_of_range', 'identity_required', 'wallet_unavailable', 'rate_unavailable', 'failed', 'expired', 'credited'].includes(data.status)) {
        pending.current = null;
        setReviewing(false);
      }
      setMessage(statusText[data.status] ?? statusText.temporary_error);
    } catch {
      setMessage(statusText.temporary_error);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  const cents = Math.round(Number(amount) * 100);
  const feeCents = Math.round(cents * pricing.card_fee_bps / 10000);
  const money = (minor: number, currency: string) => (minor / 100).toLocaleString(undefined, { maximumFractionDigits: 2 }) + ' ' + currency;
  const terms = (minor: number, currency: string, fee: number) =>
    pricingReady ? 'Minimum ' + money(minor, currency) + ' · ' + (fee ? (fee / 100) + '% Wantiss fee' : 'No Wantiss top-up fee') : 'Current minimum and fee are unavailable.';

  return (
    <View style={styles.page}>
      <WalletPageHeader title={titles[kind]} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {kind === 'topup' ? <>
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy("copy_388869915477", "Credit or debit card")}</Text>
          <Text style={styles.copy}>{terms(pricing.card_min_cents, 'USD', pricing.card_fee_bps)}</Text>
          {loading ? <ActivityIndicator color={walletForeground('#385F30', dark)} />
            : !available ? <Text style={styles.copy}>{statusText.not_available}</Text> : <>
              <TextInput accessibilityLabel={accountCopy("copy_aa86c818d8e3", "Top-up amount in USD")} placeholder={accountCopy("copy_f6769ff83f75", "Amount in USD")} placeholderTextColor="#697665"
                keyboardType="decimal-pad" value={amount} editable={!busy && !pending.current} onChangeText={value => { setAmount(value); setReviewing(false); }} style={styles.input} />
              {reviewing ? <Text style={styles.copy}>Wallet credit {money(cents, 'USD')} · Fee {money(feeCents, 'USD')} · Total {money(cents + feeCents, 'USD')}</Text> : null}
              <Pressable accessibilityRole="button" disabled={busy || !pricingReady} onPress={() => void runTopup('start')} style={styles.button}>
                <Text style={styles.buttonText}>{busy ? accountCopy("copy_4660a983366f", "Please wait…") : pending.current ? accountCopy("copy_36aae5c6c779", "Resume Stripe checkout") : reviewing ? accountCopy("copy_0c45ad0c9a4d", "Continue to Stripe") : 'Review top-up'}</Text>
              </Pressable>
              {pending.current ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void runTopup('status')} style={styles.link}>
                <Text style={styles.copy}>{accountCopy("copy_ae1b6f51f5f5", "Check payment status")}</Text>
              </Pressable> : null}
              {message ? <Text accessibilityLiveRegion="polite" style={styles.copy}>{message}</Text> : null}
            </>}
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy("copy_d69d587c8165", "Bank transfer")}</Text>
          <Text style={styles.copy}>{terms(pricing.bank_min_cents, 'USD', pricing.bank_fee_bps)} · Provider connection pending</Text>
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy("copy_4e0ee213adcf", "Mobile money and digital wallets")}</Text>
          <Text style={styles.copy}>Mobile money · {terms(pricing.mobile_min_cents, 'HTG', pricing.mobile_fee_bps)}</Text>
          <Text style={styles.copy}>Digital wallets · {terms(pricing.digital_min_cents, 'HTG', pricing.digital_fee_bps)}</Text>
          <Text style={styles.copy}>Provider connection pending</Text>
        </> : kind === 'withdraw' ? <>
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy("copy_449b602f9460", "Mobile money")}</Text>
          <Text style={styles.copy}>{accountCopy("copy_83134f211077", "MonCash and NatCash · Provider connection pending")}</Text>
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy("copy_1b4271352e44", "Bank account")}</Text>
          <Text style={styles.copy}>{accountCopy("copy_9d477fb6719c", "Verified bank account · Provider connection pending")}</Text>
          <Text style={styles.copy}>{pricingReady ? (pricing.withdrawal_fee_bps / 100) + '% Wantiss fee added to the payout amount.' : 'Current withdrawal fee is unavailable.'}</Text>
          <WalletWithdrawalLimit pricing={pricingReady ? pricing : null} />
        </> : <>
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy("copy_73a424c45214", "Mobile airtime and data")}</Text>
          <Text style={styles.copy}>{accountCopy("copy_41da1f78b966", "Provider connection pending")}</Text>
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy("copy_b7072b8e824b", "Utility bills")}</Text>
          <Text style={styles.copy}>{accountCopy("copy_41da1f78b966", "Provider connection pending")}</Text>
        </>}
      </ScrollView>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  content: { padding: 20, gap: 13 },
  heading: { color: '#1A2517', fontSize: 17, fontWeight: '500' },
  copy: { color: '#5F6B5A', fontSize: 15, lineHeight: 22 },
  input: { minHeight: 48, backgroundColor: '#FFFFFF', borderRadius: 10, paddingHorizontal: 12, color: '#1A2517' },
  button: { minHeight: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#385F30' },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
  link: { minHeight: 44, justifyContent: 'center' },
});
