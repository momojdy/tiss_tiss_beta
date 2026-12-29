import {walletActivityTitle} from '../../lib/walletActivityTitle';
import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { supabase } from '../../lib/supabase';
import { readWalletActivityPage, type WalletActivity as Activity, type WalletActivityPagePosition } from '../../lib/walletActivityPage';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';

export type WalletActivityLink = { activityId: string; activityCategory: string };

const ALL_ACTIVITY = ['all', 'copy_wallet_activity_filter_all', 'All'] as const;
const RECENT = [ALL_ACTIVITY, ['money', 'copy_wallet_activity_filter_money', 'Money'],
  ['points', 'copy_wallet_activity_filter_points', 'Points'], ['transfers', 'copy_wallet_activity_filter_transfers', 'Transfers']] as const;
const HISTORY = [ALL_ACTIVITY, ['payments', 'copy_wallet_activity_filter_payments', 'Payments'],
  ['topups', 'copy_wallet_activity_filter_topups', 'Top ups'], ['points', 'copy_wallet_activity_filter_rewards', 'Rewards']] as const;

type ActivityCopy = ReturnType<typeof useManagedAccountCopy>;

function activityEmptyLabel(recent: boolean, copy: ActivityCopy) {
  const prefix = copy('copy_1ea442a134b2', 'No');
  const suffix = copy('copy_660974c7cbc2', 'for this filter.');
  // Keep published fragments available until the whole sentence is published.
  return recent
    ? copy('copy_wallet_activity_empty_recent', `${prefix} ${copy('copy_c2744acafbeb', 'recent activity')} ${suffix}`)
    : copy('copy_wallet_activity_empty_history', `${prefix} ${copy('copy_81dc075c3d55', 'transactions')} ${suffix}`);
}

function amount(entry: Activity) {
  const points = entry.activity_category === 'points';
  const value = Math.abs(Number(points ? entry.points_amount : entry.money_amount));
  const sign = ['spend', 'debit'].includes(entry.direction) ? '−' : '+';
  return sign + value.toLocaleString(undefined, {
    minimumFractionDigits: points ? 0 : 2, maximumFractionDigits: points ? 0 : 2,
  }) + (points ? ' pts' : ' ' + (entry.money_currency || 'USD'));
}

function date(value: string) {
  return new Date(value).toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' });
}

function status(value: string | null, copy: ActivityCopy) {
  if (!value) return copy('copy_wallet_activity_status_unavailable', 'Status unavailable');
  if (value === 'succeeded' || value === 'completed') return copy('copy_wallet_activity_status_completed', 'Completed');
  return value.replace(/_/g, ' ').replace(/^./, first => first.toUpperCase());
}

function Action({ label, onPress }: { label: string; onPress: () => void }) {
  const { styles } = useWalletTheme(lightStyles);
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={styles.action}>
      <Text style={styles.actionText}>{label}</Text>
    </Pressable>
  );
}

function useWalletActivityOwner() {
  const [owner, setOwner] = useState<string | null>();
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      setOwner(session?.user.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);
  return owner;
}

