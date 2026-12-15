import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { ActivityIndicator, AppState, Image, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useMainAppearance } from '../../../shared/appearance/useAppearance';
import { palette, Pill, type Palette } from './profilePrimitives';
import { WishRecognitionIcons } from '../home/discovery/PreviewWishlistScreen';
import { readWishRecognition, type WishRecognitionCounts } from './wishRecognition';
import { GoodiesWishlist, type DeliveredGoodiesGift, type GiftStatusFilter } from './GoodiesWishlist';
import { WishlistReviewCards, WishReviewCards } from './WishReviewCards';
import { WishProductPhoto, WishVisibilityButton } from './WishCards';
import AddressesScreen from '../mainAddressesScreen';
import { WishlistAddressSettings } from './WishlistAddressSettings';
import { readWishlistDelivery, selectWishlistDelivery, type WishlistDelivery } from './wishlistDelivery';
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

  const [filter, setFilter] = useState<ActivityDirection>(direction === 'received' ? 'Received' : 'Granted');
  const [settings, setSettings] = useState(false);
  const [addressBook, setAddressBook] = useState(false);
  const [addressSaveNotice, setAddressSaveNotice] = useState('');
  const [delivery, setDelivery] = useState<WishlistDelivery>();
  const [deliveryFailed, setDeliveryFailed] = useState(false);
  const [deliveryRevision, setDeliveryRevision] = useState(0);

  const ownerActivity = pane === 'activity' && owner;
  const ownWishlist = owner && person === viewerId && (!ownerActivity || filter === 'Wanted');

  useEffect(() => {
    if (!ownWishlist || addressBook) return;
    let active = true;
    setDeliveryFailed(false);
    void readWishlistDelivery(person).then(result => {
      if (active) setDelivery(result);
    }).catch(() => {
      if (active) setDeliveryFailed(true);
    });
    return () => { active = false; };
  }, [ownWishlist, person, addressBook, deliveryRevision]);

  if (ownWishlist && addressBook) {
    const close = () => setAddressBook(false);
    return <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Pressable accessibilityRole="button" onPress={close} style={{ padding: 16, minHeight: 44 }}>
        <Text style={{ color: c.accent }}>Back to Wishlist settings</Text>
      </Pressable>
      <AddressesScreen embedded initialAdd onBack={close} onAddressSaved={id => {
        void selectWishlistDelivery(person, id).catch(() => setAddressSaveNotice('Address added. Choose it below to use it for your wishlist.'))
          .finally(close);
      }} />
    </View>;
  }

  const wishlistContent = <>
    <View style={styles.row}>
      <Text style={[styles.title, styles.fill, { color: c.ink }]}>{owner ? t('My wishlist') : t('{name}’s wishlist').replace('{name}', () => name)}</Text>
      {owner && person === viewerId ? <Pressable accessibilityRole="button"
        accessibilityLabel={settings ? 'Close Wishlist settings' : 'Wishlist settings'} aria-expanded={settings}
        onPress={() => setSettings(value => !value)} style={styles.settingsButton} testID="wishlist-settings">
        <MaterialCommunityIcons name="tune-variant" size={22} color={c.accent} />
      </Pressable> : null}
    </View>
    {settings && ownWishlist && addressSaveNotice ? <Text accessibilityLiveRegion="polite" style={{ color: c.ink }}>{addressSaveNotice}</Text> : null}
    {settings && ownWishlist ? <WishlistAddressSettings owner={person} c={c} delivery={delivery} failed={deliveryFailed}
      retry={() => setDeliveryRevision(value => value + 1)} onAdd={() => { setAddressSaveNotice(''); setAddressBook(true); }}
      onChange={selectedId => { setAddressSaveNotice(''); setDelivery(current => current ? { ...current, selectedId } : current); }} /> : null}
    {owner ? <WishlistReviewCards key={'samples:' + person} c={c} /> : null}
    {owner ? <Text style={{ color: c.muted }}>{t('Show eligible Goodies wishes so others can grant them. Choose which saved products to share on your wishlist.')}</Text> : null}
    <WishlistItems key={person} person={person} owner={owner} c={c} />
    {viewerId ? <>
      <Text style={[styles.title, { color: c.ink }]}>{t('Goodies wishes')}</Text>
      <GoodiesWishlist key={person + ':' + viewerId} personId={person} viewerId={viewerId} addressId={owner ? delivery?.selectedId : undefined} />
    </> : null}
  </>;

  function changeFilter(next: ActivityDirection) {
    setFilter(next);
    if (next === 'Received' || next === 'Granted') onDirection(next === 'Received' ? 'received' : 'granted');
  }

  return <ScrollView keyboardShouldPersistTaps="handled" testID="profile-wishes-page" style={{ flex: 1, backgroundColor: c.bg }} contentContainerStyle={[styles.content, { paddingBottom: bottom + 20 }]}>
    {ownerActivity ? (
      <OwnerGiftActivity key={person + ':' + viewerId} person={person} viewerId={viewerId} filter={filter}
        onFilterChange={changeFilter} onWishlist={onWishlist} wishlistContent={wishlistContent} c={c} />
    ) : <>
      {wishlistContent}
      {!owner ? <>
        <Text style={[styles.title, { color: c.ink }]}>{t('Shared gifts')}</Text>
        <ActivityChoices options={['received', 'granted']} current={direction} onChange={onDirection} c={c}
          label={value => t(value === 'received' ? 'Received' : 'Granted')} />
        <GiftItems key={person + ':' + direction} person={person} direction={direction} owner={false} c={c} />
      </> : null}
    </>}
  </ScrollView>;
}

