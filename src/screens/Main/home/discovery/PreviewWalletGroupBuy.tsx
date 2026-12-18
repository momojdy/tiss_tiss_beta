import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {AccessibilityInfo, AppState, Pressable, ScrollView, StyleSheet, Text, View, type LayoutChangeEvent, type NativeScrollEvent, type NativeSyntheticEvent} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {LinearGradient} from 'expo-linear-gradient';
import Svg, {Path} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {supabase} from '../../../../lib/supabase';
import {colors, PreviewImage} from './PreviewPrimitives';
import {formatPreviewPrice, type PreviewProduct} from './previewTypes';
import {
  checkPreviewWalletGroupEligibility, getPreviewGroupSessions, previewGroupClock,
  previewGroupSecondsRemaining, requiredPreviewWalletUsdCents, previewLatestGroupParticipants,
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
      .select('wantiss_rate,expires_at').eq('from_currency', 'USD')
      .eq('to_currency', 'PHP').eq('is_active', true)
      .order('created_at', {ascending: false}).limit(10);
    if (rateErr) return {status: 'error'};
    const now = Date.now();
    const row = (rates || []).find(rate =>
      (!rate.expires_at || new Date(rate.expires_at).getTime() > now) &&
      Number.isFinite(Number(rate.wantiss_rate)) && Number(rate.wantiss_rate) > 0);
    return row ? {status: 'ready', balanceUsd, phpPerUsd: Number(row.wantiss_rate)} : {status: 'missing_rate'};
  } catch { return {status: 'error'}; }
}

// Local photographic demo portraits, not actual group participants.
// Bundled from MUI's sample avatar set so the preview works offline.
const DEMO_AVATAR_PHOTOS = [
  require('../../../../assets/home-preview/avatars/group-01.jpg'),
  require('../../../../assets/home-preview/avatars/group-02.jpg'),
  require('../../../../assets/home-preview/avatars/group-03.jpg'),
  require('../../../../assets/home-preview/avatars/group-04.jpg'),
  require('../../../../assets/home-preview/avatars/group-05.jpg'),
  require('../../../../assets/home-preview/avatars/group-06.jpg'),
  require('../../../../assets/home-preview/avatars/group-07.jpg'),
] as const;

function PreviewGroupAvatar({groupIndex, personIndex, photoIndex}: {groupIndex: number; personIndex: number; photoIndex: number}) {
 const {styles:s}=useTheme();
  const photo = DEMO_AVATAR_PHOTOS[Math.max(0,photoIndex) % DEMO_AVATAR_PHOTOS.length];
  return <View testID={'preview-wallet-group-avatar-' + groupIndex + '-' + personIndex}
    style={[s.avatar, personIndex > 0 && s.avatarOverlap]}>
    {photoIndex<0?<Text style={s.youAvatar}>Y</Text>:<PreviewImage source={photo} contentFit="cover" style={s.avatarPhoto}/>}
  </View>;
}

/** Single clipped line with a measured, short fade; no vertical stacking. */
function GroupParticipantNames({names}: {names: readonly string[]}) {
 const {styles:s,colors}=useTheme();
  const label = names.join(', ');
  const [available, setAvailable] = useState(0);
  const [natural, setNatural] = useState(0);
  const overflow = available > 0 && natural > available + 1;
  return <View testID="preview-wallet-group-names" style={s.groupNames} accessible accessibilityLabel={label}
    onLayout={event => setAvailable(event.nativeEvent.layout.width)}>
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <ScrollView horizontal scrollEnabled={false} showsHorizontalScrollIndicator={false}
        bounces={false} overScrollMode="never" automaticallyAdjustContentInsets={false}
        style={s.groupNameLine} contentContainerStyle={s.groupNameContent}
        onContentSizeChange={width => setNatural(width)}>
        <Text numberOfLines={1} maxFontSizeMultiplier={1.1} style={[s.groupTitle, names.length > 1 && s.compactGroupName]}>{label}</Text>
      </ScrollView>
    </View>
    {overflow ? <LinearGradient testID="preview-wallet-group-name-fade" pointerEvents="none"
      colors={['rgba(255,255,255,0)', colors.surface]} start={{x:0,y:.5}} end={{x:1,y:.5}}
      style={[s.groupNameFade, {width: Math.min(14, available / 3)}]}/> : null}
  </View>;
}

