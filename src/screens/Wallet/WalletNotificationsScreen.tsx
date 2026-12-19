import {noticeText,noticeDisplay} from '../../lib/notificationCopy';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import { useWalletTheme, walletForeground, WALLET_DARK } from '../../shared/appearance/walletStyles';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { WalletActivityDetail } from './WalletActivityScreen';
import {featureOrigin, featurePalette, contrastInk} from '../../shared/featurePalette/contract';
import {usePaletteDocument} from '../../shared/featurePalette/useFeaturePalette';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  LayoutAnimation,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  UIManager,
  View,
} from 'react-native';
import { Feather } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';

if (Platform.OS === 'android' && UIManager.setLayoutAnimationEnabledExperimental) {
  UIManager.setLayoutAnimationEnabledExperimental(true);
}

// ============================================================
// COLORS — matched to Wantiss Wallet HTML
// ============================================================
const C = {
  sage: '#ACC8A2',
  sageTint: '#DCE8D2',
  sageWash: 'rgba(220,232,210,0.55)',
  olive: '#1A2517',
  oliveBorder: 'rgba(26,37,23,0.35)',
  oliveSoft: '#5C6B57',
  oliveFaint: '#9AA595',
  paper: '#FFFFFF',
  background: '#F5F8F3',
};

// ============================================================
// TYPES
// ============================================================
type NotificationItem = {
  id: string;
  notificationType: string;
  title: string;
  body: string;
  read: boolean;
  referenceId: string | null;
  metadata: Record<string, any>;
  createdAt: Date;
};

export type WalletNotificationsProps = {
  onBack: () => void;
  /** Navigate to Pay Money Request with the request id. */
  onAcceptRequest: (requestId: string) => void;
  /** Navigate to the order tracking page. Omit to hide order chevrons. */
  onOpenOrder?: (orderId: string) => void;
  /** Navigate to a money request detail page. Omit to hide the link. */
  onOpenRequestDetails?: (requestId: string) => void;
  /** Bump this number (e.g. on screen focus) to silently refresh. */
  refreshSignal?: number;
  showMessage?: (message: string) => void;
};

const WALLET_NOTIFICATION_TYPES = new Set([
  'money_request',
  'money_request_accepted',
  'money_request_accepted_by_you',
  'money_request_declined',
  'money_request_declined_by_you',
  'payment_success',
  'payment_failed',
  'money_received',
  'money_sent',
  'refund',
  'deposit',
  'withdrawal',
]);

const isOrderType = (t: string) => t.startsWith('order_');
const isActionable = (n: NotificationItem) => n.notificationType === 'money_request';
const isTransactionType = (t: string) =>
  t === 'payment_success' ||
  t === 'payment_failed' ||
  t === 'money_received' ||
  t === 'money_sent' ||
  t === 'refund' ||
  t === 'deposit' ||
  t === 'withdrawal' ||
  t.startsWith('payment_');
const isExpandable = (n: NotificationItem) => WALLET_NOTIFICATION_TYPES.has(n.notificationType) || isTransactionType(n.notificationType);
function transactionId(n: NotificationItem): string | null {
  const reference = n.referenceId;
  const id = reference?.startsWith('wallet_transaction:') ? reference.slice('wallet_transaction:'.length)
    : n.notificationType === 'money_request_accepted' ? reference : n.metadata.wallet_transaction_id;
  return typeof id === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(id) ? id : null;
}

function parseRow(row: any): NotificationItem {
  const d = row?.created_at ? new Date(row.created_at) : new Date();
  return {
    id: String(row?.id ?? ''),
    notificationType: String(row?.notification_type ?? ''),
    title: String(row?.title ?? ''),
    body: String(row?.body ?? ''),
    read: row?.read === true,
    referenceId: row?.reference_id != null ? String(row.reference_id) : null,
    metadata: row?.metadata && typeof row.metadata === 'object' ? row.metadata : {},
    createdAt: isNaN(d.getTime()) ? new Date() : d,
  };
}

