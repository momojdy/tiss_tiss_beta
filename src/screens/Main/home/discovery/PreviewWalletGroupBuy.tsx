import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, AppState, Pressable, ScrollView, StyleSheet, Text, View, type NativeScrollEvent, type NativeSyntheticEvent} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import Svg, {Circle, Ellipse, Path} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {supabase} from '../../../../lib/supabase';
import {colors, PreviewImage} from './PreviewPrimitives';
import {formatPreviewPrice, type PreviewProduct} from './previewTypes';
import {
  checkPreviewWalletGroupEligibility, getPreviewGroupSessions, previewGroupClock,
  previewGroupSecondsRemaining, requiredPreviewWalletUsdCents,
  type PreviewGroupJoin, type PreviewGroupOffer, type PreviewGroupSession,
} from './previewWalletGroupPolicy';

type WalletReading =
  | {status: 'loading' | 'sign_in' | 'missing_wallet' | 'missing_rate' | 'error'}
  | {status: 'ready'; balanceUsd: number; phpPerUsd: number};

/** Wallet balance + exchange rate reads only. No charge, transfer or reservation. */
async function readWallet(): Promise<WalletReading> {
  try {
    const {data: userData, error: userErr} = await supabase.auth.getUser();
    if (userErr || !userData.user) return {status: 'sign_in'};
    const {data: wallet, error: walletErr} = await supabase.from('wallets')
      .select('balance').eq('user_id', userData.user.id).maybeSingle();
    if (walletErr) return {status: 'error'};
    if (!wallet) return {status: 'missing_wallet'};
    const balanceUsd = Number(wallet.balance);
    if (!Number.isFinite(balanceUsd) || balanceUsd < 0) return {status: 'error'};
    const {data: rates, error: rateErr} = await supabase.from('exchange_rates')
      .select('market_rate,expires_at').eq('from_currency', 'USD')
      .eq('to_currency', 'PHP').eq('is_active', true)
      .order('created_at', {ascending: false}).limit(10);
    if (rateErr) return {status: 'error'};
    const now = Date.now();
    const row = (rates || []).find(rate =>
      (!rate.expires_at || new Date(rate.expires_at).getTime() > now) &&
      Number.isFinite(Number(rate.market_rate)) && Number(rate.market_rate) > 0);
    return row ? {status: 'ready', balanceUsd, phpPerUsd: Number(row.market_rate)} : {status: 'missing_rate'};
  } catch { return {status: 'error'}; }
}

// Visible illustrated avatar portraits for sample groups. No real buyers or
// profile pictures are implied; portraits remain stable when the list loops.
const DEMO_AVATAR_COLORS = [
  {background: '#E8D7E6', skin: '#E4AD87', hair: '#40313C', shirt: '#815E87'},
  {background: '#D7E5E9', skin: '#B97F60', hair: '#2C343C', shirt: '#7D92A2'},
  {background: '#EEE0CF', skin: '#F2C6A6', hair: '#6C4632', shirt: '#B6806C'},
  {background: '#D8E4D4', skin: '#A96E4F', hair: '#292E2A', shirt: '#5B817B'},
  {background: '#E2DDEB', skin: '#DFAD8D', hair: '#553849', shirt: '#997DA2'},
  {background: '#EADFD3', skin: '#C98F6E', hair: '#383536', shirt: '#8795B1'},
] as const;

function PreviewGroupAvatar({groupIndex, personIndex}: {groupIndex: number; personIndex: number}) {
  const palette = DEMO_AVATAR_COLORS[(groupIndex * 2 + personIndex) % DEMO_AVATAR_COLORS.length];
  return <View testID={'preview-wallet-group-avatar-' + groupIndex + '-' + personIndex}
    style={[s.avatar, personIndex > 0 && s.avatarOverlap]}>
    <Svg width="100%" height="100%" viewBox="0 0 32 32">
      <Circle cx="16" cy="16" r="16" fill={palette.background}/>
      <Ellipse cx="16" cy="34" rx="16" ry="13" fill={palette.shirt}/>
      <Path d="M8.1 14.5C8.1 7.8 11.2 5 16.1 5C21.3 5 24.3 8.8 24 15.7L22.8 20.6H9Z"
        fill={palette.hair}/>
      <Ellipse cx="16" cy="16.8" rx="7.25" ry="8.2" fill={palette.skin}/>
      <Path d="M8.5 14.7C8.2 8.5 11.8 6 16.5 6C20 6 23.7 8.5 23.6 13.4C20.9 12.5 19.3 11 18 10C16.3 12.5 13.1 14.3 8.5 14.7Z"
        fill={palette.hair}/>
      <Circle cx="13.4" cy="17" r=".67" fill="#3F3133"/>
      <Circle cx="18.6" cy="17" r=".67" fill="#3F3133"/>
      <Path d="M14 20.6Q16 21.9 18 20.6" stroke="#845653" strokeWidth=".75" fill="none" strokeLinecap="round"/>
    </Svg>
  </View>;
}