function ActivityList({ owner, filter, recent, onOpen }: {
  owner: string | null | undefined;
  filter: string;
  recent: boolean;
  onOpen: (entry: WalletActivityLink) => void;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletactivityscreen");

  const { styles, dark } = useWalletTheme(lightStyles);
  const [items, setItems] = useState<Activity[]>([]);
  const [busy, setBusy] = useState(true);
  const [failed, setFailed] = useState(false);
  const [hasMore, setHasMore] = useState(false);
  const position = useRef<WalletActivityPagePosition | null>(null);
  const inFlight = useRef(false);
  const mounted = useRef(false);

  async function load() {
    if (inFlight.current) return;
    inFlight.current = true;
    setBusy(true);
    setFailed(false);
    try {
      if (!owner) throw new Error('Wallet session unavailable');
      const { rows, next } = await readWalletActivityPage(owner, filter, position.current);
      if (!mounted.current) return;
      const cutoff = Date.now() - 30 * 24 * 60 * 60 * 1000;
      const page = recent ? rows.filter(row => Date.parse(row.created_at) >= cutoff) : rows;
      position.current = next;
      setItems(previous => {
        const seen = new Set(previous.map(row => row.activity_category + row.id));
        return [...previous, ...page.filter(row => !seen.has(row.activity_category + row.id))];
      });
      setHasMore(Boolean(next) && page.length === rows.length);
    } catch {
      if (mounted.current) setFailed(true);
    } finally {
      inFlight.current = false;
      if (mounted.current) setBusy(false);
    }
  }

  useEffect(() => {
    mounted.current = true;
    if (owner !== undefined) void load();
    return () => { mounted.current = false; };
    // Filter changes remount this list and reset its pagination.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <FlatList
      data={items}
      keyExtractor={entry => entry.activity_category + entry.id}
      contentContainerStyle={styles.list}
      renderItem={({ item }) => (
        <Pressable accessibilityRole="button" accessibilityLabel={walletActivityTitle(item.source_feature,item.title) + ', ' + amount(item)}
          onPress={() => onOpen({ activityId: item.id, activityCategory: item.activity_category })} style={styles.row}>
          <Feather name={item.activity_category === 'points' ? 'star' : 'credit-card'}
            size={21} color={walletForeground('#3F6B37', dark)} />
          <View style={styles.rowCopy}>
            <Text style={styles.title}>{walletActivityTitle(item.source_feature,item.title)}</Text>
            <Text style={styles.muted}>{date(item.created_at)}</Text>
          </View>
          <View style={styles.right}>
            <Text style={styles.title}>{amount(item)}</Text>
            <Text style={styles.muted}>{status(item.status, accountCopy)}</Text>
          </View>
          <Feather name="chevron-right" size={16} color={walletForeground('#647160', dark)} />
        </Pressable>
      )}
      ListEmptyComponent={!busy && !failed ? <Text style={styles.empty}>{activityEmptyLabel(recent, accountCopy)}</Text> : null}
      ListFooterComponent={
        busy ? <ActivityIndicator style={styles.empty} color={walletForeground('#3F6B37', dark)} />
          : failed ? <View accessibilityRole="alert" style={styles.feedback}>
            <Text style={styles.muted}>{accountCopy("copy_a28bd786d25c", "Wallet activity could not load.")}</Text>
            <Action label={accountCopy("copy_d8b8392e2c54", "Try again")} onPress={() => void load()} />
          </View> : hasMore ? <Action label={accountCopy("copy_ac8991ef0101", "Load more")} onPress={() => void load()} /> : null
      }
    />
  );
}

type ActivityScreenProps = {
  onBack: () => void; recent?: boolean; initialFilter?: 'all' | 'points';
};

export default function WalletActivityScreen(props: ActivityScreenProps) {
  const owner = useWalletActivityOwner();
  return <OwnedActivityScreen key={owner ?? String(owner)} owner={owner} {...props} />;
}

function OwnedActivityScreen({ owner, onBack, recent, initialFilter = 'all' }: ActivityScreenProps & {
  owner: string | null | undefined;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletactivityscreen");

  const { styles } = useWalletTheme(lightStyles);
  const [filter, setFilter] = useState(initialFilter as string);
  const [entry, setEntry] = useState<WalletActivityLink | null>(null);
  return (
    <>
    <View style={entry ? styles.hidden : styles.page}>
      <WalletPageHeader title={recent ? accountCopy("copy_eba3fec1c0b6", "Recent wallet activity") : accountCopy("copy_de7c340f640f", "Transaction history")} onBack={onBack} />
      <View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
          {(recent ? RECENT : HISTORY).map(([value, field, name]) => (
            <Pressable key={value} accessibilityRole="button" accessibilityState={{ selected: value === filter }}
              aria-pressed={value === filter}
              onPress={() => setFilter(value)} style={[styles.filter, value === filter && styles.selected]}>
              <Text style={value === filter ? styles.selectedText : styles.title}>{accountCopy(field, name)}</Text>
            </Pressable>
          ))}
        </ScrollView>
      </View>
      <ActivityList key={filter} owner={owner} filter={filter} recent={Boolean(recent)} onOpen={setEntry} />
    </View>
    {entry ? <WalletActivityDetail entry={entry} onBack={() => setEntry(null)} /> : null}
    </>
  );
}

type ActivityDetailProps = { entry: WalletActivityLink; onBack: () => void };

export function WalletActivityDetail(props: ActivityDetailProps) {
  const owner = useWalletActivityOwner();
  return <OwnedActivityDetail key={owner ?? String(owner)} owner={owner} {...props} />;
}

function OwnedActivityDetail({ owner, entry, onBack }: ActivityDetailProps & { owner: string | null | undefined }) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletactivityscreen");

  const { styles, dark } = useWalletTheme(lightStyles);
  const [item, setItem] = useState<Activity | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    if (owner === undefined) return;
    let active = true;
    void (async () => {
      setLoading(true);
      setFailed(false);
      try {
        if (!owner) throw new Error('Wallet session unavailable');
        const { data, error } = await supabase.rpc('get_my_wallet_activity_detail', {
          p_activity_category: entry.activityCategory, p_activity_id: entry.activityId,
        });
        if (error || !Array.isArray(data)) throw error ?? new Error('Invalid transaction response');
        const session = await supabase.auth.getSession();
        if (session.error || session.data.session?.user.id !== owner) throw new Error('Wallet session changed');
        if (active) setItem((data[0] as Activity | undefined) ?? null);
      } catch {
        if (active) setFailed(true);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [attempt, entry.activityCategory, entry.activityId, owner]);

  return (
    <View style={styles.page}>
      <WalletPageHeader title={accountCopy("copy_e208c466f923", "Transaction details")} onBack={onBack} />
      {loading ? <ActivityIndicator style={styles.empty} color={walletForeground('#3F6B37', dark)} />
        : failed ? <View accessibilityRole="alert" style={styles.feedback}>
          <Text style={styles.muted}>{accountCopy("copy_19b6ea67ef7f", "Transaction details could not load.")}</Text>
          <Action label={accountCopy("copy_d8b8392e2c54", "Try again")} onPress={() => setAttempt(value => value + 1)} />
        </View> : item ? <ScrollView contentContainerStyle={styles.details}>
          <Text style={styles.amount}>{amount(item)}</Text>
          <Text style={styles.title}>{walletActivityTitle(item.source_feature,item.title)}</Text>
          {item.subtitle ? <Text style={styles.muted}>{item.subtitle}</Text> : null}
          <Text style={styles.muted}>{status(item.status, accountCopy)} · {date(item.created_at)}</Text>
          <Text style={styles.muted}>{item.source_feature}</Text>
          {item.reference_id ? <Text selectable style={styles.muted}>{accountCopy("copy_b92dcf3ff435", "Reference ·") + " "}{item.reference_id}</Text> : null}
        </ScrollView> : <Text style={styles.empty}>{accountCopy("copy_4b15416fa50a", "This transaction is unavailable.")}</Text>}
    </View>
  );
}

const lightStyles = StyleSheet.create({
  hidden: { display: 'none' },
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  list: { paddingHorizontal: 16, paddingBottom: 28 },
  filters: { padding: 16, gap: 8 },
  filter: { backgroundColor: '#E6EDE1', paddingVertical: 8, paddingHorizontal: 13, borderRadius: 20 },
  selected: { backgroundColor: '#385F30' },
  selectedText: { color: '#FFFFFF', fontSize: 14, fontWeight: '500' },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 68, paddingVertical: 12, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#D6DDD2' },
  rowCopy: { flex: 1, gap: 4 },
  right: { alignItems: 'flex-end', gap: 4 },
  title: { color: '#1A2517', fontSize: 14, fontWeight: '500' },
  muted: { color: '#5F6B5A', fontSize: 13, lineHeight: 19 },
  empty: { color: '#5F6B5A', textAlign: 'center', marginTop: 35 },
  feedback: { alignItems: 'center', padding: 24 },
  action: { alignSelf: 'center', padding: 12, marginTop: 8 },
  actionText: { color: '#385F30', fontSize: 15, fontWeight: '500' },
  details: { padding: 20, gap: 10 },
  amount: { color: '#1A2517', fontSize: 28, fontWeight: '500' },
});
