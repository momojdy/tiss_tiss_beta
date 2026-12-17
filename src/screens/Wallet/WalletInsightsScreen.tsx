import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { supabase } from '../../lib/supabase';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';

type Summary = { incoming: number; outgoing: number; transactions: number };

export default function WalletInsightsScreen({ onBack, onActivity }: { onBack: () => void; onActivity: () => void }) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletinsightsscreen");

  const { styles, dark } = useWalletTheme(lightStyles);
  const [summary, setSummary] = useState<Summary | null>(null);
  const [loading, setLoading] = useState(true);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let active = true;
    void (async () => {
      setLoading(true);
      try {
        const { data, error } = await supabase.rpc('get_my_wallet_insights');
        if (error || !data) throw error ?? new Error('Insights unavailable');
        const incoming = Number(data.incoming), outgoing = Number(data.outgoing), transactions = Number(data.transactions);
        if (![incoming, outgoing, transactions].every(Number.isFinite)) throw new Error('Invalid Wallet totals');
        if (active) setSummary({ incoming, outgoing, transactions });
      } catch {
        if (active) setSummary(null);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [attempt]);

  const money = (value: number) => value.toLocaleString(undefined, { style: 'currency', currency: 'USD' });
  return (
    <View style={styles.page}>
      <WalletPageHeader title={accountCopy("copy_b5f22b00eccd", "Wallet insights")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text accessibilityRole="header" style={styles.title}>{accountCopy("copy_f8f03fb441b8", "Last 30 days")}</Text>
        {loading ? <ActivityIndicator color={walletForeground('#385F30', dark)} /> : summary ? (
          <>
            <View style={styles.row}><Text style={styles.copy}>{accountCopy("copy_8e0d3721fb31", "Money in")}</Text><Text style={styles.title}>{money(summary.incoming)}</Text></View>
            <View style={styles.row}><Text style={styles.copy}>{accountCopy("copy_77cd5be37f34", "Money out")}</Text><Text style={styles.title}>{money(summary.outgoing)}</Text></View>
            <View style={styles.row}><Text style={styles.copy}>{accountCopy("copy_5dcf575bb57f", "Completed USD transactions")}</Text><Text style={styles.title}>{summary.transactions}</Text></View>
          </>
        ) : <View accessibilityRole="alert" style={styles.row}>
          <Text style={styles.copy}>{accountCopy("copy_d0b393bba831", "Wallet insights could not load.")}</Text>
          <Pressable accessibilityRole="button" onPress={() => setAttempt(value => value + 1)}><Text style={styles.title}>{accountCopy("copy_d8b8392e2c54", "Try again")}</Text></Pressable>
        </View>}
        <Pressable accessibilityRole="button" onPress={onActivity} style={styles.button}>
          <Text style={styles.buttonText}>{accountCopy("copy_9749044d8c80", "View recent activity")}</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  content: { padding: 16, gap: 10 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 14, gap: 8, backgroundColor: '#FFFFFF', borderRadius: 10 },
  title: { color: '#1A2517', fontSize: 16, fontWeight: '500' },
  copy: { color: '#5F6B5A', fontSize: 14 },
  button: { alignItems: 'center', backgroundColor: '#385F30', borderRadius: 12, padding: 13, marginTop: 8 },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
});