const GROUP_ROW_HEIGHT = 48;
const GROUP_VISIBLE_ROWS = 2;
const GROUP_ADVANCE_MS = 3900;
const GROUP_PAUSE_AFTER_TOUCH_MS = 9000;

/** Light, continuous rotation through every sample group; the join gate is unchanged. */
export function PreviewWalletGroupSection({product, offer, active, joinedGroupIds, onSelect}: {
  product: PreviewProduct; offer: PreviewGroupOffer; active: boolean;
  joinedGroupIds: readonly string[]; onSelect: (group: PreviewGroupSession) => void;
}) {
  const groups = getPreviewGroupSessions(product.id);
  const [now, setNow] = useState(() => Date.now());
  const [reducedMotion, setReducedMotion] = useState(false);
  const [foreground, setForeground] = useState(AppState.currentState === 'active');
  const scroll = useRef<ScrollView>(null);
  const rowIndex = useRef(0);
  const pauseUntil = useRef(0);
  const wrapTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const displayGroups = groups.length > GROUP_VISIBLE_ROWS
    ? [...groups, ...groups.slice(0, GROUP_VISIBLE_ROWS)] : groups;

  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then(value => {if (live) setReducedMotion(value);})
      .catch(() => undefined);
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    const app = AppState.addEventListener('change', state => setForeground(state === 'active'));
    return () => {live = false; motion.remove(); app.remove();};
  }, []);

  useEffect(() => {
    // The group timer reflects the original deadline, not the carousel position.
    if (!active || !foreground) return;
    setNow(Date.now());
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(clock);
  }, [active, foreground]);

  useEffect(() => {
    if (!active || !foreground || reducedMotion || groups.length <= GROUP_VISIBLE_ROWS) return;
    const interval = setInterval(() => {
      if (Date.now() < pauseUntil.current) return;
      const next = rowIndex.current + 1;
      rowIndex.current = next;
      scroll.current?.scrollTo({y: next * GROUP_ROW_HEIGHT, animated: true});
      if (next >= groups.length) {
        // The first two rows are duplicated after the last row, so the wrap is
        // invisible: animate into the duplicates, then reset without animation.
        if (wrapTimer.current) clearTimeout(wrapTimer.current);
        wrapTimer.current = setTimeout(() => {
          scroll.current?.scrollTo({y: 0, animated: false});
          rowIndex.current = 0;
          wrapTimer.current = null;
        }, 650);
      }
    }, GROUP_ADVANCE_MS);
    return () => {
      clearInterval(interval);
      if (wrapTimer.current) clearTimeout(wrapTimer.current);
      wrapTimer.current = null;
    };
  }, [active, foreground, reducedMotion, groups.length]);

  const settle = (event: NativeSyntheticEvent<NativeScrollEvent>) => {
    const index = Math.round(event.nativeEvent.contentOffset.y / GROUP_ROW_HEIGHT);
    if (index >= groups.length) {
      scroll.current?.scrollTo({y: 0, animated: false});
      rowIndex.current = 0;
    } else rowIndex.current = Math.max(0, index);
  };

  const forming = groups.filter(group => group.endsAtMs > now &&
    !joinedGroupIds.includes(group.id)).length;

  return <View testID="preview-wallet-group-section" style={s.section}>
    <View style={s.offerLine}>
      <Text style={s.offerPrice}>{formatPreviewPrice(offer.groupPricePhp)}</Text>
      <Text style={s.strike}>{formatPreviewPrice(offer.normalPricePhp)}</Text>
      <Text style={s.savings}>Save {formatPreviewPrice(offer.savingPhp)}</Text>
    </View>
    <View style={s.groupHeading}>
      <Text style={s.heading}>{forming} demo groups forming</Text>
      <View style={s.walletRequirement}>
        <Ionicons name="wallet-outline" size={12} color={colors.accent}/>
        <Text style={s.walletOnly}>Wantiss wallet funds required</Text>
      </View>
    </View>
    <View testID="preview-wallet-group-viewport" style={s.groupViewport}>
      <ScrollView ref={scroll} nestedScrollEnabled bounces={false}
        snapToInterval={GROUP_ROW_HEIGHT} decelerationRate="fast"
        showsVerticalScrollIndicator={false} scrollEventThrottle={64}
        onScrollBeginDrag={() => {pauseUntil.current = Date.now() + GROUP_PAUSE_AFTER_TOUCH_MS;}}
        onScrollEndDrag={settle} onMomentumScrollEnd={settle}
        accessibilityLabel="Sample group purchases, swipe vertically to see all groups">
        {displayGroups.map((group, index) => {
          const remaining = previewGroupSecondsRemaining(group.endsAtMs, now);
          const joined = joinedGroupIds.includes(group.id);
          const disabled = joined || remaining <= 0;
          const placesLeft = Math.max(0, group.requiredMembers - group.currentMembers - (joined ? 1 : 0));
          return <View key={group.id + '-' + index} style={s.groupRow}
            testID={'preview-wallet-group-' + group.id + (index >= groups.length ? '-loop' : '')}>
            <View style={s.groupPeople}>
              <PreviewGroupAvatar groupIndex={index % groups.length} personIndex={0}/>
              <PreviewGroupAvatar groupIndex={index % groups.length} personIndex={1}/>
              <View style={s.groupInfo}>
                <Text numberOfLines={1} style={s.groupTitle}>
                  {joined ? 'Joined' : 'Group ' + (index % groups.length + 1) + ' · ' + placesLeft + ' needed'}
                </Text>
                <Text numberOfLines={1} style={s.timer}>{previewGroupClock(remaining)}</Text>
              </View>
            </View>
            <Pressable testID={'preview-wallet-group-join-' + group.id + (index >= groups.length ? '-loop' : '')}
              accessibilityRole="button" accessibilityLabel={joined ? 'Already joined sample group' : 'Join sample group'}
              accessibilityState={{disabled}}
              disabled={disabled} hitSlop={8} onPress={() => onSelect(group)}
              style={s.joinTouch}>
              <Text style={[s.joinText, disabled && s.joinInactive]}>{joined ? 'Joined' : remaining ? 'Join' : 'Ended'}</Text>
            </Pressable>
          </View>;
        })}
      </ScrollView>
    </View>
  </View>;
}