const GROUP_ROW_HEIGHT = 48;
const GROUP_VISIBLE_ROWS = 2;
const GROUP_ADVANCE_MS = 3900;
const GROUP_PAUSE_AFTER_TOUCH_MS = 9000;

/** Light, continuous rotation through every sample group; the join gate is unchanged. */
export function PreviewWalletGroupSection({product, offer, active, joinedGroupIds, onSelect, onLayout}: {
  product: PreviewProduct; offer: PreviewGroupOffer; active: boolean;
  joinedGroupIds: readonly string[]; onSelect: (group: PreviewGroupSession) => void;
  onLayout?: (event: LayoutChangeEvent) => void;
}) {
 const {styles:s,colors}=useTheme();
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

  return <View testID="preview-wallet-group-section" style={s.section} onLayout={onLayout}>
    <View style={s.offerLine}>
      <View style={s.offerAmounts}>
        <Text style={s.offerPrice}>{formatPreviewPrice(offer.groupPricePhp)}</Text>
        <Text style={s.strike}>{formatPreviewPrice(offer.normalPricePhp)}</Text>
        <Text style={s.savings}>Save {formatPreviewPrice(offer.savingPhp)}</Text>
      </View>
      <View style={s.walletRequirement}>
        <Svg width={13} height={13} viewBox="0 0 24 24" fill="none" stroke={colors.danger} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Path d="M20 8V5H5a2 2 0 0 0 0 4h16v11H5a2 2 0 0 1-2-2V7m18 5h-5a2 2 0 0 0 0 4h5"/></Svg>
        <Text style={s.walletOnly}>Wantiss wallet funds required</Text>
      </View>
    </View>
    <View testID="preview-wallet-group-viewport" style={s.groupViewport}>
      <ScrollView ref={scroll} nestedScrollEnabled bounces={false}
        snapToInterval={GROUP_ROW_HEIGHT} decelerationRate="fast"
        showsVerticalScrollIndicator={false} scrollEventThrottle={64}
        onScrollBeginDrag={() => {pauseUntil.current = Date.now() + GROUP_PAUSE_AFTER_TOUCH_MS;}}
        onScrollEndDrag={settle} onMomentumScrollEnd={settle}
        accessibilityLabel="Group purchases, swipe vertically to see all groups">
        {displayGroups.map((group, index) => {
          const remaining = previewGroupSecondsRemaining(group.endsAtMs, now);
          const joined = joinedGroupIds.includes(group.id);
          const disabled = joined || remaining <= 0;
          const participants = previewLatestGroupParticipants(group, joined);
          const placesLeft = Math.max(0, group.requiredMembers - group.currentMembers - (joined ? 1 : 0));
          return <View key={group.id + '-' + index} style={s.groupRow}
            testID={'preview-wallet-group-' + group.id + (index >= groups.length ? '-loop' : '')}>
            <View style={s.groupPeople}>
              <View style={s.avatarRail}>
                {participants.map((member,personIndex)=><PreviewGroupAvatar key={member.id} groupIndex={index % groups.length} personIndex={personIndex} photoIndex={member.photoIndex}/>)}
              </View>
              <GroupParticipantNames names={participants.map(member=>member.name)}/>
            </View>
            <View style={s.groupTiming}>
              <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[s.places, disabled && s.timerInactive]}>{joined ? 'Joined' : remaining <= 0 ? 'Ended' : placesLeft + ' needed'}</Text>
              <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[s.timer, disabled && s.timerInactive]}>{previewGroupClock(remaining)}</Text>
            </View>
            <Pressable testID={'preview-wallet-group-join-' + group.id + (index >= groups.length ? '-loop' : '')}
              accessibilityRole="button" accessibilityLabel={joined ? 'Already joined group' : 'Join group'}
              accessibilityState={{disabled}}
              disabled={disabled} onPress={() => onSelect(group)}
              style={({pressed}) => [s.joinTouch, pressed && !disabled && s.joinPressed]}>
              <View style={[s.joinButton, disabled && s.joinButtonInactive]}>
                <Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={[s.joinText, disabled && s.joinInactive]}>{joined ? 'Joined' : remaining ? 'Join now' : 'Ended'}</Text>
              </View>
            </Pressable>
          </View>;
        })}
      </ScrollView>
    </View>
  </View>;
}

