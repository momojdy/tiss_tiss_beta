import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, AppState, Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMainAppearance } from '../../../shared/appearance/useAppearance';
import { palette, Pill, type Palette } from './profilePrimitives';
import { GoodiesWishlist } from './GoodiesWishlist';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import {
  PROFILE_WISH_PAGE_SIZE, readGiftAudience, readProfileGifts, readProfileWishlist,
  setGiftAudience, setProfileGiftShared, setProfileWishShared, type GiftDirection,
} from './profileWishes';

export function ProfileWishesScreen({ person, viewerId, name, owner, pane, direction, onDirection, onWishlist }: {
  person: string; viewerId: string; name: string; owner: boolean; pane: 'activity' | 'wishlist';
  direction: GiftDirection; onDirection: (direction: GiftDirection) => void;
  onWishlist?: () => void;
}) {
  const { dark } = useMainAppearance();
  const c = palette(dark);
  const { bottom } = useSafeAreaInsets();
  const { t } = useWantissLanguage();

  return <ScrollView keyboardShouldPersistTaps="handled" testID="profile-wishes-page" style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={[styles.content, { paddingBottom: bottom + 20 }]}>
    {pane === 'wishlist' ? <>
      <Text style={[styles.title, { color: c.ink }]}>{owner ? t('My wishlist') : t('{name}’s wishlist').replace('{name}', () => name)}</Text>
      {owner ? <Text style={{ color: c.muted }}>Choose which saved products to show on your wishlist.</Text> : null}
      <WishlistItems key={person} person={person} owner={owner} c={c} />
      {viewerId ? <>
        <Text style={[styles.title, { color: c.ink }]}>{t('Goodies wishes')}</Text>
        <GoodiesWishlist key={person + ':' + viewerId} personId={person} viewerId={viewerId} />
      </> : null}
    </> : <>
      {onWishlist ? <Pill c={c} label={t('My wishlist')} onPress={onWishlist} /> : null}
      <GiftAudience person={person} c={c} />
    </>}
    {pane === 'activity' || !owner ? <>
      <Text style={[styles.title, { color: c.ink }]}>{t(owner ? 'Gift activity' : 'Shared gifts')}</Text>
      <View style={styles.tabs} accessibilityRole="tablist">
        {(['received', 'granted'] as const).map(kind => <Pressable key={kind} accessibilityRole="tab" aria-selected={direction === kind}
          onPress={() => onDirection(kind)} style={[styles.tab, { backgroundColor: direction === kind ? c.pink : c.surface }]}>
          <Text style={{ color: c.ink }}>{t(kind === 'received' ? 'Received' : 'Granted')}</Text>
        </Pressable>)}
      </View>
      {owner && viewerId ? <GoodiesWishlist key={viewerId + ':' + direction} personId={person} viewerId={viewerId}
        direction={direction === 'received' ? 'Received' : 'Granted'} /> : null}
      <GiftItems key={person + ':' + direction} person={person} direction={direction} owner={owner} c={c} />
    </> : null}
  </ScrollView>;
}