type ActivityDirection = 'All' | 'Received' | 'Granted' | 'Wanted';
const activityDirections: readonly ActivityDirection[] = ['All', 'Received', 'Granted', 'Wanted'];
const activityStatuses: readonly GiftStatusFilter[] = ['All statuses', 'In progress', 'Delivered', 'Closed'];

function ActivityChoices<Value extends string>({ options, current, onChange, c, label }: {
  options: readonly Value[]; current: Value; onChange: (value: Value) => void; c: Palette; label: (value: Value) => string;
}) {
  return <View style={styles.tabs} accessibilityRole="tablist">
    {options.map(option => <Pressable key={option} accessibilityRole="tab" aria-selected={option === current} onPress={() => onChange(option)}
      style={[styles.tab, { borderColor: option === current ? c.accent : c.line, backgroundColor: option === current ? c.pink : c.surface }]}>
      <Text style={[styles.tabLabel, { color: option === current ? c.accent : c.ink }]}>{label(option)}</Text>
    </Pressable>)}
  </View>;
}

function OwnerGiftActivity({ person, viewerId, filter, onFilterChange, onWishlist, wishlistContent, c }: {
  person: string; viewerId: string; filter: ActivityDirection; onFilterChange: (filter: ActivityDirection) => void;
  onWishlist?: () => void; wishlistContent: ReactNode; c: Palette;
}) {
  const { t } = useWantissLanguage();
  const [status, setStatus] = useState<GiftStatusFilter>('All statuses');
  const [settings, setSettings] = useState(false);
  const [recognition, setRecognition] = useState<WishRecognitionCounts | null>(null);
  const [deliveredGoodies, setDeliveredGoodies] = useState<DeliveredGoodiesGift[]>();
  const [activityRevision, setActivityRevision] = useState(0);

  useEffect(() => {
    let active = true;
    void readWishRecognition(person).then(counts => { if (active) setRecognition(counts); }).catch(() => {});
    return () => { active = false; };
  }, [person]);

  function changeDirection(next: ActivityDirection) {
    if (next === 'Wanted') setSettings(false);
    onFilterChange(next);
  }

  const visibleDirections: readonly GiftDirection[] = filter === 'All' ? ['received', 'granted'] : [filter === 'Received' ? 'received' : 'granted'];

  return <>
    <View style={styles.row}>
      <Text style={[styles.title, styles.fill, { color: c.ink }]}>{t('My recognition')}</Text>
      {recognition ? <WishRecognitionIcons received={recognition.received ?? 0} granted={recognition.granted ?? 0}
        showReceived={recognition.received != null} showGranted={recognition.granted != null}
        onExplain={kind => { setSettings(false); changeDirection(kind === 'granted' ? 'Granted' : 'Received'); }} /> : null}
      {filter !== 'Wanted' ? <Pressable accessibilityRole="button" accessibilityLabel={settings ? 'Close Gift Activity settings' : 'Gift Activity settings'}
        aria-expanded={settings} onPress={() => setSettings(value => !value)} style={styles.settingsButton} testID="gift-activity-settings">
        <MaterialCommunityIcons name="tune-variant" size={22} color={c.accent} />
      </Pressable> : null}
    </View>
    <ActivityChoices options={activityDirections} current={filter} onChange={changeDirection} c={c} label={t} />
    {filter === 'Wanted' ? wishlistContent : settings ? <>
      <GiftAudience person={person} c={c} />
      {visibleDirections.map(kind => <GiftItems key={person + ':settings:' + kind} person={person} direction={kind} owner manage c={c} />)}
      {onWishlist ? <Pill c={c} label={t('My wishlist')} onPress={onWishlist} /> : null}
    </> : <>
      <ActivityChoices options={activityStatuses} current={status} onChange={setStatus} c={c} label={t} />
      {viewerId ? <GoodiesWishlist key={activityRevision} personId={person} viewerId={viewerId} direction={filter} statusFilter={status}
        onDeliveredGifts={setDeliveredGoodies} /> : null}
      {(!viewerId || deliveredGoodies) && (status === 'All statuses' || status === 'Delivered') ?
        visibleDirections.map(kind => <GiftItems key={person + ':activity:' + kind} person={person}
          direction={kind} owner goodies={deliveredGoodies} c={c} />) : null}
      {viewerId ? <View style={[styles.items, styles.discovery, { borderTopColor: c.line }]}>
        <Text style={[styles.title, { color: c.ink }]}>{t('Wishes you can grant')}</Text>
        <GoodiesWishlist personId={person} viewerId={viewerId} discover
          onPurchased={() => setActivityRevision(value => value + 1)} />
      </View> : null}
    </>}
  </>;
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
  const { t } = useWantissLanguage();
  const get = useCallback((offset: number) => readProfileWishlist(person, offset), [person]);
  const page = useWishPage(get, setProfileWishShared);
  return <View style={styles.items} testID="public-wishlist-items">
    {page.items.map(item => {
      const visibility = owner ? <WishVisibilityButton c={c} title={item.title} shared={item.shared} disabled={page.saving}
        overlay={!!item.image_url} onChange={value => void page.change(item.row_key, value)} /> : null;
      return <View key={item.row_key} style={[styles.row, styles.section, { backgroundColor: c.surface }]}>
        {item.image_url ? owner ? <WishProductPhoto c={c} source={{ uri: item.image_url }} thumbnail>
          {visibility}
        </WishProductPhoto> : <Image source={{ uri: item.image_url }} style={styles.image} /> : null}
        <View style={styles.fill}>
          <Text style={{ color: c.ink }}>{item.title}</Text>
          {owner ? <Text style={{ color: c.muted }}>{t(item.shared ? 'Shown' : 'Hidden')}</Text> : null}
        </View>
        {!item.image_url ? visibility : null}
      </View>;
    })}
    <PageStatus c={c} {...page} empty={owner ? 'No active saved products yet.' : 'No public wishes yet.'} />
  </View>;
}

