import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../../lib/supabase';
import { Avatar, Header, Pill, type Palette } from './profilePrimitives';
import type { MemberConnectionKind } from './profilePreviewModel';

const categories = ['following', 'followers', 'friends'] as const;

const copy = {
  following: { title: 'Following', empty: 'You aren’t following anyone yet.' },
  followers: { title: 'Followers', empty: 'You don’t have any followers yet.' },
  friends: { title: 'Friends', empty: 'You don’t have any accepted friends yet.' },
} satisfies Record<MemberConnectionKind, { title: string; empty: string }>;

type Connection = { member_id: string; display_name: string; avatar_url: string | null; connected_at: string };
const PAGE_SIZE = 30;

export function MemberConnectionsScreen({ initialKind, userId, c, back }: {
  initialKind: MemberConnectionKind; userId?: string; c: Palette; back: () => void;
}) {
  const [kind, setKind] = useState(initialKind);
  return (
    <View testID="member-connections" style={[styles.page, { backgroundColor: c.bg }]}>
      <Header title="Connections" c={c} back={back} />
      <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: c.surface }]}>
        {categories.map(category => (
          <Pressable
            key={category}
            accessibilityRole="tab"
            aria-selected={kind === category}
            onPress={() => setKind(category)}
            style={[styles.tab, { borderBottomColor: kind === category ? c.accent : c.line }]}
          >
            <Text style={[styles.name, { flex: 0, color: kind === category ? c.accent : c.ink }]}>
              {copy[category].title}
            </Text>
          </Pressable>
        ))}
      </View>
      <ConnectionList key={kind} kind={kind} userId={userId} c={c} />
    </View>
  );
}

function ConnectionList({ kind, userId, c }: { kind: MemberConnectionKind; userId?: string; c: Palette }) {
  const insets = useSafeAreaInsets();
  const [rows, setRows] = useState<Connection[]>([]);
  const [loading, setLoading] = useState(!!userId);
  const [hasMore, setHasMore] = useState(false);
  const [failed, setFailed] = useState(false);
  const request = useRef<AbortController | null>(null);

  const load = useCallback(async (after?: Connection) => {
    if (!userId || request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    setFailed(false);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (controller.signal.aborted) return;
      if (authError || auth.user?.id !== userId) throw new Error('Member session unavailable');

      const { data, error } = await supabase.rpc('wantiss_my_member_connections', {
        p_kind: kind,
        p_after_at: after?.connected_at ?? null,
        p_after_member: after?.member_id ?? null,
      }).abortSignal(controller.signal);
      if (controller.signal.aborted) return;
      if (error || !Array.isArray(data)) throw new Error('Connections unavailable');

      const next = (data as Connection[]).slice(0, PAGE_SIZE);
      setRows(previous => after ? [...previous, ...next] : next);
      setHasMore(data.length > PAGE_SIZE);
    } catch {
      if (!controller.signal.aborted) setFailed(true);
    } finally {
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }, [kind, userId]);

  useEffect(() => {
    void load();
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [load]);

  const message = !userId ? 'Sign in to see your connections.' : copy[kind].empty;
  const listAction = loading ? <ActivityIndicator color={c.accent} accessibilityLabel="Loading connections" />
    : failed || hasMore ? <Pill c={c} label={failed ? 'Retry' : 'Load more'} onPress={() => void load(rows[rows.length - 1])} />
    : null;

  return (
    <FlatList
        testID={'member-connections-' + kind}
        data={rows}
        keyExtractor={row => row.member_id}
        contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
        renderItem={({ item }) => (
          <View style={[styles.row, { borderBottomColor: c.line, backgroundColor: c.surface }]}>
            <Avatar c={c} size={42} uri={item.avatar_url} />
            <Text numberOfLines={2} style={[styles.name, { color: c.ink }]}>{item.display_name}</Text>
          </View>
        )}
        ListEmptyComponent={!loading && !failed ? <Text style={[styles.message, { color: c.muted }]}>{message}</Text> : null}
        ListFooterComponent={
          listAction ? <View style={styles.footer}>
            {failed ? <Text accessibilityRole="alert" style={[styles.message, { color: c.muted }]}>Couldn’t load connections.</Text> : null}
            {listAction}
          </View> : null
        }
    />
  );
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  tabs: { flexDirection: 'row' },
  tab: { flex: 1, minHeight: 46, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 2 },
  row: { minHeight: 64, flexDirection: 'row', alignItems: 'center', padding: 12, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  name: { flex: 1, fontSize: 15, fontWeight: '500' },
  footer: { alignItems: 'center', paddingVertical: 14, gap: 8 },
  message: { fontSize: 14, textAlign: 'center', margin: 12 },
});
