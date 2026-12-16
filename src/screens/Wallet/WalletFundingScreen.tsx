import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { supabase } from '../../lib/supabase';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';

export type WalletFundingKind = 'topup' | 'withdraw' | 'utility';
const titles = { topup: 'Top up', withdraw: 'Withdraw', utility: 'Utility' } as const;
const statusText: Record<string, string> = {
  not_available: 'Card top-ups are unavailable until Stripe approves Wallet funding.',
  amount_out_of_range: 'Enter an amount within the HTG-equivalent funding limits.',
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
    if (action === 'start' && (!validAmount || !Number.isSafeInteger(cents) || cents <= 0)) {
      setMessage('Enter a valid USD amount.');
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
          <Text accessibilityRole="header" style={styles.heading}>Credit or debit card</Text>
          <Text style={styles.copy}>No Wantiss top-up fee. Minimum 50 HTG equivalent.</Text>
          {loading ? <ActivityIndicator color={walletForeground('#385F30', dark)} />
            : !available ? <Text style={styles.copy}>{statusText.not_available}</Text> : <>
              <TextInput accessibilityLabel="Top-up amount in USD" placeholder="Amount in USD" placeholderTextColor="#697665"
                keyboardType="decimal-pad" value={amount} editable={!busy && !pending.current} onChangeText={setAmount} style={styles.input} />
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => void runTopup('start')} style={styles.button}>
                <Text style={styles.buttonText}>{busy ? 'Please wait…' : pending.current ? 'Resume Stripe checkout' : 'Continue to Stripe'}</Text>
              </Pressable>
              {pending.current ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void runTopup('status')} style={styles.link}>
                <Text style={styles.copy}>Check payment status</Text>
              </Pressable> : null}
              {message ? <Text accessibilityLiveRegion="polite" style={styles.copy}>{message}</Text> : null}
            </>}
        </> : kind === 'withdraw' ? <>
          <Text accessibilityRole="header" style={styles.heading}>Mobile money</Text>
          <Text style={styles.copy}>MonCash and NatCash · Provider connection pending</Text>
          <Text accessibilityRole="header" style={styles.heading}>Bank account</Text>
          <Text style={styles.copy}>Verified bank account · Provider connection pending</Text>
          <Text style={styles.copy}>Wantiss withdrawal fee · 2%</Text>
        </> : <>
          <Text accessibilityRole="header" style={styles.heading}>Mobile airtime and data</Text>
          <Text style={styles.copy}>Provider connection pending</Text>
          <Text accessibilityRole="header" style={styles.heading}>Utility bills</Text>
          <Text style={styles.copy}>Provider connection pending</Text>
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