export function ShoppingGroupBuyDraftPreview({groupPrice,regularPrice,saving,requiredBuyers,seconds}:{
 groupPrice?:string;
 regularPrice:string;
 saving?:string;
 requiredBuyers:number;
 seconds:number;
}){
 const {styles:s}=useTheme();
 return <View style={s.offerLine} testID="general-group-buy-draft-preview">
  <View style={s.offerAmounts}>
   {groupPrice?<><Text style={s.offerPrice}>{groupPrice}</Text><Text style={s.strike}>{regularPrice}</Text><Text style={s.savings}>Save {saving}</Text></>:null}
  </View>
  <View style={s.groupTiming}>
   {requiredBuyers>=2?<Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={s.places}>{requiredBuyers} needed</Text>:null}
   {seconds>0?<Text maxFontSizeMultiplier={1.2} numberOfLines={1} style={s.timer}>{previewGroupClock(seconds)}</Text>:null}
  </View>
 </View>;
}

export function PreviewWalletGroupJoinOverlay({product, offer, group, joined, commitmentsUsdCents, onClose, onPreviewJoin}: {
  product: PreviewProduct; offer: PreviewGroupOffer; group: PreviewGroupSession;
  joined: boolean; commitmentsUsdCents: number; onClose: () => void;
  onPreviewJoin: (join: PreviewGroupJoin) => void;
}) {
 const {styles:s,colors}=useTheme();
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
    <Pressable accessibilityRole="button" accessibilityLabel="Dismiss group purchase"
      style={StyleSheet.absoluteFill} onPress={onClose}/>
    <View role="dialog" accessibilityLabel="Wallet group purchase"
      style={[s.panel, {paddingBottom: Math.max(insets.bottom, 14)}]}>
      <View style={s.handle}/>
      <View style={s.row}><Text style={s.panelHeading}>Join group</Text>
        <Pressable testID="preview-wallet-group-close" accessibilityRole="button" accessibilityLabel="Close"
          onPress={onClose} style={s.close}><Ionicons name="close" size={22} color={colors.ink}/></Pressable></View>
      <View style={s.row}><PreviewImage source={product.images[0]} style={s.thumb}/>
        <View style={s.flex}><Text numberOfLines={2} style={s.productTitle}>{product.title}</Text>
          <Text style={s.groupPrice}>{formatPreviewPrice(offer.groupPricePhp)}</Text>
          <Text style={s.hint}>One item · {previewGroupClock(previewGroupSecondsRemaining(group.endsAtMs, now))}</Text></View></View>
      <View style={s.walletInfo}><Text style={s.label}>Wantiss Wallet (read only)</Text>
        {wallet.status === 'ready' ? <>
          <Text testID="preview-wallet-group-balance" style={s.balance}>{'US$' + wallet.balanceUsd.toFixed(2)}</Text>
          <Text style={s.hint}>{'≈ ' + formatPreviewPrice(wallet.balanceUsd * wallet.phpPerUsd)} · estimated available</Text>
          <Text style={s.hint}>{'Commitments: US$' + (commitmentsUsdCents / 100).toFixed(2)} · no funds held</Text>
          <Text style={s.label}>{'Required: US$' + ((requiredPreviewWalletUsdCents(offer.groupPricePhp, wallet.phpPerUsd) || 0) / 100).toFixed(2)}</Text>
          <Text testID="preview-wallet-group-eligibility" style={eligible?.allowed ? s.ok : s.warning}>
            {eligible?.allowed ? 'Sufficient Wallet balance' :
              eligible?.reason === 'insufficient_funds' ? 'Insufficient Wallet funds. Cards are not permitted.' :
              eligible?.reason === 'expired' ? 'This group has expired.' :
              eligible?.reason === 'already_joined' ? 'Already joined this group.' : 'Quote unavailable.'}</Text>
        </> : <Text accessibilityLiveRegion="polite" style={s.warning}>{reason}</Text>}
      </View>
      <View style={s.row}><Ionicons name="shield-checkmark-outline" size={18} color={colors.accent}/>
        <Text style={s.explain}>Wallet balance required. Cards, cash and split payments are not available for group buys.</Text></View>
      <Text style={s.disclaimer}>No funds will be reserved, debited or transferred.</Text>
      {wallet.status !== 'ready' && wallet.status !== 'loading' ?
        <Pressable testID="preview-wallet-group-retry" accessibilityRole="button" onPress={() => {void refresh();}}
          style={s.retry}><Text style={s.retryText}>Retry Wallet check</Text></Pressable> : null}
      <Pressable testID="preview-wallet-group-confirm" accessibilityRole="button"
        accessibilityLabel="Join group with sufficient Wallet funds only"
        accessibilityState={{disabled: !eligible?.allowed || confirming}}
        disabled={!eligible?.allowed || confirming} onPress={() => {void confirm();}}
        style={[s.confirm, (!eligible?.allowed || confirming) && s.confirmDisabled]}>
        <Text style={s.confirmText}>{confirming ? 'Checking…' : 'Join'}</Text>
      </Pressable>
    </View>
  </View>;
}