// ============================================================
// DATE HELPERS
// ============================================================
const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const isToday = (d: Date) => sameDay(d, new Date());
const isYesterday = (d: Date) => {
  const n = new Date();
  return sameDay(d, new Date(n.getFullYear(), n.getMonth(), n.getDate() - 1));
};

function formatTime(d: Date, locale: string): string {
  const minutes = Math.floor((Date.now() - d.getTime()) / 60000);
  if (minutes < 1) return noticeText(locale,'Now');
  if (minutes < 60) return noticeText(locale,'{n}m ago',{n:String(minutes)});
  if (minutes < 1440 && isToday(d)) return noticeText(locale,'{n}h ago',{n:String(Math.floor(minutes/60))});
  if (isYesterday(d)) return noticeText(locale,'Yesterday');
  return d.toLocaleDateString(locale,{month:'short',day:'numeric'});
}

function metaString(meta: Record<string, any>, keys: string[]): string | null {
  for (const k of keys) {
    const v = meta[k];
    if (v == null) continue;
    const s = String(v).trim();
    if (s) return s;
  }
  return null;
}

function formatMoney(amount: string | null, currency: string | null): string {
  if (amount == null) return '—';
  const n = parseFloat(amount);
  const formatted = isNaN(n) ? amount : n.toFixed(2);
  return `$${formatted} ${currency || 'USD'}`;
}

function iconFor(type: string): React.ComponentProps<typeof Feather>['name'] {
  switch (type) {
    case 'money_request':
      return 'log-in';
    case 'money_received':
    case 'deposit':
      return 'arrow-down-left';
    case 'money_sent':
    case 'withdrawal':
      return 'arrow-up-right';
    case 'money_request_accepted':
    case 'money_request_accepted_by_you':
      return 'check-circle';
    case 'money_request_declined':
    case 'money_request_declined_by_you':
      return 'x-circle';
    case 'payment_success':
    case 'payment_failed':
      return 'credit-card';
    case 'points_earned':
    case 'milestone_reached':
    case 'referral_reward':
      return 'star';
    case 'refund':
      return 'rotate-ccw';
    default:
      return isOrderType(type) ? 'package' : 'bell';
  }
}

