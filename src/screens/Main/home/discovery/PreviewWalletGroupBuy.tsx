import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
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

export function PreviewWalletGroupSection({product, offer, active, joinedGroupIds, onSelect}: {
  product: PreviewProduct; offer: PreviewGroupOffer; active: boolean;
  joinedGroupIds: readonly string[]; onSelect: (group: PreviewGroupSession) => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const groups = getPreviewGroupSessions(product.id);
  useEffect(() => {
    if (!active) return;
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [active, product.id]);
  return <View testID="preview-wallet-group-section" style={s.section}>
    <View style={s.row}><Ionicons name="people-outline" size={18} color={colors.accent}/>
      <Text style={s.heading}>Shop together</Text><Text style={s.badge}>WALLET ONLY · DEMO</Text></View>
    <View style={s.row}><Text style={s.groupPrice}>{formatPreviewPrice(offer.groupPricePhp)}</Text>
      <Text style={s.strike}>{formatPreviewPrice(offer.normalPricePhp)}</Text>
      <Text style={s.savings}>Save {formatPreviewPrice(offer.savingPhp)}</Text></View>
    <View style={s.row}><Ionicons name="wallet-outline" size={16} color={colors.accent}/>
      <Text style={s.explain}>Available Wantiss Wallet funds required. No card payments for group buys.</Text></View>
    {groups.map((group, index) => {
      const remaining = previewGroupSecondsRemaining(group.endsAtMs, now);
      const joined = joinedGroupIds.includes(group.id);
      return <View key={group.id} testID={'preview-wallet-group-' + group.id} style={s.group}>
        <View style={s.flex}><Text style={s.groupTitle}>Demo group {index + 1}</Text>
          <Text style={s.hint}>{joined ? group.requiredMembers : group.currentMembers}/{group.requiredMembers} sample places</Text>
          <Text style={s.timer}>{previewGroupClock(remaining)} remaining</Text></View>
        <Pressable testID={'preview-wallet-group-join-' + group.id} accessibilityRole="button"
          accessibilityLabel={joined ? 'Sample group joined' : 'Check Wallet and join demo group'}
          accessibilityState={{disabled: joined || !remaining}} disabled={joined || !remaining}
          onPress={() => onSelect(group)} style={[s.join, (joined || !remaining) && s.disabled]}>
          <Text style={s.joinText}>{joined ? 'Joined' : remaining ? 'Join with Wallet' : 'Ended'}</Text></Pressable>
      </View>;
    })}
    <Text style={s.disclaimer}>Simulated groups and deadlines. No real shoppers, reservations, orders or charges.</Text>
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
      <View style={s.row}><Text style={s.panelHeading}>Join with Wantiss Wallet</Text>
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
        style={[s.confirm, (!eligible?.allowed || confirming) && s.disabled]}>
        <Text style={s.confirmText}>{confirming ? 'Rechecking Wallet…' : 'Join sample group · Wallet only'}</Text>
      </Pressable>
    </View>
  </View>;
}

const s = StyleSheet.create({
  section: {borderTopWidth: 6, borderTopColor: colors.background, paddingHorizontal: 16,
    paddingVertical: 15, gap: 11, backgroundColor: colors.surface},
  row: {flexDirection: 'row', alignItems: 'center', gap: 9},
  heading: {flex: 1, fontSize: 15, fontWeight: '600', color: colors.ink},
  badge: {fontSize: 9, fontWeight: '700', color: colors.accent},
  groupPrice: {fontSize: 20, fontWeight: '700', color: colors.accent},
  strike: {fontSize: 11, textDecorationLine: 'line-through', color: colors.muted},
  savings: {fontSize: 11, color: colors.green},
  explain: {flex: 1, color: colors.muted, fontSize: 11, lineHeight: 16},
  group: {borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line,
    paddingTop: 11, flexDirection: 'row', alignItems: 'center', gap: 10},
  flex: {flex: 1, gap: 4},
  groupTitle: {fontSize: 12, fontWeight: '600', color: colors.ink},
  hint: {fontSize: 10, lineHeight: 15, color: colors.muted},
  timer: {fontSize: 12, color: colors.danger, fontVariant: ['tabular-nums']},
  join: {minHeight: 41, minWidth: 107, paddingHorizontal: 10, borderRadius: 8,
    backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center'},
  joinText: {fontSize: 10, color: '#fff', fontWeight: '600'},
  disabled: {backgroundColor: '#BDB5BE'},
  disclaimer: {fontSize: 10, lineHeight: 15, color: colors.muted},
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
  confirm: {minHeight: 49, backgroundColor: colors.accent, borderRadius: 10, alignItems: 'center', justifyContent: 'center'},
  confirmText: {fontSize: 12, color: '#fff', fontWeight: '600'},
});
