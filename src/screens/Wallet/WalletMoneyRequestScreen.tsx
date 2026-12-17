import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { supabase } from '../../lib/supabase';
import { walletTransactionError } from '../../lib/walletTransactionError';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';

type Payment = { amount: number | string; currency: string; wallet_balance: number | string; can_pay_with_wallet: boolean };
const display = (value: number | string, currency: string) => Number(value).toFixed(2) + ' ' + currency;

export default function WalletMoneyRequestScreen({ requestId, onBack }: { requestId: string; onBack: () => void }) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletmoneyrequestscreen");

  const { styles, dark } = useWalletTheme(lightStyles);
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [paid, setPaid] = useState(false);
  const [message, setMessage] = useState('');
  const paying = useRef(false);
  useEffect(() => {
    let active = true;
    void (async () => {
      setLoading(true);
      setMessage('');
      try {
        const { data, error } = await supabase.rpc('get_money_request_payment_options', { p_request_id: requestId });
        if (error || !Array.isArray(data) || !data[0]) throw error ?? new Error('Request unavailable');
        if (active) setPayment(data[0]);
      } catch {
        if (active) {
          setPayment(null);
          setMessage('This request may no longer be pending, or its payment details could not load.');
        }
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [attempt, requestId]);

  async function pay() {
    if (paying.current || !payment?.can_pay_with_wallet || paid) return;
    paying.current = true;
    setBusy(true);
    setMessage('');
    try {
      const { data, error } = await supabase.rpc('accept_money_request', { p_request_id: requestId });
      if (error) throw error;
      if (data !== true) {
        setPayment(null);
        setMessage('This request is no longer pending.');
        return;
      }
      setPaid(true);
    } catch (error) {
      setMessage(walletTransactionError(error, 'Payment could not be confirmed. Refresh the request before trying again.'));
    } finally {
      paying.current = false;
      setBusy(false);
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
            <Text style={styles.copy}>{accountCopy("copy_8a0559af0d90", "Wallet balance ·") + " "}{display(payment.wallet_balance, 'USD')}</Text>
            {payment.can_pay_with_wallet ? <Pressable accessibilityRole="button" disabled={busy}
              onPress={() => void pay()} style={styles.button}><Text style={styles.buttonText}>{busy ? accountCopy("copy_b9378c00f9db", "Confirming…") : accountCopy("copy_058fde15b0cd", "Confirm Wallet payment")}</Text></Pressable>
              : <Text style={styles.copy}>{accountCopy("copy_025e1deafe8f", "Your Wallet balance is too low to pay this request.")}</Text>}
          </> : null}
          {message ? <Text accessibilityRole="alert" style={styles.copy}>{message}</Text> : null}
          {!payment || message ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => setAttempt(value => value + 1)} style={styles.link}>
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