// ============================================================
// COMPONENT
// ============================================================
export default function WalletNotificationsScreen({
  onBack,
  onAcceptRequest,
  onOpenOrder,
  onOpenRequestDetails,
  refreshSignal,
  showMessage,
}: WalletNotificationsProps) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletnotificationsscreen");
  const {locale}=useWantissLanguage();
  const nt = (source: string) => noticeText(locale,source);

  const palette=usePaletteDocument();
  const {styles:s,mode,dark}=useWalletTheme(lightStyles);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [openTransactionId, setOpenTransactionId] = useState<string | null>(null);
  const [markingAll, setMarkingAll] = useState(false);
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const busyRef = useRef(false);
  const mounted = useRef(true);

  const toast = useCallback(
    (m: string) => (showMessage ? showMessage(m) : Alert.alert('', m)),
    [showMessage],
  );

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const load = useCallback(async (silent = false) => {
    if (!silent) {
      setLoading(true);
      setError(null);
    }
    try {
      const { data, error: err } = await supabase.rpc('get_my_wallet_notifications');
      if (err) throw err;
      const next = (Array.isArray(data) ? data : []).map(parseRow)
        .filter(item => WALLET_NOTIFICATION_TYPES.has(item.notificationType));
      if (!mounted.current) return;
      setItems(next);
      setLoading(false);
      setError(null);
      setExpandedId((cur) =>
        cur && next.some((n) => n.id === cur && isExpandable(n)) ? cur : null,
      );
    } catch {
      if (!mounted.current) return;
      if (silent) return;
      setLoading(false);
      setError('Unable to load notifications.');
    }
  }, []);

  useEffect(() => {
    load(false);
  }, [load]);

  useEffect(() => {
    if (refreshSignal !== undefined) load(true);
  }, [refreshSignal, load]);

  const onPullRefresh = async () => {
    setRefreshing(true);
    await load(true);
    if (mounted.current) setRefreshing(false);
  };

  const markAsRead = useCallback(async (n: NotificationItem) => {
    if (n.read || isActionable(n)) return;

    setItems((cur) => cur.map((i) => (i.id === n.id ? { ...i, read: true } : i)));

    let ok = false;
    try {
      const { data, error: err } = await supabase.rpc('mark_wallet_notification_read', {
        p_notification_id: n.id,
      });
      ok = !err && data === true;
    } catch {
      ok = false;
    }

    if (!ok && mounted.current) {
      setItems((cur) => cur.map((i) => (i.id === n.id ? { ...i, read: false } : i)));
    }
  }, []);

  const hasMarkableUnread = items.some((n) => !n.read && !isActionable(n));

  const markAll = async () => {
    if (markingAll || !hasMarkableUnread) return;
    setMarkingAll(true);
    try {
      const { error: err } = await supabase.rpc('mark_all_wallet_notifications_read');
      if (err) throw err;
      if (!mounted.current) return;
      setItems((cur) => cur.map((n) => (isActionable(n) ? n : { ...n, read: true })));
    } catch {
      // Don't claim success if the RPC failed.
    } finally {
      if (mounted.current) setMarkingAll(false);
    }
  };

  const hasDestination = (n: NotificationItem) =>
    !!n.referenceId && isOrderType(n.notificationType) && !!onOpenOrder;

  const hasFullDetails = (n: NotificationItem) => {
    if (n.notificationType === 'money_request') return !!n.referenceId && !!onOpenRequestDetails;
    if (transactionId(n)) return true;
    return !!n.referenceId && hasDestination(n);
  };

  const openDestination = (n: NotificationItem) => {
    const id = transactionId(n);
    if (id) { setOpenTransactionId(id); return; }
    if (!n.referenceId) return;
    if (n.notificationType === 'money_request') onOpenRequestDetails?.(n.referenceId);
    else if (isOrderType(n.notificationType)) onOpenOrder?.(n.referenceId);
  };

  const onTap = (n: NotificationItem) => {
    markAsRead(n);
    if (isExpandable(n)) {
      LayoutAnimation.configureNext(LayoutAnimation.create(180, 'easeOut', 'opacity'));
      setExpandedId((cur) => (cur === n.id ? null : n.id));
      return;
    }
    openDestination(n);
  };

  const accept = (n: NotificationItem) => {
    if (!n.referenceId) {
      toast(nt('This money request is missing its request ID.'));
      return;
    }
    if (busyRef.current) return;
    busyRef.current = true;
    onAcceptRequest(n.referenceId);
    setTimeout(() => {
      busyRef.current = false;
    }, 800);
  };

  const decline = async (n: NotificationItem) => {
    const requestId = n.referenceId;
    if (!requestId) {
      toast(nt('This money request is missing its request ID.'));
      return;
    }
    if (busyRef.current) return;
    busyRef.current = true;
    setProcessingId(requestId);

    try {
      const { data, error: err } = await supabase.rpc('decline_money_request', {
        p_request_id: requestId,
      });
      if (err) throw err;
      if (!mounted.current) return;
      if (data !== true) {
        toast(nt('This money request is no longer pending.'));
      } else {
        toast(nt('Money request declined.'));
      }
      await load(true);
    } catch {
      toast(nt('Unable to decline this money request.'));
    } finally {
      busyRef.current = false;
      if (mounted.current) setProcessingId(null);
    }
  };

  const groups = useMemo(
    () => ({
      today: items.filter((i) => isToday(i.createdAt)),
      yesterday: items.filter((i) => isYesterday(i.createdAt)),
      earlier: items.filter((i) => !isToday(i.createdAt) && !isYesterday(i.createdAt)),
    }),
    [items],
  );

  const renderDetails = (n: NotificationItem) => {
    const m = n.metadata;
    const from = metaString(m, ['from', 'sender_name', 'requester_name']);
    const amount = metaString(m, ['amount', 'money_amount']);
    const currency = metaString(m, ['currency', 'money_currency']);
    const points = metaString(m, ['points', 'points_amount']);
    const requested = metaString(m, ['requested_at']);
    const feature = metaString(m, ['feature_name', 'source_feature']);

    const lines: [string, string][] = [];
    if (n.notificationType === 'money_request') {
      lines.push(['From', from ?? nt('Wantiss user')]);
      lines.push(['Amount', formatMoney(amount, currency)]);
      lines.push(['Requested', requested ?? n.createdAt.toLocaleString(locale)]);
    } else {
      if (points != null) lines.push(['Points', noticeText(locale,'{n} pts',{n:String(points)})]);
      if (amount != null) lines.push(['Amount', formatMoney(amount, currency)]);
      if (feature != null) lines.push(['Feature', feature]);
      if (lines.length === 0) lines.push(['Date', n.createdAt.toLocaleString(locale)]);
    }

    return lines.map(([label, value]) => (
      <View key={label} style={s.detailLine}>
        <Text style={s.detailLabel}>{nt(label)}</Text>
        <Text style={s.detailValue} numberOfLines={1}>{value}</Text>
      </View>
    ));
  };

  const renderViewDetails = (n: NotificationItem) => (
    <Pressable accessibilityRole="button" onPress={() => openDestination(n)} style={s.viewDetails}>

      <Text style={s.viewDetailsText}>{accountCopy("copy_d4d3a809a114", "View full details")}</Text>
      <Text style={s.viewDetailsChevron}>›</Text>
    </Pressable>
  );

  const renderActions = (n: NotificationItem) => {
    const isProcessing = processingId === n.referenceId;
    const disabled = processingId !== null;
    return (
      <View>
        <View style={s.actionsRow}>
          <Pressable
            disabled={disabled}
            onPress={() => decline(n)}
            style={[s.actionBtn, { backgroundColor: dark ? WALLET_DARK.surface : C.paper }]}
          >
            {isProcessing ? (
              <ActivityIndicator size="small" color={walletForeground(C.olive, dark)} />
            ) : (
              <Text style={[s.actionText, { color: walletForeground(C.olive, dark) }]}>{accountCopy("copy_a2d285b35287", "Decline")}</Text>
            )}
          </Pressable>
          <View style={{ width: 10 }} />
          <Pressable
            disabled={disabled}
            onPress={() => accept(n)}
            style={[s.actionBtn, { backgroundColor: dark ? WALLET_DARK.action : C.olive }]}
          >
            <Text style={[s.actionText, { color: C.sage }]}>{accountCopy("copy_89713b9c9c1b", "Accept")}</Text>
          </Pressable>
        </View>
        {hasFullDetails(n) && renderViewDetails(n)}
      </View>
    );
  };

  const renderRow = (n: NotificationItem) => {
    const expandable = isExpandable(n);
    const expanded = expandedId === n.id && expandable;
    const unread = !n.read;
    const origin = featureOrigin(metaString(n.metadata, ['feature_name', 'source_feature'])) ?? 'wallet';
    const colors = featurePalette(palette, origin, mode);
    const tint = (unread ? colors.unreadNotificationDot : colors.notificationIndicator) ?? colors.primary;


    return (
      <View key={n.id} style={s.rowOuter}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={noticeDisplay(locale,n.notificationType,n.title)}
          accessibilityState={expandable ? { expanded } : undefined}
          onPress={() => onTap(n)}
          style={[
            s.row,
            { backgroundColor: expanded ? (dark ? WALLET_DARK.tint : C.sageTint) : n.read ? 'transparent' : dark ? WALLET_DARK.surface : C.sageWash },
          ]}
        >
          <View style={s.rowTop}>
            <View style={[s.iconCircle, { backgroundColor: tint ?? (unread ? C.olive : C.sageTint) }]}>
              <Feather
                name={iconFor(n.notificationType)}
                size={19}
                color={tint ? contrastInk(tint) : unread ? C.sage : C.olive}
              />
            </View>

            <View style={s.content}>
              <View style={s.titleRow}>
                <Text style={s.title} numberOfLines={2}>{noticeDisplay(locale,n.notificationType,n.title)}</Text>
                <Text style={s.time}>{formatTime(n.createdAt, locale)}</Text>
              </View>
              <View style={s.bodyRow}>
                <Text style={s.body} numberOfLines={expanded ? 3 : 2}>{noticeDisplay(locale,n.notificationType,n.body,true)}</Text>
                {expandable ? (
                  <Feather
                    name={expanded ? 'chevron-up' : 'chevron-down'}
                    size={16}
                    color={walletForeground(C.oliveFaint, dark)}
                    style={s.indicator}
                  />
                ) : hasDestination(n) ? (
                  <Feather
                    name="chevron-right"
                    size={16}
                    color={walletForeground(C.oliveFaint, dark)}
                    style={s.indicator}
                  />
                ) : null}
              </View>
            </View>
          </View>

          {expanded && (
            <View style={s.panel}>
              {renderDetails(n)}
              {isActionable(n)
                ? renderActions(n)
                : renderViewDetails(n)}
            </View>
          )}
        </Pressable>
      </View>
    );
  };

  const renderSection = (label: string, list: NotificationItem[]) =>
    list.length === 0 ? null : (
      <View key={label}>
        <Text style={s.sectionLabel}>{nt(label)}</Text>
        {list.map(renderRow)}
      </View>
    );

  const footer = (
    <View style={s.footer}>
      <Feather name="bell" size={34} color={walletForeground(C.olive, dark)} />
      <Text style={s.footerTitle}>{accountCopy("copy_ee1a1e39089c", "You're all caught up!")}</Text>
      <Text style={s.footerBody}>{accountCopy("copy_1b4f64a419fc", "No new notifications at the moment.")}</Text>
    </View>
  );

  let body: React.ReactNode;
  if (loading) {
    body = (
      <View style={s.center}>
        <ActivityIndicator size="small" color={walletForeground(C.olive, dark)} />
      </View>
    );
  } else if (error) {
    body = (
      <View style={s.center}>
        <Feather name="bell-off" size={34} color={walletForeground(C.oliveFaint, dark)} />
        <Text style={s.errorTitle}>{accountCopy("copy_c84994330e5d", "Unable to load notifications")}</Text>
        <Pressable onPress={() => load(false)} style={s.retry}>
          <Text style={s.retryText}>{accountCopy("copy_d8b8392e2c54", "Try again")}</Text>
        </Pressable>
      </View>
    );
  } else {
    body = (
      <ScrollView
        contentContainerStyle={{ paddingTop: 20, paddingBottom: 24 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onPullRefresh}
            tintColor={C.olive}
          />
        }
      >
        {items.length > 0 && (
          <>
            {renderSection('Today', groups.today)}
            {renderSection('Yesterday', groups.yesterday)}
            {renderSection('Earlier', groups.earlier)}
          </>
        )}
        {footer}
      </ScrollView>
    );
  }

  return (
    <>
    <View style={openTransactionId ? s.hidden : s.root}>
      <WalletPageHeader title={accountCopy("copy_788011833a5a", "Notifications")} onBack={onBack} right={
        <Pressable
          onPress={markAll}
          disabled={!hasMarkableUnread}
          style={[s.markAll, { opacity: hasMarkableUnread ? 1 : 0.45 }]}
        >
          {markingAll ? (
            <ActivityIndicator size="small" color={walletForeground(C.olive, dark)} />
          ) : (
            <Text style={s.markAllText}>{accountCopy("copy_d7592650e1c9", "Mark all as read")}</Text>
          )}
        </Pressable>
      } />

      {body}
    </View>
    {openTransactionId ? (
      <WalletActivityDetail entry={{ activityId: openTransactionId, activityCategory: 'money' }}
        onBack={() => setOpenTransactionId(null)} />
    ) : null}
    </>
  );
}

