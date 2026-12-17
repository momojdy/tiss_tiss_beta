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
  amount_out_of_range: 'Enter at least $10 USD and stay within the funding limit.',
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
  const pending = useRef<{ id: string; cents: number } | null>(null);
  const locked = useRef(false);

  useEffect(() => {
    if (kind !== 'topup') return;
    let active = true;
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
    const validAmount = /^\d+(?:\.\d{1,2})?$/.test(amount.trim());
    const cents = Math.round(Number(amount) * 100);
    if (action === 'start' && (!validAmount || !Number.isSafeInteger(cents) || cents < 1000)) {
      setMessage('Enter at least $10 USD.');
      return;
    }
    if (action === 'start' && !pending.current) pending.current = { id: requestKey(), cents };
    if (!pending.current) return;
    locked.current = true;
    setBusy(true);
    setMessage('');
    try {
      const { data, error } = await supabase.functions.invoke('wallet-card-topup', {
        body: { action, requestId: pending.current.id, amountCents: pending.current.cents },
      });
      if (error || typeof data?.status !== 'string') throw error ?? new Error('Invalid top-up status');
      if (data.status === 'checkout') {
        const checkout = new URL(data.url);
        if (checkout.protocol !== 'https:' || checkout.hostname !== 'checkout.stripe.com') throw new Error('Invalid Stripe Checkout URL');
        await Linking.openURL(checkout.href);
        setMessage('Return to Wallet to check your payment status.');
        return;
      }
      if (['amount_out_of_range', 'identity_required', 'wallet_unavailable', 'rate_unavailable', 'failed', 'expired', 'credited'].includes(data.status)) {
        pending.current = null;
      }
      setMessage(statusText[data.status] ?? statusText.temporary_error);
    } catch {
      setMessage(statusText.temporary_error);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  return (
    <View style={styles.page}>
      <WalletPageHeader title={titles[kind]} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {kind === 'topup' ? <>
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy("copy_388869915477", "Credit or debit card")}</Text>
          <Text style={styles.copy}>No Wantiss top-up fee. Minimum $10 USD.</Text>
          {loading ? <ActivityIndicator color={walletForeground('#385F30', dark)} />
            : !available ? <Text style={styles.copy}>{statusText.not_available}</Text> : <>
              <TextInput accessibilityLabel={accountCopy("copy_aa86c818d8e3", "Top-up amount in USD")} placeholder={accountCopy("copy_f6769ff83f75", "Amount in USD")} placeholderTextColor="#697665"
                keyboardType="decimal-pad" value={amount} editable={!busy && !pending.current} onChangeText={setAmount} style={styles.input} />
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => void runTopup('start')} style={styles.button}>
                <Text style={styles.buttonText}>{busy ? accountCopy("copy_4660a983366f", "Please wait…") : pending.current ? accountCopy("copy_36aae5c6c779", "Resume Stripe checkout") : accountCopy("copy_0c45ad0c9a4d", "Continue to Stripe")}</Text>
              </Pressable>
              {pending.current ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void runTopup('status')} style={styles.link}>
                <Text style={styles.copy}>{accountCopy("copy_ae1b6f51f5f5", "Check payment status")}</Text>
              </Pressable> : null}
              {message ? <Text accessibilityLiveRegion="polite" style={styles.copy}>{message}</Text> : null}
            </>}
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy("copy_d69d587c8165", "Bank transfer")}</Text>
          <Text style={styles.copy}>Minimum $10 USD · Provider connection pending</Text>
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy("copy_4e0ee213adcf", "Mobile money and digital wallets")}</Text>
          <Text style={styles.copy}>Minimum 50 HTG · Provider connection pending</Text>
        </> : kind === 'withdraw' ? <>
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy("copy_449b602f9460", "Mobile money")}</Text>
          <Text style={styles.copy}>{accountCopy("copy_83134f211077", "MonCash and NatCash · Provider connection pending")}</Text>
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy("copy_1b4271352e44", "Bank account")}</Text>
          <Text style={styles.copy}>{accountCopy("copy_9d477fb6719c", "Verified bank account · Provider connection pending")}</Text>
          <Text style={styles.copy}>A 2% Wantiss fee is added to your withdrawal. For example, withdrawing 1,000 HTG debits 1,020 HTG.</Text>
          <WalletWithdrawalLimit />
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