function GiftAudience({ person, c }: { person: string; c: Palette }) {
  const [audience, setAudience] = useState<Record<GiftDirection, boolean>>();
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const mounted = useRef(true);
  const load = useCallback(async () => {
    setFailed(false);
    try {
      const result = await readGiftAudience(person);
      if (mounted.current) setAudience(result);
    } catch {
      if (mounted.current) setFailed(true);
    }
  }, [person]);

  useEffect(() => {
    mounted.current = true;
    void load();
    return () => { mounted.current = false; };
  }, [load]);

  async function change(direction: GiftDirection, shared: boolean) {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setFailed(false);
    try {
      await setGiftAudience(person, direction, shared);
      if (mounted.current) setAudience(value => value ? { ...value, [direction]: shared } : value);
    } catch {
      if (mounted.current) setFailed(true);
    } finally {
      pending.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  return <View style={[styles.section, { backgroundColor: c.surface }]}>
    <Text style={[styles.title, { color: c.ink }]}>Gift activity visibility</Text>
    <Text style={{ color: c.muted }}>Turn on both switches, then choose which individual gifts to share. Profile counts have their own settings.</Text>
    {audience ? (['received', 'granted'] as const).map(direction => {
      const label = direction === 'received' ? 'Make received gifts public' : 'Make granted gifts public';
      return <View key={direction} style={styles.row}>
        <Text style={[styles.fill, { color: c.ink }]}>{label}</Text>
        <Switch accessibilityLabel={label} value={audience[direction]} disabled={saving} onValueChange={value => void change(direction, value)} />
      </View>;
    }) : failed ? <Pill c={c} label="Retry gift privacy" onPress={() => void load()} /> : <ActivityIndicator color={c.accent} />}
    {failed ? <Text accessibilityRole="alert" style={{ color: c.ink }}>Gift privacy could not be updated.</Text> : null}
  </View>;
}

function useWishPage<Item extends { row_key: string; shared: boolean }>(
  get: (offset: number) => Promise<Item[]>, update: (id: string, shared: boolean) => Promise<void>,
) {
  const [items, setItems] = useState<Item[]>([]);
  const [loading, setLoading] = useState(true);
  const [hasMore, setHasMore] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const offset = useRef(0);
  const retryAppend = useRef(false);
  const pending = useRef(false);
  const generation = useRef(0);
  const saveLock = useRef(false);

  const load = useCallback(async (append = false) => {
    if (pending.current && append) return;
    const request = ++generation.current;
    pending.current = true;
    retryAppend.current = append;
    setLoading(true);
    setError('');
    if (!append) {
      setItems([]);
      offset.current = 0;
    }
    try {
      const rows = await get(append ? offset.current : 0);
      if (generation.current !== request) return;
      const page = rows.slice(0, PROFILE_WISH_PAGE_SIZE);
      offset.current += page.length;
      setItems(previous => append ? [...previous, ...page.filter(item => !previous.some(existing => existing.row_key === item.row_key))] : page);
      setHasMore(rows.length > PROFILE_WISH_PAGE_SIZE);
    } catch {
      if (generation.current === request) setError('Could not load this page.');
    } finally {
      if (generation.current === request) {
        pending.current = false;
        setLoading(false);
      }
    }
  }, [get]);

  useEffect(() => {
    void load();
    const subscription = AppState.addEventListener('change', state => { if (state === 'active' && !saveLock.current) void load(); });
    return () => { generation.current++; subscription.remove(); };
  }, [load]);

  async function change(id: string, shared: boolean) {
    if (saveLock.current) return;
    const request = generation.current;
    saveLock.current = true;
    setSaving(true);
    setError('');
    try {
      await update(id, shared);
      if (request === generation.current) setItems(previous => previous.map(item => item.row_key === id ? { ...item, shared } : item));
    } catch {
      if (request === generation.current) setError('Could not save the visibility change.');
    } finally {
      saveLock.current = false;
      setSaving(false);
    }
  }

  return { items, loading, hasMore, error, saving, change, loadMore: () => void load(true), retry: () => void load(retryAppend.current) };
}

function WishlistItems({ person, owner, c }: { person: string; owner: boolean; c: Palette }) {
  const get = useCallback((offset: number) => readProfileWishlist(person, offset), [person]);
  const page = useWishPage(get, setProfileWishShared);
  return <View style={styles.items} testID="public-wishlist-items">
    {page.items.map(item => <View key={item.row_key} style={[styles.row, styles.section, { backgroundColor: c.surface }]}>
      {item.image_url ? <Image source={{ uri: item.image_url }} style={styles.image} /> : null}
      <Text style={[styles.fill, { color: c.ink }]}>{item.title}</Text>
      {owner ? <Switch accessibilityLabel={'Share wish ' + item.title} value={item.shared} disabled={page.saving} onValueChange={value => void page.change(item.row_key, value)} /> : null}
    </View>)}
    <PageStatus c={c} {...page} empty={owner ? 'No active saved products yet.' : 'No public wishes yet.'} />
  </View>;
}

function GiftItems({ person, direction, owner, c }: { person: string; direction: GiftDirection; owner: boolean; c: Palette }) {
  const get = useCallback((offset: number) => readProfileGifts(person, direction, offset), [person, direction]);
  const page = useWishPage(get, setProfileGiftShared);
  return <View style={styles.items} testID="profile-gift-activity-items">
    {page.items.map(item => <View key={item.row_key} style={[styles.row, styles.section, { backgroundColor: c.surface }]}>
      <View style={styles.fill}>
        <Text style={{ color: c.ink }}>{item.product_title ?? 'Delivered gift'}</Text>
        {owner && item.delivered_at ? <Text style={{ color: c.muted }}>{new Date(item.delivered_at).toLocaleDateString()}</Text> : null}
        {owner && !item.product_title ? <Text style={{ color: c.muted }}>Product details unavailable.</Text> : null}
      </View>
      {owner && item.product_title ? <Switch accessibilityLabel={'Share gift ' + item.product_title} value={item.shared} disabled={page.saving}
        onValueChange={value => void page.change(item.row_key, value)} /> : null}
    </View>)}
    <PageStatus c={c} {...page} empty={owner ? 'No delivered gifts in this activity yet.' : 'No gifts shared in this activity.'} />
  </View>;
}

function PageStatus({ c, items, loading, hasMore, error, empty, retry, loadMore }: {
  c: Palette; items: readonly unknown[]; loading: boolean; hasMore: boolean; error: string;
  empty: string; retry: () => void; loadMore: () => void;
}) {
  if (loading) return <ActivityIndicator color={c.accent} />;
  if (error) return <><Text accessibilityRole="alert" style={{ color: c.ink }}>{error}</Text><Pill label="Retry" c={c} onPress={retry} /></>;
  if (!items.length) return <Text style={{ color: c.muted }}>{empty}</Text>;
  return hasMore ? <Pill label="Load more" c={c} onPress={loadMore} /> : null;
}

const styles = StyleSheet.create({
  content: { padding: 16, gap: 14 },
  items: { gap: 8 },
  title: { fontSize: 17, fontWeight: '400' },
  section: { borderRadius: 9, padding: 10, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44 },
  fill: { flex: 1, minWidth: 0, gap: 3 },
  tabs: { flexDirection: 'row', gap: 8 },
  tab: { paddingHorizontal: 16, paddingVertical: 9, borderRadius: 16 },
  image: { width: 42, height: 42, borderRadius: 6 },
});