const lightStyles = StyleSheet.create({
  hidden: { display: 'none' },
  root: { flex: 1, backgroundColor: C.background },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 30 },

  markAll: {
    minWidth: 100,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderWidth: 1,
    borderColor: C.oliveBorder,
    borderRadius: 20,
  },
  markAllText: { fontFamily: 'Manrope', fontWeight: '500', fontSize: 12, color: C.olive },

  sectionLabel: {
    fontFamily: 'Manrope',
    fontWeight: '500',
    fontSize: 13,
    color: C.oliveFaint,
    paddingHorizontal: 22,
    paddingTop: 16,
    paddingBottom: 8,
  },

  rowOuter: { paddingHorizontal: 12, marginBottom: 6 },
  row: { borderRadius: 16, paddingHorizontal: 10, paddingVertical: 14 },
  rowTop: { flexDirection: 'row', alignItems: 'flex-start' },
  iconCircle: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 13,
  },
  content: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start' },
  title: { flex: 1, fontWeight: '500', fontSize: 14, color: C.olive, lineHeight: 15 },
  time: { fontFamily: 'Inter', fontWeight: '400', fontSize: 11, color: C.oliveFaint, marginLeft: 8, marginRight: 15 },
  bodyRow: { flexDirection: 'row', alignItems: 'center', marginTop: 3 },
  body: { flex: 1, fontFamily: 'Inter', fontWeight: '400', fontSize: 12.5, color: C.oliveSoft, lineHeight: 17.5 },
  indicator: { marginLeft: 4 },

  panel: { marginTop: 14, marginLeft: 55, paddingTop: 14 },
  detailLine: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 7 },
  detailLabel: { flexShrink: 1, fontFamily: 'Inter', fontWeight: '400', fontSize: 12, color: C.oliveSoft },
  detailValue: {
    flexShrink: 1,
    marginLeft: 12,
    marginRight: 15,
    textAlign: 'right',
    fontFamily: 'Inter',
    fontWeight: '500',
    fontSize: 12,
    color: C.olive,
  },

  actionsRow: { flexDirection: 'row', marginTop: 3 },
  actionBtn: { flex: 1, paddingVertical: 11, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  actionText: { fontFamily: 'Manrope', fontWeight: '500', fontSize: 13 },

  viewDetails: { flexDirection: 'row', justifyContent: 'center', alignItems: 'center', paddingTop: 12 },
  viewDetailsText: { fontFamily: 'Manrope', fontWeight: '500', fontSize: 12, color: C.olive },
  viewDetailsChevron: { fontFamily: 'Inter', fontWeight: '500', fontSize: 17, color: C.olive, marginLeft: 4 },

  footer: {
    marginHorizontal: 22,
    marginTop: 18,
    marginBottom: 24,
    paddingTop: 26,
    paddingBottom: 22,
    paddingHorizontal: 20,
    backgroundColor: C.sageTint,
    borderRadius: 20,
    alignItems: 'center',
  },
  footerTitle: { fontWeight: '500', fontSize: 14, color: C.olive, marginTop: 10 },
  footerBody: { fontFamily: 'Inter', fontWeight: '400', fontSize: 12, color: C.oliveSoft, marginTop: 4, textAlign: 'center' },

  errorTitle: { fontFamily: 'Manrope', fontWeight: '500', fontSize: 14, color: C.olive, marginTop: 10, textAlign: 'center' },
  retry: { marginTop: 12, backgroundColor: C.olive, borderRadius: 20, paddingHorizontal: 16, paddingVertical: 9 },
  retryText: { fontFamily: 'Manrope', fontWeight: '500', fontSize: 12, color: C.sage },
});