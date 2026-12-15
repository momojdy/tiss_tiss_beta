import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { formatJourneyMoney, journeyCurrencyTotals, journeyFinanceLabels, type JourneyFinanceMetric, type JourneyFinanceState } from './memberJourney';
import { Header, Pill, s, type Palette } from './profilePrimitives';

export function MemberJourneyFinanceScreen({ c, locale, metric, finance, back, retry }: {
  c: Palette;
  locale: string;
  metric: JourneyFinanceMetric;
  finance: JourneyFinanceState;
  back: () => void;
  retry: () => void;
}) {
  const { bottom } = useSafeAreaInsets();
  const rows = finance.status === 'ready' ? finance.rows : [];
  const totals = journeyCurrencyTotals(rows, metric);
  const showDateNotice = metric !== 'total_saved' && rows.some(row => row.dates_incomplete);

  return <View style={{ flex: 1, backgroundColor: c.bg }} testID="member-journey-finance-details">
    <Header title={journeyFinanceLabels[metric]} c={c} back={back} />
    <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: bottom + 14, gap: 12 }}>
      {finance.status === 'loading' ? <ActivityIndicator accessibilityLabel="Loading Journey totals" color={c.accent} /> : null}
      {finance.status === 'error' ? <View style={{ alignItems: 'flex-start', gap: 12 }}>
        <Text style={{ color: c.muted }}>Journey totals are unavailable.</Text>
        <Pill c={c} label="Try again" onPress={retry} />
      </View> : null}
      {finance.status === 'ready' && totals.length === 0 ? <Text style={{ color: c.muted }}>
        {metric === 'month_spend' ? 'No confirmed spending this month.' : 'No confirmed savings for this period.'}
      </Text> : null}
      {totals.map(({ currency, amount }) => <View key={currency} style={[s.panel, { backgroundColor: c.surface, gap: 10 }]}>
        <Text style={{ color: c.ink, fontSize: 22, fontWeight: '600' }}>{formatJourneyMoney(amount, currency, locale)}</Text>
        {rows.filter(row => row.currency === currency && row[metric] > 0).map(row => <View key={row.feature}
          style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
          <Text style={{ color: c.muted }}>{row.feature}</Text>
          <Text style={{ color: c.ink }}>{formatJourneyMoney(row[metric], currency, locale)}</Text>
        </View>)}
      </View>)}
      {showDateNotice ? <Text style={{ color: c.muted }}>Some older card payments have no confirmed date for this period.</Text> : null}
    </ScrollView>
  </View>;
}
