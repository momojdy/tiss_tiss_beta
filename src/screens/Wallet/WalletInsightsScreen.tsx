import * as Sentry from '@sentry/react-native';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { WalletNavIcon } from '../../components/wallet/WalletNavIcon';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { supabase } from '../../lib/supabase';
import { useManagedAccountCopy } from '../../lib/useManagedAccountCopy';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';

const periods = [7, 30, 90] as const;
type Period = (typeof periods)[number];
type Totals = { incoming: number; outgoing: number; transactions: number };
type Bucket = Totals & { period_start: string; period_end: string };
type Report = Totals & { as_of: string; buckets: Bucket[] };

const money = (value: number) => value.toLocaleString(undefined, { style: 'currency', currency: 'USD' });
const date = (value: string) => new Date(value).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

function validTotals(value: Totals) {
  return [value.incoming, value.outgoing, value.transactions].every(amount => Number.isFinite(amount) && amount >= 0);
}

export default function WalletInsightsScreen({ onBack, onActivity }: { onBack: () => void; onActivity: () => void }) {
  const copy = useManagedAccountCopy('dictionary.account.wallet.walletinsightsscreen');
  const { styles, dark } = useWalletTheme(lightStyles);
  const accent = walletForeground('#3F6B37', dark);
  const [period, setPeriod] = useState<Period>(30);
  const [report, setReport] = useState<{ period: Period; data: Report } | null>(null);
  const [status, setStatus] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [attempt, setAttempt] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const reported = useRef(false);

  useEffect(() => {
    let active = true;
    let pending: AbortController | undefined;
    const fetchReport = async () => {
      if (pending) return;
      const controller = new AbortController();
      pending = controller;
      try {
        const { data, error } = await supabase.rpc('get_my_wallet_cash_flow', { p_days: period }).abortSignal(controller.signal);
        if (error || !data || !validTotals(data) || !Number.isFinite(Date.parse(data.as_of))
          || !Array.isArray(data.buckets) || data.buckets.length !== ({ 7: 7, 30: 6, 90: 9 }[period])
          || !data.buckets.every((bucket: Bucket) => validTotals(bucket)
            && Number.isFinite(Date.parse(bucket.period_start)) && Date.parse(bucket.period_end) > Date.parse(bucket.period_start))) {
          throw new Error('Invalid Wallet cash-flow response');
        }
        if (!active) return;
        setReport({ period, data });
        setStatus('ready');
        reported.current = false;
      } catch {
        if (!active) return;
        setStatus('failed');
        if (!reported.current) {
          Sentry.captureMessage('Wallet insights refresh failed', { level: 'warning', tags: { screen: 'wallet_insights' } });
          reported.current = true;
        }
      } finally {
        pending = undefined;
      }
    };
    void fetchReport();
    const appListener = AppState.addEventListener('change', state => {
      if (state === 'active') void fetchReport();
    });
    const timer = setInterval(() => { if (AppState.currentState === 'active') void fetchReport(); }, 60_000);
    return () => { active = false; pending?.abort(); appListener.remove(); clearInterval(timer); };
  }, [period, attempt]);

  function refresh() {
    setStatus('loading');
    setAttempt(previous => previous + 1);
  }

  const data = report?.period === period ? report.data : null;
  const selected = selectedIndex === null ? undefined : data?.buckets[selectedIndex];
  const peak = data ? Math.max(1, ...data.buckets.flatMap(bucket => [bucket.incoming, bucket.outgoing])) : 1;
  const moneyIn = copy('copy_8e0d3721fb31', 'Money in');
  const moneyOut = copy('copy_77cd5be37f34', 'Money out');
  const range = (bucket: Bucket) => `${date(bucket.period_start)} – ${date(bucket.period_end)}`;
  const days = copy('copy_wallet_insights_days', 'days');

  return (
    <View style={styles.page}>
      <WalletPageHeader title={copy('copy_b5f22b00eccd', 'Wallet insights')} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content} refreshControl={
        <RefreshControl refreshing={status === 'loading' && data !== null} onRefresh={refresh} tintColor={accent} colors={[accent]} />
      }>
        <View style={styles.switcher}>
          {periods.map(value => (
            <Pressable key={value} accessibilityRole="tab" accessibilityState={{ selected: period === value }}
              onPress={() => {
                if (value === period) return;
                setSelectedIndex(null);
                setStatus('loading');
                setPeriod(value);
              }} style={[styles.period, value === period && styles.activePeriod]}>
              <Text style={[styles.label, value === period && styles.activeLabel]}>{value} {days}</Text>
            </Pressable>
          ))}
        </View>
        {data ? <>
          <View style={styles.report}>
            <View style={styles.heading}>
              <Text accessibilityRole="header" style={styles.title}>{copy('copy_wallet_insights_cash_flow', 'Cash flow')}</Text>
              <Text style={styles.label}>USD</Text>
            </View>
            <View style={styles.totals}>
              <View style={styles.total}>
                <View style={styles.legend}><View style={[styles.dot, { backgroundColor: accent }]} /><Text style={styles.label}>{moneyIn}</Text></View>
                <Text style={styles.amount}>{money(data.incoming)}</Text>
              </View>
              <View style={[styles.total, styles.split]}>
                <View style={styles.legend}><View style={[styles.dot, styles.outgoing]} /><Text style={styles.label}>{moneyOut}</Text></View>
                <Text style={styles.amount}>{money(data.outgoing)}</Text>
              </View>
            </View>
            {data.transactions ? <>
              <View style={styles.chart}>
                {[0, 50, 100].map(top => <View key={top} pointerEvents="none" style={[styles.gridline, { top: `${top}%` }]} />)}
                {data.buckets.map((bucket, index) => (
                  <Pressable key={index} accessibilityRole="button" accessibilityState={{ selected: index === selectedIndex }}
                    accessibilityLabel={`${range(bucket)}, ${moneyIn} ${money(bucket.incoming)}, ${moneyOut} ${money(bucket.outgoing)}`}
                    onPress={() => setSelectedIndex(previous => previous === index ? null : index)}
                    style={[styles.barPair, index === selectedIndex && styles.selectedPair]}>
                    <View style={[styles.bar, { backgroundColor: accent, height: `${100 * bucket.incoming / peak}%` }]} />
                    <View style={[styles.bar, styles.outgoing, { height: `${100 * bucket.outgoing / peak}%` }]} />
                  </Pressable>
                ))}
              </View>
              <View style={styles.axis}>
                <Text style={styles.label}>{date(data.buckets[0].period_start)}</Text>
                <Text style={styles.label}>{date(data.as_of)}</Text>
              </View>
              {selected && <View accessibilityLiveRegion="polite" style={styles.selection}>
                <Text style={styles.detail}>{range(selected)}</Text>
                <Text style={styles.label}>{moneyIn} {money(selected.incoming)}  ·  {moneyOut} {money(selected.outgoing)}</Text>
              </View>}
            </> : <Text style={styles.empty}>{copy('copy_wallet_insights_empty', 'No completed activity in this period.')}</Text>}
          </View>
          <View style={styles.activity}>
            <Text style={styles.detail}>{copy('copy_5dcf575bb57f', 'Completed USD transactions')}</Text>
            <Text style={styles.title}>{data.transactions.toLocaleString()}</Text>
          </View>
        </> : status === 'loading' && <ActivityIndicator style={styles.loader} color={accent} />}
        {status === 'failed' && <View style={styles.error}>
          <Text accessibilityRole="alert" style={styles.label}>{data
            ? copy('copy_wallet_insights_stale', 'Could not refresh. Showing the last available totals.')
            : copy('copy_d0b393bba831', 'Wallet insights could not load.')}</Text>
          <Pressable accessibilityRole="button" onPress={refresh} style={styles.linkTarget}>
            <Text style={styles.link}>{copy('copy_d8b8392e2c54', 'Try again')}</Text>
          </Pressable>
        </View>}
        <Pressable accessibilityRole="button" onPress={onActivity} style={styles.activityLink}>
          <Text style={styles.link}>{copy('copy_9749044d8c80', 'View recent activity')}</Text>
          <WalletNavIcon name="arrow-right" size={18} color={accent} />
        </Pressable>
      </ScrollView>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  content: { padding: 18, gap: 16 },
  switcher: { flexDirection: 'row', padding: 4, gap: 4, backgroundColor: '#E6EDE1', borderRadius: 13 },
  period: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 40, borderRadius: 10, padding: 4 },
  activePeriod: { backgroundColor: '#DCE8D2' },
  activeLabel: { color: '#1A2517', fontWeight: '600' },
  report: { backgroundColor: '#FFFFFF', padding: 16, borderRadius: 20, gap: 16 },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  title: { color: '#1A2517', fontSize: 19, fontWeight: '500' },
  totals: { flexDirection: 'row' },
  total: { flex: 1, gap: 4, paddingRight: 8 },
  split: { paddingLeft: 12, paddingRight: 0, borderLeftWidth: StyleSheet.hairlineWidth, borderLeftColor: '#E4EAE1' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
  label: { color: '#5F6B5A', fontSize: 13, lineHeight: 18 },
  amount: { color: '#1A2517', fontSize: 20, fontWeight: '500', fontVariant: ['tabular-nums'] },
  chart: { height: 142, flexDirection: 'row', gap: 3 },
  gridline: { position: 'absolute', left: 0, right: 0, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E4EAE1' },
  barPair: { flex: 1, flexDirection: 'row', alignItems: 'flex-end', justifyContent: 'center', gap: 3, borderRadius: 5 },
  selectedPair: { backgroundColor: '#E6EDE1' },
  bar: { width: '32%', maxWidth: 18, borderTopLeftRadius: 3, borderTopRightRadius: 3 },
  outgoing: { backgroundColor: '#B68A56' },
  axis: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -9 },
  selection: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E4EAE1', paddingTop: 12, gap: 4 },
  detail: { color: '#1A2517', fontSize: 15, flexShrink: 1 },
  empty: { color: '#5F6B5A', fontSize: 14, paddingVertical: 14 },
  activity: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12 },
  activityLink: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E4EAE1' },
  link: { color: '#3F6B37', fontSize: 15, fontWeight: '500', flexShrink: 1 },
  linkTarget: { justifyContent: 'center', minHeight: 44, alignSelf: 'flex-start' },
  error: { paddingVertical: 8 },
  loader: { marginVertical: 24 },
});
