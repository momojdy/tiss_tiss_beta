import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import {bottomNavBackground, bottomNavFrame, bottomNavFullWidthAnchor, bottomNavPadding} from '../../shared/ui/bottomNavigation';
import { featureOrigin, type Feature } from '../../shared/featurePalette/contract';
import { supabase } from '../../lib/supabase';
import { useFeatureAppearance } from '../../shared/appearance/useAppearance';
import type { QuickMenuAction, QuickMenuInbox } from '../../shared/quickMenu/menuContract';
import { PreviewChatQuickMenu } from '../Main/home/discovery/PreviewChatQuickMenu';
import {StatusBar} from 'expo-status-bar';
import {useWalletTheme,walletForeground} from '../../shared/appearance/walletStyles';
import React, { useEffect, useRef, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { WalletFundingKind } from './WalletFundingScreen';
import WalletHeader from '../../components/wallet/WalletHeader';
import WalletBalance from '../../components/wallet/WalletBalance';
import WalletPoints from '../../components/wallet/WalletPoints';
import WalletRecentActivity from '../../components/wallet/WalletRecentActivity';
import EarnMorePointsCard from '../../components/wallet/EarnMorePointsCard';
import InviteFriendRow from '../../components/wallet/InviteFriendRow';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { WalletNavIcon } from '../../components/wallet/WalletNavIcon';

const NAV_DARK = '#14181B';
const MUTED = '#5F6B5A';
const NAV_GREEN = '#81C56C';

function WalletNavLabel({ children }: { children: string }) {
  const {styles}=useStyles();
  return <Text style={styles.walletNavLabel}>{children}</Text>;
}

function WalletNavIndicator() {
  const {styles}=useStyles();
  return <View style={styles.walletNavIndicator} />;
}

function WalletBottomNav({ onHomePress, onMePress, onQRPress, onContactsPress, onInsightsPress }: {
  onHomePress?: () => void; onMePress?: () => void; onQRPress?: () => void; onContactsPress?: () => void; onInsightsPress?: () => void;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.wallethomescreen");

  const {styles,dark}=useStyles();
  return (
    <View style={styles.navOuter}>
      <View style={styles.walletNav}>
        <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_6c4e5f2bbce4", "Wallet Home, scroll to top")} onPress={onHomePress} style={styles.walletNavItem}>
          <WalletNavIcon name="home" color={walletForeground(NAV_DARK,dark)} />
          <WalletNavLabel>{accountCopy("copy_3a78695388b3", "Home")}</WalletNavLabel>
          <WalletNavIndicator />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_b450645debe2", "Contacts")} onPress={onContactsPress} style={styles.walletNavItem}>
          <WalletNavIcon name="contacts" color={walletForeground(MUTED,dark)} />
          <Text style={styles.walletNavLabelMuted}>{accountCopy("copy_b450645debe2", "Contacts")}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_7d7e173d28c4", "Scan a Wantiss QR")} disabled={!onQRPress} onPress={onQRPress} style={styles.walletNavItem}>
          <MaterialCommunityIcons name="qrcode-scan" size={48} color={NAV_GREEN} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_2a932f90172e", "Insights")} onPress={onInsightsPress} style={styles.walletNavItem}>
          <WalletNavIcon name="insights" color={walletForeground(MUTED,dark)} />
          <Text style={styles.walletNavLabelMuted}>{accountCopy("copy_2a932f90172e", "Insights")}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_7e1b0d5641f2", "Account")} onPress={onMePress} style={styles.walletNavItem}>
          <WalletNavIcon name="account" color={walletForeground(MUTED,dark)} />
          <Text style={styles.walletNavLabelMuted}>{accountCopy("copy_7e1b0d5641f2", "Account")}</Text>
        </Pressable>
      </View>
    </View>
  );
}
type Props = {
  onBack?: () => void;
  onMePress?: () => void;
  onContactsPress?: () => void;
  onInsightsPress?: () => void;
  onExplorePoints?: () => void;
  onUsePoints?: () => void;
  onInvite?: () => void;
  onFundingPress?: (kind: WalletFundingKind) => void;
  onNotificationsPress?: () => void;
  onRecentActivityPress?: () => void;
  onActivityPress?: React.ComponentProps<typeof WalletRecentActivity>['onOpenActivity'];
  onQuickMenuAction?: (action: Exclude<QuickMenuAction, 'dark'>) => void;
  inbox?: QuickMenuInbox;
  onScanPress?: () => void;
  onSendPress?: () => void;
  onRequestPress?: () => void;
  onQRPress?: () => void;
};

export default function WalletHomeScreen({
  onBack,
  onMePress,
  onContactsPress,
  onInsightsPress,
  onExplorePoints,
  onUsePoints,
  onInvite,
  onFundingPress,
  onNotificationsPress,
  onQuickMenuAction,
  inbox,
  onScanPress,
  onSendPress,
  onRequestPress,
  onQRPress,
  onRecentActivityPress,
  onActivityPress,
}: Props) {
  const {styles,dark}=useStyles();
  const accountCopy=useManagedAccountCopy('dictionary.account.wallet.wallethomescreen');
  const { toggle } = useFeatureAppearance('wallet');
  const walletScroll=useRef<ScrollView>(null);
  const [walletClosed, setWalletClosed] = useState(false);
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [unread, setUnread] = useState<{ count: number; origin?: Feature }>({ count: 0 });
  useEffect(() => {
    let active = true;
    void (async () => {
      const { data, error } = await supabase.rpc('get_my_wallet_notification_badge');
      if (!error && active && typeof data?.count === 'number') {
        setUnread({ count: data.count, origin: data.origin ? featureOrigin(data.origin) : undefined });
      }
    })();
    return () => { active = false; };
  }, []);
  const walletInbox = inbox && {
    ...inbox,
    notifications: unread.count,
    notificationOrigins: unread.origin ? [unread.origin] : [],
  };
  return (
    <View style={styles.page}>
      <StatusBar style={dark?'light':'dark'}/>
      <WalletHeader
        unread={unread}
        onBack={onBack ?? (() => {})}
        onNotificationsPress={onNotificationsPress}
        onQuickMenuPress={onQuickMenuAction ? () => setQuickMenuOpen(true) : undefined}
        onWalletQrPress={walletClosed ? undefined : onQRPress}
      />
      <ScrollView
        ref={walletScroll}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}
      >
        <WalletBalance onClosedChange={setWalletClosed} />
        <WalletPoints onUsePoints={onUsePoints} />
        <View style={styles.actionsRow}>
          {[
            { label: accountCopy('wallet_home_cash_in', 'Cash In'), icon: 'arrow-collapse-up' as const, onPress: () => onFundingPress?.('topup') },
            { label: accountCopy('wallet_home_send', 'Send'), icon: 'send-money' as const, onPress: walletClosed ? undefined : onSendPress },
            { label: accountCopy('wallet_home_request', 'Request'), icon: 'request-money' as const, onPress: walletClosed ? undefined : onRequestPress },
            { label: accountCopy('wallet_home_withdraw', 'Withdraw'), icon: 'arrow-collapse-down' as const, onPress: () => onFundingPress?.('withdraw') },
            { label: accountCopy('wallet_home_utility', 'Utility'), icon: 'water-outline' as const, onPress: () => onFundingPress?.('utility') },
          ].map(action => (
            <Pressable key={action.icon} accessibilityRole="button" accessibilityLabel={action.label}
              disabled={!action.onPress} onPress={action.onPress} style={styles.actionItem}>
              <View style={styles.actionIcon}>
                <WalletNavIcon name={action.icon} size={21} color={walletForeground('#1A2517',dark)} />
              </View>
              <Text style={styles.actionLabel}>{action.label}</Text>
            </Pressable>
          ))}
        </View>
        <WalletRecentActivity onOpenActivity={onActivityPress} onSeeAll={onRecentActivityPress} />
        <View style={styles.earnMorePointsSpacing}>
          <EarnMorePointsCard onExplore={onExplorePoints} />
        </View>
        <View style={styles.inviteFriendSpacing}>
          <InviteFriendRow onPress={onInvite} />
        </View>
      </ScrollView>
      <WalletBottomNav onHomePress={()=>walletScroll.current?.scrollTo({y:0,animated:true})} onMePress={onMePress} onContactsPress={onContactsPress} onInsightsPress={onInsightsPress} onQRPress={walletClosed ? undefined : onScanPress} />
      <Modal visible={quickMenuOpen} transparent statusBarTranslucent onRequestClose={() => setQuickMenuOpen(false)}>
        <PreviewChatQuickMenu page="menu" feature="wallet" dark={dark} inbox={walletInbox} reducedMotion={false}
          onAppearanceToggle={toggle}
          testID="wallet-quick-menu-sheet" onClose={() => setQuickMenuOpen(false)} onAction={action => {
            setQuickMenuOpen(false);
            if (action !== 'dark') onQuickMenuAction?.(action);
          }} />
      </Modal>
    </View>
  );
}

const useStyles=()=>useWalletTheme(styles);
const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: '#F5F8F3',
  },
  navOuter: {
    ...bottomNavFullWidthAnchor,
    ...bottomNavPadding,
  },
  walletNav: {
    ...bottomNavFrame,
    backgroundColor: bottomNavBackground(),
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.55)',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-evenly',
    elevation: 5,
    shadowColor: '#000',
    shadowOpacity: 0.13,
    shadowRadius: 5,
    shadowOffset: { width: 0, height: 2 },
  },
  walletNavItem: {
    flex: 1,
    minWidth: 0,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
  },
  walletNavIndicator: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: NAV_GREEN,
    marginTop: 3,
  },
  walletNavLabel: {
    paddingTop: 4,
    fontSize: 10.5,
    lineHeight: 13,
    fontWeight: '500',
    color: NAV_DARK,
    textAlign: 'center',
  },
  walletNavLabelMuted: {
    paddingTop: 4,
    fontSize: 10.5,
    lineHeight: 13,
    fontWeight: '400',
    color: '#5F6B5A',
    textAlign: 'center',
  },
  actionsRow: {
    paddingTop: 20,
    flexDirection: 'row',
    justifyContent: 'space-evenly',
    paddingHorizontal: 8,
  },
  actionItem: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-start',
  },
  actionIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: '#DCE8D2',
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionLabel: {
    marginTop: 6,
    color: '#1A2517',
    fontSize: 13,
    lineHeight: 13,
    fontWeight: '500',
    includeFontPadding: false,
    width: 72,
    textAlign: 'center',
  },
  content: {
    paddingBottom: 105,
  },
  earnMorePointsSpacing: {
    paddingTop: 8,
  },
  inviteFriendSpacing: {
    paddingTop: 15,
  },
});