export function PreviewWalletGroupJoinOverlay({product, offer, group, joined, commitmentsUsdCents, onClose, onPreviewJoin}: {
  product: PreviewProduct; offer: PreviewGroupOffer; group: PreviewGroupSession;
  joined: boolean; commitmentsUsdCents: number; onClose: () => void;
  onPreviewJoin: (join: PreviewGroupJoin) => void;
}) {
  const insets = useSafeAreaInsets();
  const [wallet, setWallet] = useState<WalletReading>({status: 'loading'});
  const [now, setNow] = useState(() => Date.now());
  const [confirming, setConfirming] = useState(false);
  const mounted = useRef(true);
  const request = useRef(0);
  const pending = useRef(false);
  const refresh = useCallback(async () => {
    const number = ++request.current;
    setWallet({status: 'loading'});
    const reading = await readWallet();
    if (mounted.current && number === request.current) setWallet(reading);
    return reading;
  }, []);
  useEffect(() => {
    mounted.current = true;
    void refresh();
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => {mounted.current = false; request.current++; clearInterval(timer);};
  }, [refresh, group.id]);
  const eligible = wallet.status === 'ready'
    ? checkPreviewWalletGroupEligibility({
      balanceUsd: wallet.balanceUsd, phpPerUsd: wallet.phpPerUsd,
      groupPricePhp: offer.groupPricePhp, committedUsdCents: commitmentsUsdCents,
      nowMs: now, endsAtMs: group.endsAtMs, alreadyJoined: joined,
    }) : null;
  const confirm = async () => {
    if (pending.current || !eligible?.allowed) return;
    pending.current = true;
    setConfirming(true);
    const fresh = await refresh();
    if (!mounted.current) return;
    pending.current = false;
    setConfirming(false);
    if (fresh.status !== 'ready') return;
    const result = checkPreviewWalletGroupEligibility({
      balanceUsd: fresh.balanceUsd, phpPerUsd: fresh.phpPerUsd,
      groupPricePhp: offer.groupPricePhp, committedUsdCents: commitmentsUsdCents,
      nowMs: Date.now(), endsAtMs: group.endsAtMs, alreadyJoined: joined,
    });
    if (!result.allowed) return;
    onPreviewJoin({groupId: group.id, productId: product.id, requiredUsdCents: result.requiredUsdCents});
    onClose();
  };
  const reason = wallet.status === 'loading' ? 'Checking your Wallet…' :
    wallet.status === 'sign_in' ? 'Sign in to Wantiss to access Wallet-only groups.' :
    wallet.status === 'missing_wallet' ? 'This account has no Wantiss Wallet.' :
    wallet.status === 'missing_rate' ? 'No current USD to PHP exchange rate is available.' :
    wallet.status === 'error' ? 'Wallet verification failed. Please retry.' : '';
  return <View testID="preview-wallet-group-join-sheet" style={s.overlay} accessibilityViewIsModal>
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss Wallet group preview"
      style={StyleSheet.absoluteFill} onPress={onClose}/>
    <View role="dialog" accessibilityLabel="Wallet-only group preview"
      style={[s.panel, {paddingBottom: Math.max(insets.bottom, 14)}]}>
      <View style={s.handle}/>
      <View style={s.row}><Text style={s.panelHeading}>Join group</Text>
        <Pressable testID="preview-wallet-group-close" accessibilityRole="button" accessibilityLabel="Close"
          onPress={onClose} style={s.close}><Ionicons name="close" size={22} color={colors.ink}/></Pressable></View>
      <View style={s.row}><PreviewImage source={product.images[0]} style={s.thumb}/>
        <View style={s.flex}><Text numberOfLines={2} style={s.productTitle}>{product.title}</Text>
          <Text style={s.groupPrice}>{formatPreviewPrice(offer.groupPricePhp)}</Text>
          <Text style={s.hint}>One item · {previewGroupClock(previewGroupSecondsRemaining(group.endsAtMs, now))} (demo)</Text></View></View>
      <View style={s.walletInfo}><Text style={s.label}>Wantiss Wallet (read only)</Text>
        {wallet.status === 'ready' ? <>
          <Text testID="preview-wallet-group-balance" style={s.balance}>{'US$' + wallet.balanceUsd.toFixed(2)}</Text>
          <Text style={s.hint}>{'≈ ' + formatPreviewPrice(wallet.balanceUsd * wallet.phpPerUsd)} · estimated available</Text>
          <Text style={s.hint}>{'Demo commitments: US$' + (commitmentsUsdCents / 100).toFixed(2)} · no funds held</Text>
          <Text style={s.label}>{'Required: US$' + ((requiredPreviewWalletUsdCents(offer.groupPricePhp, wallet.phpPerUsd) || 0) / 100).toFixed(2)}</Text>
          <Text testID="preview-wallet-group-eligibility" style={eligible?.allowed ? s.ok : s.warning}>
            {eligible?.allowed ? 'Wallet eligible for this demo' :
              eligible?.reason === 'insufficient_funds' ? 'Insufficient Wallet funds. Cards are not permitted.' :
              eligible?.reason === 'expired' ? 'This preview countdown has expired.' :
              eligible?.reason === 'already_joined' ? 'Already joined this sample group.' : 'Quote unavailable.'}</Text>
        </> : <Text accessibilityLiveRegion="polite" style={s.warning}>{reason}</Text>}
      </View>
      <View style={s.row}><Ionicons name="shield-checkmark-outline" size={18} color={colors.accent}/>
        <Text style={s.explain}>Wallet balance required. Cards, cash and split payments are not available for group buys.</Text></View>
      <Text style={s.disclaimer}>DESIGN PREVIEW ONLY — joining does not reserve, debit or transfer funds. Real groups require atomic server-side Wallet authorization.</Text>
      {wallet.status !== 'ready' && wallet.status !== 'loading' ?
        <Pressable testID="preview-wallet-group-retry" accessibilityRole="button" onPress={() => {void refresh();}}
          style={s.retry}><Text style={s.retryText}>Retry Wallet check</Text></Pressable> : null}
      <Pressable testID="preview-wallet-group-confirm" accessibilityRole="button"
        accessibilityLabel="Join demo group with sufficient Wallet funds only"
        accessibilityState={{disabled: !eligible?.allowed || confirming}}
        disabled={!eligible?.allowed || confirming} onPress={() => {void confirm();}}
        style={[s.confirm, (!eligible?.allowed || confirming) && s.confirmDisabled]}>
        <Text style={s.confirmText}>{confirming ? 'Checking…' : 'Join'}</Text>
      </Pressable>
    </View>
  </View>;
}