function GiftItems({ person, direction, owner, c, manage = false, goodies }: {
  person: string; direction: GiftDirection; owner: boolean; c: Palette; manage?: boolean; goodies?: readonly DeliveredGoodiesGift[];
}) {
  const { t } = useWantissLanguage();
  const get = useCallback((offset: number) => readProfileGifts(person, direction, offset), [person, direction]);
  const page = useWishPage(get, setProfileGiftShared);
  const visible = owner && direction === 'received' && goodies
    ? page.items.filter(item => !goodies.some(gift => gift.recipient && gift.id === item.row_key)) : page.items;
  const canShare = owner && (manage || direction === 'granted');
  if (owner && !manage && !visible.length && !page.loading && !page.error && !page.hasMore) {
    return direction === 'granted' ? <WishReviewCards c={c} kind="granted" /> : null;
  }
  return <View style={styles.items} testID="profile-gift-activity-items">
    {manage ? <Text style={[styles.title, { color: c.ink }]}>{t(direction === 'received' ? 'Received' : 'Granted')}</Text> : null}
    {visible.map(item => {
      const order = goodies?.find(gift => gift.id === item.row_key);
      return <View key={item.row_key} style={[styles.row, styles.section, { backgroundColor: c.surface }]}>
        <View style={styles.fill}>
          <Text style={{ color: c.ink }}>{item.product_title ?? t('Delivered gift')}</Text>
          {order ? <Text style={{ color: c.muted }}>{order.order_code} · {t('Delivered')}</Text> : null}
          {owner && item.delivered_at ? <Text style={{ color: c.muted }}>{new Date(item.delivered_at).toLocaleDateString()}</Text> : null}
          {owner && !item.product_title ? <Text style={{ color: c.muted }}>{t('Product details unavailable.')}</Text> : null}
          {canShare && item.product_title ? <Text style={{ color: c.muted }}>{t(item.shared ? 'Sharing enabled' : 'Hidden')}</Text> : null}
        </View>
        {canShare && item.product_title ? <WishVisibilityButton c={c} title={item.product_title} shared={item.shared}
          disabled={page.saving} onChange={value => void page.change(item.row_key, value)} /> : null}
      </View>;
    })}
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
  discovery: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 16, marginTop: 6 },
  title: { fontSize: 17, fontWeight: '400' },
  section: { borderRadius: 9, padding: 10, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9, minHeight: 44 },
  fill: { flex: 1, minWidth: 0, gap: 3 },
  tabs: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  tab: { paddingHorizontal: 10, paddingVertical: 7, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth, minHeight: 36, justifyContent: 'center' },
  tabLabel: { fontFamily: 'Inter_400Regular', fontSize: 12, fontWeight: '400' },
  settingsButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  image: { width: 42, height: 42, borderRadius: 6 },
});
