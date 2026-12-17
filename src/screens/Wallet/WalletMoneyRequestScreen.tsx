import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { supabase } from '../../lib/supabase';
import { walletTransactionError } from '../../lib/walletTransactionError';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';

type Payment = {
  status: 'quoted' | 'card_pending';
  quote_id: string;
  amount: number | string;
  currency: string;
  rate: number | string;
  recipient_usd: number | string;
  wallet_balance: number | string | null;
  can_pay_with_wallet: boolean;
};
const display = (value: number | string, currency: string) => Number(value).toFixed(2) + ' ' + currency;

export default function WalletMoneyRequestScreen({ requestId, onBack }: { requestId: string; onBack: () => void }) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletmoneyrequestscreen");

  const { styles, dark } = useWalletTheme(lightStyles);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(false);
  const [cardAvailable, setCardAvailable] = useState(false);
  const [message, setMessage] = useState('');
  const paying = useRef(false);
  const generation = useRef(0);
  const currentAccount = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      const account = session?.user.id ?? null;
      const previous = currentAccount.current;
      currentAccount.current = account;
      if (previous === undefined || previous === account) return;
      generation.current += 1;
      paying.current = false;
      setPayment(null);
      setPaid(false);
      setCardAvailable(false);
      setBusy(false);
      setAttempt(value => value + 1);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const current = ++generation.current;
    setLoading(true);
    setBusy(false);
    setPayment(null);
    setPaid(false);
    setMessage('');
    void (async () => {
      try {
        const [{ data, error }, card] = await Promise.all([
          supabase.rpc('preview_money_request_quote', { p_request_id: requestId }),
          supabase.functions.invoke('create-money-request-checkout', { body: { action: 'availability' } })
            .catch(() => ({ data: null })),
        ]);
        if (current !== generation.current) return;
        setCardAvailable(card.data?.status === 'available');
        if (error || !data) throw error ?? new Error('Request unavailable');
        if (data.status === 'paid') setPaid(true);
        else if (data.status === 'quoted' || data.status === 'card_pending') setPayment(data);
        else if (data.status === 'rate_unavailable') setMessage(accountCopy("copy_499fe3ac2db7", "The current exchange rate is unavailable. Refresh the request to try again."));
        else setMessage(accountCopy("copy_49e8afbf4309", "This request may no longer be pending, or its payment details could not load."));
      } catch {
        if (current === generation.current) setMessage(accountCopy("copy_49e8afbf4309", "This request may no longer be pending, or its payment details could not load."));
      } finally {
        if (current === generation.current) setLoading(false);
      }
    })();
    return () => {
      generation.current += 1;
      paying.current = false;
    };
    // Managed copy changes render immediately. Requests follow the route and retry intent.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [attempt, requestId]);

  async function pay(method: 'wallet' | 'card') {
    if (paying.current || !payment || paid ||
        (method === 'wallet' ? !payment.can_pay_with_wallet : !cardAvailable)) return;
    const current = generation.current;
    paying.current = true;
    setBusy(true);
    setMessage('');
    try {
      if (method === 'wallet') {
        const { data, error } = await supabase.rpc('pay_money_request_with_quote', {
          p_request_id: requestId, p_quote_id: payment.quote_id,
        });
        if (current !== generation.current) return;
        if (error?.code === 'PT409') {
          setPayment(null);
          setMessage(accountCopy("copy_99481fea1cea", "The quote changed. Refresh and confirm the new amounts."));
          return;
        }
        if (error) throw error;
        if (data === true) setPaid(true);
        else {
          setPayment(null);
          setMessage(accountCopy("copy_9066710b60b2", "This request is no longer pending."));
        }
        return;
      }

      const { data, error } = await supabase.functions.invoke('create-money-request-checkout', {
        body: { money_request_id: requestId, quote_id: payment.quote_id },
      });
      if (current !== generation.current) return;
      const status = data?.status ?? (await error?.context?.json?.())?.status;
      if (current !== generation.current) return;
      if (status === 'refresh_quote') {
        setPayment(null);
        setMessage(accountCopy("copy_99481fea1cea", "The quote changed. Refresh and confirm the new amounts."));
      } else if (status === 'checkout') {
        const url = new URL(data.checkout_url);
        if (url.protocol !== 'https:' || url.hostname !== 'checkout.stripe.com') throw new Error('Invalid Checkout URL');
        await Linking.openURL(url.href);
        if (current === generation.current) {
          setPayment(previous => previous && { ...previous, status: 'card_pending', can_pay_with_wallet: false });
          setMessage(accountCopy("copy_8463707ace9b", "Return to Wallet and refresh this request to check your payment."));
        }
      } else if (status === 'processing' || status === 'card_pending' || status === 'resolved' ||
          status === 'reconciliation_required') {
        setPayment(previous => previous && { ...previous, status: 'card_pending', can_pay_with_wallet: false });
        setMessage(accountCopy("copy_aa88b6d5ff85", "Refresh this request to check your payment status."));
      } else {
        throw error ?? new Error('Payment unavailable');
      }
    } catch (error) {
      if (current === generation.current) {
        setMessage(walletTransactionError(error, accountCopy("copy_d1092094a935", "Payment could not be confirmed. Refresh the request before trying again.")));
      }
    } finally {
      if (current === generation.current) {
        paying.current = false;
        setBusy(false);
      }
    }
  }

  return (
    <View style={styles.page}>
      <WalletPageHeader title={accountCopy("copy_b47a1faf2124", "Money request")} onBack={() => { if (!paying.current) onBack(); }} />
      <View style={styles.content}>
        {loading ? <ActivityIndicator color={walletForeground('#385F30', dark)} /> : paid ? <>
          <Text accessibilityRole="header" style={styles.amount}>{accountCopy("copy_53c0ce0d9d54", "Request paid")}</Text>
          <Pressable accessibilityRole="button" onPress={onBack} style={styles.button}><Text style={styles.buttonText}>{accountCopy("copy_11a6767d5674", "Done")}</Text></Pressable>
        </> : <>
          {payment ? <>
            <Text style={styles.amount}>{display(payment.amount, payment.currency)}</Text>
            {payment.currency !== 'USD' ? <Text style={styles.copy}>
              {accountCopy("copy_51aad1a8aa11", "Wantiss exchange rate ·")} {String(payment.rate)} {payment.currency} / USD
            </Text> : null}
            <Text style={styles.copy}>{accountCopy("copy_19bbc3e7b9e6", "Recipient receives ·")} {display(payment.recipient_usd, 'USD')}</Text>
            {payment.wallet_balance !== null ? <Text style={styles.copy}>
              {accountCopy("copy_8a0559af0d90", "Wallet balance ·") + " "}{display(payment.wallet_balance, 'USD')}
            </Text> : null}
            {payment.can_pay_with_wallet ? <Pressable accessibilityRole="button" disabled={busy}
              onPress={() => void pay('wallet')} style={styles.button}><Text style={styles.buttonText}>{busy ? accountCopy("copy_b9378c00f9db", "Confirming…") : accountCopy("copy_058fde15b0cd", "Confirm Wallet payment")}</Text></Pressable>
              : payment.status !== 'card_pending' && payment.wallet_balance !== null
                ? <Text style={styles.copy}>{accountCopy("copy_025e1deafe8f", "Your Wallet balance is too low to pay this request.")}</Text>
                : null}
            {cardAvailable ? <Pressable accessibilityRole="button" disabled={busy}
              onPress={() => void pay('card')} style={styles.button}>
              <Text style={styles.buttonText}>{payment.status === 'card_pending'
                ? accountCopy("copy_f7ca7e262b09", "Resume card payment") : accountCopy("copy_7877cda38bf2", "Confirm card payment")}</Text>
            </Pressable> : null}
          </> : null}
          {message ? <Text accessibilityRole="alert" style={styles.copy}>{message}</Text> : null}
          {!payment || message || payment.status === 'card_pending' ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => setAttempt(value => value + 1)} style={styles.link}>
            <Text style={styles.copy}>{accountCopy("copy_f3ab0db69a94", "Refresh request")}</Text>
          </Pressable> : null}
        </>}
      </View>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  content: { padding: 20, gap: 15 },
  amount: { color: '#1A2517', fontSize: 26, fontWeight: '500' },
  copy: { color: '#5F6B5A', fontSize: 15, lineHeight: 21 },
  button: { alignItems: 'center', borderRadius: 12, padding: 13, backgroundColor: '#385F30' },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
  link: { minHeight: 44, justifyContent: 'center' },
});