const s = StyleSheet.create({
  section: {borderWidth: Math.min(StyleSheet.hairlineWidth, 0.5), borderColor: colors.line,
    borderRadius: 6, paddingHorizontal: 12, paddingTop: 8, paddingBottom: 8,
    gap: 4, backgroundColor: colors.surface},
  row: {flexDirection: 'row', alignItems: 'center', gap: 9},
  offerLine: {flexDirection: 'row', alignItems: 'baseline', gap: 7, flexWrap: 'wrap'},
  offerPrice: {fontSize: 16, lineHeight: 21, color: colors.accent, fontWeight: '600'},
  strike: {fontSize: 10, color: colors.muted, textDecorationLine: 'line-through'},
  savings: {fontSize: 10, color: colors.accent},
  groupHeading: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    gap: 4, paddingTop: 1},
  heading: {fontSize: 11, lineHeight: 16, fontWeight: '600', color: colors.ink, flexShrink: 1},
  walletRequirement: {flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 0},
  walletOnly: {fontSize: 9, lineHeight: 14, color: colors.muted},
  groupViewport: {height: GROUP_ROW_HEIGHT * GROUP_VISIBLE_ROWS, overflow: 'hidden'},
  groupRow: {height: GROUP_ROW_HEIGHT, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line, gap: 7},
  groupPeople: {flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0},
  avatar: {width: 30, height: 30, borderRadius: 15, borderWidth: 1,
    borderColor: colors.surface, backgroundColor: colors.blush, overflow: 'hidden'},
  avatarOverlap: {marginLeft: -9},
  groupInfo: {flex: 1, paddingLeft: 6, flexDirection: 'row', alignItems: 'center', gap: 5, minWidth: 0},
  groupTitle: {fontSize: 10, lineHeight: 15, color: colors.ink, fontWeight: '500', flexShrink: 1},
  timer: {fontSize: 10, lineHeight: 15, fontVariant: ['tabular-nums'], color: colors.danger,
    flexShrink: 0},
  joinTouch: {minWidth: 43, minHeight: 40, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'flex-end', paddingLeft: 4},
  joinText: {fontSize: 11, color: colors.accent, fontWeight: '600'},
  joinInactive: {color: colors.muted},
  groupPrice: {fontSize: 17, fontWeight: '600', color: colors.accent},
  flex: {flex: 1, gap: 4},
  hint: {fontSize: 10, lineHeight: 15, color: colors.muted},
  explain: {flex: 1, color: colors.muted, fontSize: 11, lineHeight: 16},
  disclaimer: {fontSize: 9, lineHeight: 14, color: colors.muted},
  overlay: {...StyleSheet.absoluteFill, zIndex: 100, elevation: 25, justifyContent: 'flex-end',
    backgroundColor: 'rgba(10,7,12,0.52)'},
  panel: {borderTopLeftRadius: 21, borderTopRightRadius: 21, backgroundColor: colors.surface,
    paddingHorizontal: 18, paddingTop: 12, gap: 13, maxHeight: '90%'},
  handle: {alignSelf: 'center', width: 39, height: 4, borderRadius: 4, backgroundColor: '#C6B9C2'},
  panelHeading: {flex: 1, color: colors.ink, fontSize: 16, fontWeight: '600'},
  close: {height: 38, width: 38, alignItems: 'center', justifyContent: 'center'},
  thumb: {width: 58, height: 58, borderRadius: 6},
  productTitle: {fontSize: 12, lineHeight: 17, fontWeight: '600', color: colors.ink},
  walletInfo: {borderRadius: 10, backgroundColor: colors.soft, padding: 12, gap: 6},
  label: {fontSize: 11, fontWeight: '600', color: colors.ink},
  balance: {fontSize: 22, fontWeight: '700', color: colors.ink},
  warning: {fontSize: 11, fontWeight: '600', color: colors.danger, lineHeight: 17},
  ok: {fontSize: 11, fontWeight: '600', color: colors.green, lineHeight: 17},
  retry: {minHeight: 41, borderWidth: 1, borderColor: colors.accent, borderRadius: 9,
    alignItems: 'center', justifyContent: 'center'},
  retryText: {fontSize: 12, color: colors.accent, fontWeight: '600'},
  confirm: {minHeight: 44, alignItems: 'center', justifyContent: 'center'},
  confirmDisabled: {opacity: 0.45},
  confirmText: {fontSize: 13, color: colors.accent, fontWeight: '600'},
});