const useTheme=()=>useCommerceTheme(s,colors);
const s = StyleSheet.create({
  section: {marginHorizontal: 16, marginVertical: 6, paddingVertical: 4,
    backgroundColor: colors.surface},
  row: {flexDirection: 'row', alignItems: 'center', gap: 9},
  offerLine: {flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6,
    backgroundColor: '#FFF5FA', borderRadius: 5, paddingHorizontal: 8, paddingVertical: 6, marginBottom: 3},
  offerAmounts: {flexDirection: 'row', alignItems: 'baseline', gap: 5, flexWrap: 'wrap', flex: 1, minWidth: 0},
  offerPrice: {fontSize: 17, lineHeight: 22, color: colors.accent, fontWeight: '600'},
  strike: {fontSize: 10, color: colors.muted, textDecorationLine: 'line-through'},
  savings: {fontSize: 10, lineHeight: 15, color: colors.accent, backgroundColor: colors.blush,
    borderRadius: 3, paddingHorizontal: 4, overflow: 'hidden'},
  walletRequirement: {flexDirection: 'row', alignItems: 'center', gap: 3, flexShrink: 1, maxWidth: '48%'},
  walletOnly: {fontSize: 9, lineHeight: 14, color: colors.muted, flexShrink: 1},
  groupViewport: {height: GROUP_ROW_HEIGHT * GROUP_VISIBLE_ROWS, overflow: 'hidden'},
  groupRow: {height: GROUP_ROW_HEIGHT, flexDirection: 'row', alignItems: 'center',
    justifyContent: 'space-between', paddingHorizontal: 2, borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.line, gap: 8},
  groupPeople: {flex: 1, flexDirection: 'row', alignItems: 'center', minWidth: 0, gap: 7},
  avatarRail: {flexShrink: 0, flexDirection: 'row', alignItems: 'center'},
  groupNames: {flex:1,minWidth:0,justifyContent:'center',overflow:'hidden'},
  groupNameLine: {height:20,flexGrow:0,flexShrink:0},
  groupNameContent: {alignItems:'center'},
  groupNameFade: {position:'absolute',right:0,top:0,bottom:0},
  compactGroupName: {fontSize:10,lineHeight:13},
  youAvatar:{fontSize:12,color:colors.accent,textAlign:'center',lineHeight:28},
  avatar: {width: 30, height: 30, borderRadius: 15, borderWidth: 1,
    borderColor: colors.surface, backgroundColor: colors.blush, overflow: 'hidden'},
  avatarPhoto: {width: '100%', height: '100%'},
  avatarOverlap: {marginLeft: -9},
  groupTitle: {fontSize: 12, lineHeight: 17, color: colors.ink, fontWeight: '400', flexShrink: 0},
  groupTiming: {minWidth: 65, flexShrink: 0, alignItems: 'flex-end', justifyContent: 'center', gap: 1},
  places: {fontSize: 10, lineHeight: 14, color: colors.accent},
  timer: {fontSize: 11, lineHeight: 15, fontVariant: ['tabular-nums'], color: colors.muted,
    flexShrink: 0},
  timerInactive: {color: colors.muted},
  joinTouch: {minWidth: 72, minHeight: 44, alignItems: 'stretch', justifyContent: 'center', flexShrink: 0},
  joinButton: {minHeight: 31, backgroundColor: colors.accent, borderRadius: 4,
    paddingHorizontal: 9, paddingVertical: 5, alignItems: 'center', justifyContent: 'center'},
  joinButtonInactive: {backgroundColor: colors.soft},
  joinPressed: {opacity: 0.75},
  joinText: {fontSize: 11, lineHeight: 16, color: '#FFFFFF', fontWeight: '500'},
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
