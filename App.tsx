import PracticeArena from './src/features/frenzies/arena/PracticeArena';
import Gol from './src/features/frenzies/gol/Gol';
import { forgetLogin, rememberLogin, rememberedMode, sessionId } from './src/auth/rememberedSession';
import { ManagedAccountCopyProvider } from './src/lib/useManagedAccountCopy';
import { getFrenziesCopy } from './src/features/frenzies/copy';
import { useFrenziesCopy } from './src/features/frenzies/useFrenziesCopy';
import { useFrenziesTheme } from './src/features/frenzies/flow/useTheme';
import {wantissLanguageStore,useWantissLanguageBootstrap} from './src/lib/wantissLanguage';
import { signInWithGoogle } from './src/auth/googleSignIn';
import * as WebBrowser from 'expo-web-browser';
import { createAuthLinkConsumer } from './src/auth/authLinks';
import { INTERNAL_GOODIES_PREVIEW_MODE, createPreviewModeTransport, synchronizePreviewMode, INTERNAL_GOODIES_PREVIEW_CHALLENGE, provePreviewSession } from './src/auth/goodiesPreviewMode';
import {useUnreadSummary} from './src/shared/inbox/useUnreadSummary';
import type {QuickMenuAction} from './src/shared/quickMenu/menuContract';
import {toggleMainAppearance,useMainAppearance} from './src/shared/appearance/useAppearance';
import { MAIN_DARK } from './src/shared/appearance/mainStyles';
import { useLoginShoppingMarket } from './src/screens/Main/home/useLoginShoppingMarket';
import {featureFootprintId,isFootprintFeature,shouldReturnToFootprints,type FootprintFeature,type FootprintReturn} from './src/lib/footprintChannelModel';
import {parseGeneralShareLink,isGeneralId,type GeneralLink} from './src/lib/generalShare';
import {konsolissDemoEnabled} from './src/screens/Konsoliss/konsolissPreviewScenarios';
import {isWarehousePreviewPieceId} from './src/screens/Konsoliss/warehousePreview';
import {setMediaHistoryScope} from './src/lib/searchFootprint';
import {rememberChannelFootprint} from './src/lib/searchFootprint';
import type {MeDockProps} from './src/screens/Main/mainHomeScreen';
import {PreviewShopMessagingContext} from './src/screens/Main/home/discovery/PreviewShopMessagingContext';
import {createScopedPreviewShopMessaging,effectivePreviewShopMessaging,reduceScopedPreviewShopMessaging,type PreviewShopMessagingAction,type PreviewShopMessagingBridge} from './src/screens/Main/home/discovery/previewShopNotificationPreferences';
import React, { useEffect, useLayoutEffect, useRef, useState, useCallback, useMemo } from 'react';
import { useFonts } from 'expo-font';
import * as Sentry from '@sentry/react-native';
import { NavigationBar } from 'expo-navigation-bar';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { ActivityIndicator, Alert, AppState, BackHandler, Platform, Pressable, Text, View } from 'react-native';
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Linking from 'expo-linking';
import AuthScreen from './src/screens/Main/mainAuthScreen';
import BusinessRegistrationScreen from './src/screens/Main/BusinessRegistrationScreen';
import StayzGuestScreen from './src/features/stayz/StayzGuestScreen';
import ForgotPasswordScreen from './src/screens/Main/mainForgotPasswordScreen';
import ResetPasswordScreen from './src/screens/Main/mainResetPasswordScreen';
import WalletRewardsScreen from './src/screens/Wallet/WalletRewardsScreen';
import WalletFundingScreen, { type WalletFundingKind } from './src/screens/Wallet/WalletFundingScreen';
import WalletContactsScreen from './src/screens/Wallet/WalletContactsScreen';
import WalletInsightsScreen from './src/screens/Wallet/WalletInsightsScreen';
import WalletMoneyRequestScreen from './src/screens/Wallet/WalletMoneyRequestScreen';
import WalletHomeScreen from './src/screens/Wallet/WalletHomeScreen';
import SettingsScreen from './src/screens/Main/mainSettingsScreen';
import SettingsDetailScreen, { type SettingsDetailKey } from './src/screens/Main/mainSettingsDetailScreen';
import AddressesScreen from './src/screens/Main/mainAddressesScreen';
import PersonalInformationScreen from './src/screens/Main/mainPersonalInformationScreen';
import AccountSecurityScreen from './src/screens/Main/mainAccountSecurityScreen';
import WalletNotificationsScreen from './src/screens/Wallet/WalletNotificationsScreen';
import MessageHubScreen from './src/screens/Main/mainMessageHubScreen';
import NotificationsScreen from './src/screens/Main/mainNotificationsScreen';
import SavedScreen from './src/screens/Main/mainSavedScreen';
import MessagesScreen from './src/screens/Main/mainMessagesScreen';
import WalletSettingsScreen from './src/screens/Wallet/WalletSettingsScreen';
import WalletPaymentMethodsScreen from './src/screens/Wallet/WalletPaymentMethodsScreen';
import WalletBankCardsScreen from './src/screens/Wallet/WalletBankCardsScreen';
import WalletAddNewCardScreen from './src/screens/Wallet/WalletAddNewCardScreen';
import WalletPersonalInfoScreen from './src/screens/Wallet/WalletPersonalInfoScreen';
import WalletActivityScreen, { WalletActivityDetail, type WalletActivityLink } from './src/screens/Wallet/WalletActivityScreen';
import UniversalActivityScreen from './src/screens/Main/UniversalActivityScreen';
import QRIdentityScreen from './src/screens/Main/mainQRIdentityScreen';
import PublicBuyerProfileScreen from './src/screens/Main/mainPublicBuyerProfileScreen';
import FlyzMomentsScreen from './src/screens/Flyz/FlyzMomentsScreen';
import ProfilePrivacyScreen from './src/screens/Main/mainProfilePrivacyScreen';
import WalletSendScreen from './src/screens/Wallet/WalletSendScreen';
import WalletQRRecipientScreen from './src/screens/Wallet/WalletQRRecipientScreen';
import WalletHelpPayScreen from './src/screens/Wallet/WalletHelpPayScreen';
import {helpPayIdFromLink} from './src/features/Goodies/helpPayApi';
import {groupInviteCodeFromLink} from './src/features/Goodies/groupInviteLinks';
import VendorShopScreen from './src/screens/Main/mainVendorShopScreen';
import FrenziesHomeScreen from './src/screens/Frenzies/FrenziesHomeScreen';
import KonsolissHomeScreen from './src/features/konsoliss/KonsolissStandaloneEntry';
import ArtsLitsHomeScreen from './src/screens/ArtsLits/ArtsLitsHomeScreen';
import GoodiesHomeScreen from './src/screens/Goodies/goodiesHomeScreen';
import type {GoodiesDiscoveryIntent} from './src/lib/homeGoodiesDiscovery';
import WoulibFlow from './src/features/woulib/WoulibFlow';
import FlyzHomeScreen from './src/screens/Flyz/FlyzHomeScreen';
import FlyzMyTripsScreen from './src/screens/Flyz/FlyzMyTripsScreen';
import FlyzDealsScreen from './src/screens/Flyz/FlyzDealsScreen';
import FlyzDestinationScreen from './src/screens/Flyz/FlyzDestinationScreen';
import FlyzResultsScreen from './src/screens/Flyz/FlyzResultsScreen';
import FlyzDetailsScreen from './src/screens/Flyz/FlyzDetailsScreen';
import FlyzPassengerDetailsScreen from './src/screens/Flyz/FlyzPassengerDetailsScreen';
import FlyzPaymentScreen from './src/screens/Flyz/FlyzPaymentScreen';
import FrenziesDemoScreen from './src/screens/Frenzies/FrenziesDemoScreen';
import FrenziesRpsLobbyScreen from './src/screens/Frenzies/FrenziesRpsLobbyScreen';
import Ricochet from './src/features/frenzies/ricochet/Ricochet';
import Korido from './src/features/frenzies/korido/Korido';
import RpsPractice from './src/features/frenzies/rps/RpsPractice';
import FrenziesOnlinePlayersScreen from './src/screens/Frenzies/FrenziesOnlinePlayersScreen';
import FrenziesChallengeInboxScreen, { DEMO_CHALLENGES } from './src/screens/Frenzies/FrenziesChallengeInboxScreen';
import FrenziesChallengeStatusScreen from './src/screens/Frenzies/FrenziesChallengeStatusScreen';
import FrenziesRankingScreen from './src/screens/Frenzies/FrenziesRankingScreen';
import FrenziesStreakShieldScreen from './src/screens/Frenzies/FrenziesStreakShieldScreen';
import FrenziesGetStreakShieldScreen from './src/screens/Frenzies/FrenziesGetStreakShieldScreen';
import FrenziesStreakShieldCheckoutScreen from './src/screens/Frenzies/FrenziesStreakShieldCheckoutScreen';
import { supabase } from './src/lib/supabase';
import {useGoodiesPush} from './src/services/useGoodiesPush';
import {unregisterGoodiesPushDevice} from './src/services/goodiesPush';
import BusinessSpaceScreen from './src/features/BusinessSpace/BusinessSpaceStandaloneEntry';
import GoodiesCourierScreen from './src/features/Goodies/GoodiesCourierScreen';
import { GlowzEntry } from './src/features/Glowz/GlowzStandaloneEntry';
import PrezoStandaloneEntry from './src/features/prezo/PrezoStandaloneEntry';
import GatherzStandaloneEntry from './src/features/gatherz/GatherzStandaloneEntry';

WebBrowser.maybeCompleteAuthSession();

const consumeAuthLink = createAuthLinkConsumer(supabase.auth);

type Screen = 'auth' | 'forgot' | 'reset';
type AppMode = 'buyer' | 'vendor' | 'courier';

type RequestedMode = 'buyer' | 'business';

type BuyerScreen = 'businessRegistration' | 'universalActivity' | 'home' | 'walletRecentActivity' | 'walletActivityDetail' | 'walletMoneyRequest' | 'walletContacts' | 'walletSend' | 'walletRequest' | 'walletInsights' | 'walletFunding' | 'walletRewards' | 'walletInvitations' | 'messageHub' | 'notifications' | 'saved' | 'messages' | 'me' | 'settings' | 'accountSecurity' | 'settingsDetail' | 'addresses' | 'personalInformation' | 'frenzies' | 'practiceArena' | 'gol' | 'ricochet' | 'frenziesRpsLobby' | 'frenziesDemo' | 'frenziesRpsGame' | 'frenziesOnlinePlayers' | 'frenziesChallenges' | 'frenziesChallengeStatus' | 'frenziesChallengeReady' | 'frenziesRankings' | 'frenziesStreakShield' | 'frenziesGetStreakShield' | 'frenziesShieldCheckout' | 'wallet' | 'walletNotifications' | 'walletSettings' | 'walletPersonalInfo' | 'walletPaymentMethods' | 'walletBankCards' | 'walletAddNewCard' | 'walletHistory' | 'qrIdentity' | 'vendorShop' | 'publicBuyerProfile' | 'profilePrivacy' | 'flyzMoments' | 'walletQrRecipient' | 'walletHelpPay' | 'flyz' | 'flyzMyTrips' | 'flyzDeals' | 'flyzDestination' | 'flyzResults' | 'flyzDetails' | 'flyzPassengerDetails' | 'flyzPayment' | 'konsoliss' | 'goodies' | 'glowz' | 'prezo' | 'gatherz' | 'gatherzSaved' | 'woulib' | 'stayz' | 'stayzSaved' | 'habita' | 'habitaHelp' | 'habitaFeedback' | 'services' | 'servicesHelp' | 'servicesFeedback' | 'rideza' | 'ridezaHelp' | 'ridezaFeedback' | 'bidz' | 'bidzHelp' | 'bidzFeedback' | 'artsLits' | 'artsLitsHelp' | 'artsLitsFeedback';

const AUTH_REQUEST_TIMEOUT_MS = 15000;

function withAuthRequestTimeout<T>(request: PromiseLike<T>, label: string): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timeout = setTimeout(() => reject(new Error(`${label} timed out. Please check your connection and try again.`)), AUTH_REQUEST_TIMEOUT_MS);
    Promise.resolve(request).then(
      value => { clearTimeout(timeout); resolve(value); },
      error => { clearTimeout(timeout); reject(error); },
    );
  });
}

type AppErrorProps = { title: string; error: unknown };

function AppError({ title, error }: AppErrorProps) {
  const message = error instanceof Error ? error.message : String(error);
  return (
    <View style={{ flex: 1, backgroundColor: '#F3F1F2', alignItems: 'center', justifyContent: 'center', padding: 24 }}>
      <Text style={{ fontSize: 22, fontWeight: '700', color: '#16181B', marginBottom: 12, textAlign: 'center' }}>{title}</Text>
      <Text style={{ fontSize: 14, color: '#77747A', textAlign: 'center' }}>{message}</Text>
    </View>
  );
}

function FrenziesChallengeLayer({ children, showChallenge, onPress, onDismiss }: { children: React.ReactNode; showChallenge: boolean; onPress: () => void; onDismiss: () => void }) {
  return <View style={{ flex: 1 }}>{children}{GLOBAL_DEMO_CHALLENGE_PREVIEW && showChallenge && <ChallengePlaceholder count={DEMO_CHALLENGES.length} onPress={onPress} onDismiss={onDismiss} />}</View>;
}

function ChallengePlaceholder({ count, onPress, onDismiss }: { count: number; onPress: () => void; onDismiss: () => void }) {
  const { tr } = useFrenziesCopy();
  const { colors, dark } = useFrenziesTheme();
  const { PanResponder, Animated } = require('react-native');
  const pan = React.useRef(new Animated.ValueXY()).current;
  const responder = React.useMemo(() => PanResponder.create({
    onMoveShouldSetPanResponder: (_: any, g: any) => Math.abs(g.dy) > 8 || Math.abs(g.dx) > 8,
    onPanResponderMove: Animated.event([null, { dx: pan.x, dy: pan.y }], { useNativeDriver: false }),
    onPanResponderRelease: (_: any, g: any) => {
      if (g.dy < -70 || g.dx > 100) { Animated.timing(pan, { toValue: { x: g.dx || 240, y: -180 }, duration: 180, useNativeDriver: false }).start(onDismiss); }
      else Animated.spring(pan, { toValue: { x: 0, y: 0 }, useNativeDriver: false }).start();
    },
  }), [pan, onDismiss]);
  return <Animated.View testID="frenzies-demo-challenge-banner" {...responder.panHandlers} style={{ position: 'absolute', top: 54, left: 14, right: 14, zIndex: 1000, transform: [{ translateX: pan.x }, { translateY: pan.y }], backgroundColor: dark ? colors.flow.surface : 'rgba(255,255,255,0.92)', borderWidth: 0, borderColor: 'transparent', borderRadius: 10, padding: 15, height: 94, shadowColor: '#000', shadowOpacity: 0.10, shadowRadius: 12, shadowOffset: { width: 0, height: 5 }, elevation: 8 }}><Pressable onPress={onPress}><Text style={{ fontSize: 14, fontWeight: '700', color: dark ? colors.textPrimary : '#1A2517' }}>{count === 1 ? tr('New challenge') : tr('{count} challenges waiting', { count })}</Text><Text style={{ marginTop: 4, fontSize: 12, color: dark ? colors.textSecondary : '#6F747A' }}>{count === 1 ? tr('Maya challenged you to Rock Paper Scissors.') : tr('Tap to view all pending challenges.')}</Text><View style={{ height: 1.5, backgroundColor: '#EE6B2E', borderRadius: 1, marginTop: 16, marginHorizontal: 20 }} /></Pressable></Animated.View>;
}

function AppContent({ registerChallengePress, registerChallengeDismiss, registerAuthenticated, registerVendorMode, registerBuyerScreen }: { registerChallengePress: (fn: () => void) => void; registerChallengeDismiss: (fn: () => void) => void; registerAuthenticated: (value: boolean) => void; registerVendorMode: (value: boolean) => void; registerBuyerScreen: (value: BuyerScreen) => void }) {
  useWantissLanguageBootstrap();
  const [fontsLoaded, fontError] = useFonts({ Manrope_800ExtraBold: require('@expo-google-fonts/manrope/800ExtraBold/Manrope_800ExtraBold.ttf'), Inter_400Regular: require('@expo-google-fonts/inter/400Regular/Inter_400Regular.ttf'), Inter_500Medium: require('@expo-google-fonts/inter/500Medium/Inter_500Medium.ttf'), Inter_600SemiBold: require('@expo-google-fonts/inter/600SemiBold/Inter_600SemiBold.ttf'), Inter_700Bold: require('@expo-google-fonts/inter/700Bold/Inter_700Bold.ttf') });
  const [screen, setScreen] = useState<Screen>('auth');
  const [authenticated, setAuthenticated] = useState(false);
  const authEpoch = useRef(0);
  const [shoppingOwner, setShoppingOwner] = useState<{ userId: string; key: string } | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [appMode, setAppModeState] = useState<AppMode>('buyer');
  // Opt-in internal build only. Every existing mode path shares this gate.
  // Ordinary builds retain the original synchronous state update.
  const previewModeSequence = useRef(0);
  const [previewModeVersion, setPreviewModeVersion] = useState(0);
  const [previewModeAck, setPreviewModeAck] = useState<{ version: number; error: boolean } | null>(null);
  const previewModeQueue = useRef<Promise<void>>(Promise.resolve());
  const invalidatePreviewMode = () => {
    if (INTERNAL_GOODIES_PREVIEW_MODE) setPreviewModeVersion(++previewModeSequence.current);
  };
  const setAppMode = (mode: AppMode) => {
    invalidatePreviewMode();
    setAppModeState(mode);
  };
  const shopping = useLoginShoppingMarket(authenticated ? shoppingOwner?.key ?? null : null, authenticated && appMode === 'buyer', authenticated ? shoppingOwner?.userId : undefined);
  // The preview chat controller and Me settings share one isolated in-memory session.
  // No preview preference is written to the signed-in user's live notification settings.
  const mediaMarket=shopping.market?.status==='ready'?shopping.market.marketId:undefined;
  useLayoutEffect(()=>{setMediaHistoryScope(authenticated&&appMode==='buyer'&&shoppingOwner?.userId&&mediaMarket?{owner:shoppingOwner.userId,market:mediaMarket}:undefined);return()=>setMediaHistoryScope(undefined);},[authenticated,appMode,shoppingOwner?.userId,mediaMarket]);
  const shopMessagingScope=authenticated&&appMode==='buyer'&&shoppingOwner&&shopping.market?.status==='ready'
    ?JSON.stringify([shoppingOwner.key,shopping.market.marketId]):null;
  const [previewShopMessaging,setPreviewShopMessaging]=useState(()=>createScopedPreviewShopMessaging(shopMessagingScope));
  useLayoutEffect(()=>{
    setPreviewShopMessaging(previous=>previous.scope===shopMessagingScope?previous:createScopedPreviewShopMessaging(shopMessagingScope));
  },[shopMessagingScope]);
  const dispatchShopMessaging=useCallback((action:PreviewShopMessagingAction)=>{
    setPreviewShopMessaging(previous=>reduceScopedPreviewShopMessaging(previous,shopMessagingScope,action));
  },[shopMessagingScope]);
  const shopMessaging=useMemo<PreviewShopMessagingBridge>(()=>({
    session:effectivePreviewShopMessaging(previewShopMessaging,shopMessagingScope),dispatch:dispatchShopMessaging
  }),[previewShopMessaging,shopMessagingScope,dispatchShopMessaging]);
  const [goodiesPushNotice,setGoodiesPushNotice]=useState<Record<string,any>|null>(null);
  const [goodiesVendorActive,setGoodiesVendorActive]=useState(false);
  const signOutAccount=async()=>{
    // A successful server sign-out also revokes the bound Auth session.
    await unregisterGoodiesPushDevice().catch(()=>undefined);
    return supabase.auth.signOut();
  };
  const [authInitialMode, setAuthInitialMode] = useState<RequestedMode>('buyer');
  const routeAuthenticatedUser = async (requestedMode: RequestedMode = 'buyer', restoringUser?: string) => {
    const epoch = authEpoch.current;
    const { data: userResult, error: userError } = await withAuthRequestTimeout(supabase.auth.getUser(), 'Checking your session');
    if (userError) throw userError;
    const user = userResult.user;
    if (!user || (restoringUser && user.id !== restoringUser)) throw new Error('Your session has expired. Please sign in again.');
    if (epoch !== authEpoch.current) throw new Error('Your session changed. Please sign in again.');

    const {data: courierAccess, error: courierAccessError} = await withAuthRequestTimeout(supabase.from('goodies_courier_roster').select('courier_id').eq('courier_id',user.id).eq('is_approved',true).maybeSingle(),'Checking Goodies courier access');
    if (courierAccessError) throw courierAccessError;
    if (epoch !== authEpoch.current) throw new Error('Your session changed. Please sign in again.');
    if (courierAccess?.courier_id) {
      setShoppingOwner(null);
      setBuyerScreen('home');
      setAppMode('courier');
      setAuthenticated(true);
      setScreen('auth');
      return;
    }
    const { data: modes, error: modesError } = await withAuthRequestTimeout(supabase.rpc('get_my_account_modes'), 'Checking your account access');
    if (modesError) throw modesError;
    if (epoch !== authEpoch.current) throw new Error('Your session changed. Please sign in again.');
    const hasRequestedMode = requestedMode === 'buyer' ? modes?.buyer === true : modes?.business === true;
    if (!hasRequestedMode) {
      if (!restoringUser) await signOutAccount();
      throw new Error(requestedMode === 'buyer'
        ? 'This Wantiss account is not registered in Buyer mode yet. Choose Register with Buyer selected.'
        : 'This Wantiss account is not registered in B&P 2P mode yet. Choose Register with B&P 2P selected.');
    }

    setShoppingOwner({ userId: user.id, key: user.id + ':' + epoch });
    setBuyerScreen('home');
    if (requestedMode === 'buyer') {
      setAppMode('buyer');
    } else {
      // A registered Business mode opens Business Space. Its access gate selects
      // the existing workspace or the first-workspace application.
      setAppMode('vendor');
    }
    setAuthenticated(true);
    setScreen('auth');
  };

  const completeLogin = async (mode: RequestedMode) => {
    const epoch = authEpoch.current;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session || epoch !== authEpoch.current) throw new Error('Please sign in again.');
    await routeAuthenticatedUser(mode);
    const id = sessionId(session);
    if (Platform.OS !== 'web' && id && epoch === authEpoch.current) {
      await rememberLogin(AsyncStorage, id, mode).catch(() => undefined);
    }
  };

  const walletOpenedFromBusiness = useRef(false);
  const switchToBuyer = async (destination: 'home' | 'wallet') => {
    try {
      const epoch = authEpoch.current;
      const { data: modes, error } = await supabase.rpc('get_my_account_modes');
      if (error) throw error;
      if (epoch !== authEpoch.current) return;
      if (modes?.buyer !== true) throw new Error('Register Buyer mode for this account before switching to Buyer.');
      walletOpenedFromBusiness.current = destination === 'wallet' && appMode === 'vendor';
      setAppMode('buyer');
      setBuyerScreen(destination);
    } catch (error) {
      const title = 'Buyer mode unavailable';
      const message = error instanceof Error ? error.message : 'Please try again.';
      if (Platform.OS === 'web') {
        globalThis.alert(`${title}\n\n${message}`);
      } else {
        Alert.alert(title, message);
      }
    }
  };

  const [businessRegistrationReturnScreen,setBusinessRegistrationReturnScreen]=useState<BuyerScreen>('gatherz');
  const handleOpenBusinessSpace = async (origin:BuyerScreen='gatherz') => {
    try {
      const { data: modes, error } = await supabase.rpc('get_my_account_modes');
      if (error) throw error;
      if (modes?.business === true) {
        setAppMode('vendor');
        setBuyerScreen('home');
        return;
      }
      Alert.alert(
        'Register for Business Space',
        'Your account does not have B&P 2P mode yet. Register separately with B&P 2P selected. Your Buyer account will remain separate.',
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Continue to registration',
            onPress: () => { setBusinessRegistrationReturnScreen(origin==='qrIdentity'?origin:origin==='messages'?'messages':origin==='rideza'?'rideza':origin==='services'?'services':origin==='bidz'?'bidz':origin==='habita'?'habita':origin==='artsLits'?'artsLits':'gatherz'); setBuyerScreen('businessRegistration'); },
          },
        ],
      );
    } catch (error) {
      Alert.alert('Business Space unavailable', error instanceof Error ? error.message : 'Please try again.');
    }
  };

  useEffect(() => {
    let mounted = true;
    let activeId: string | null = null;
    const restore = async () => {
      if (Platform.OS === 'web' || INTERNAL_GOODIES_PREVIEW_MODE) return;
      const epoch = authEpoch.current;
      const [url, result] = await Promise.all([Linking.getInitialURL(), supabase.auth.getSession()]);
      const session = result.data.session;
      if (result.error || !session || (url && /reset-password|auth-callback/i.test(url))) return;
      const mode = await rememberedMode(AsyncStorage, session);
      if (mode && mounted && epoch === authEpoch.current) {
        await routeAuthenticatedUser(mode, session.user.id);
      }
    };
    void restore().catch(() => {
      // Offline or expired sessions cannot grant access. Leave refresh retries to Supabase.
    }).finally(() => {
      if (mounted) setAuthReady(true);
    });
    const { data: listener } = supabase.auth.onAuthStateChange((_event, session) => {
      if (!mounted) return;
      const nextId = sessionId(session);
      if (activeId && session && activeId !== nextId) {
        authEpoch.current += 1;
        setAuthenticated(false);
        setShoppingOwner(null);
      }
      activeId = nextId;
      if (_event === 'SIGNED_OUT' || _event === 'PASSWORD_RECOVERY') {
        void forgetLogin(AsyncStorage).catch(() => undefined);
      }
      setShoppingOwner(previous => previous?.userId === session?.user.id ? previous : null);
      if (_event === 'SIGNED_IN' || _event === 'SIGNED_OUT') invalidatePreviewMode();
      if (!session) {
        walletOpenedFromBusiness.current = false;
        authEpoch.current += 1;
        setAuthenticated(false);
        setAppMode('buyer');
      }
    });
    return () => {
      mounted = false;
      authEpoch.current += 1;
      listener.subscription.unsubscribe();
    };
  }, []);
  useEffect(() => {
    if (!authenticated) return;
    let active = true;
    const heartbeat = async () => {
      if (!active || AppState.currentState !== 'active') return;
      const {error} = await supabase.rpc('wantiss_message_heartbeat');
      if (error) console.warn('Wantiss presence heartbeat failed:',error.message);
    };
    void heartbeat();
    const interval = setInterval(() => {void heartbeat();},60000);
    const subscription = AppState.addEventListener('change',state => {if(state==='active') void heartbeat();});
    return () => {active=false;clearInterval(interval);subscription.remove();};
  }, [authenticated]);
  useEffect(() => { registerAuthenticated(authenticated); }, [authenticated, registerAuthenticated]);
  useEffect(() => { registerVendorMode(appMode !== 'buyer'); }, [appMode, registerVendorMode]);
  const [walletFunding, setWalletFunding] = useState<WalletFundingKind>('topup');
  const [walletRecentReturn, setWalletRecentReturn] = useState<'wallet' | 'walletInsights' | 'walletRewards'>('wallet');
  const [frenziesReturn, setFrenziesReturn] = useState<'home' | 'wallet'>('home');
  const [publicProfileReturn, setPublicProfileReturn] = useState<'home' | 'walletContacts'>('home');
  const [walletMoneyRequest, setWalletMoneyRequest] = useState<string | null>(null);
  const [walletActivity, setWalletActivity] = useState<WalletActivityLink | null>(null);
  const [buyerScreen, setBuyerScreen] = useState<BuyerScreen>('home');
  const footprintsScope=shopping.market?.status==='ready'&&shopping.market.marketId?shopMessagingScope:null;
  const [footprintsReturn,setFootprintsReturn]=useState<FootprintReturn|null>(null);
  const lastFootprintScreen=useRef<BuyerScreen>('home');
  useLayoutEffect(()=>{
    setFootprintsReturn(previous=>previous&&previous.scope!==footprintsScope?null:previous);
  },[footprintsScope]);
  useLayoutEffect(()=>{
    setFootprintsReturn(previous=>{
      if(!previous)return null;
      if(buyerScreen==='home'||(buyerScreen==='me'&&previous.stage!=='resume')||(isFootprintFeature(buyerScreen)&&buyerScreen!==previous.feature))return null;
      return previous;
    });
    if(lastFootprintScreen.current!==buyerScreen){
      lastFootprintScreen.current=buyerScreen;
      if(footprintsScope&&shoppingOwner&&shopping.market?.status==='ready'&&shopping.market.marketId&&isFootprintFeature(buyerScreen)){
        void rememberChannelFootprint(shoppingOwner.userId,shopping.market.marketId,featureFootprintId(buyerScreen));
      }
    }
  },[buyerScreen,footprintsScope,shoppingOwner,shopping.market]);
  const beginFootprintsFeature=(feature:FootprintFeature,itemId?:string)=>{
    if(!footprintsScope)return;
    setFootprintsReturn({scope:footprintsScope,feature,stage:'feature',itemId});
    if(!itemId)return;
    if(feature==='gatherz'||feature==='artsLits')setBuyerScreen(feature);
    else if(feature==='stayz'){setStayzPropertyId(itemId);setBuyerScreen('stayz');}
    else if(feature==='goodies'){setGoodiesDiscoveryIntent(undefined);setGoodiesInitialRoute('product:'+itemId);setBuyerScreen('goodies');}
  };
  const returnFromFootprintsFeature=(feature:FootprintFeature,fallback:BuyerScreen='home')=>{
    if(shouldReturnToFootprints(footprintsReturn,footprintsScope,feature)&&footprintsReturn){
      setFootprintsReturn({...footprintsReturn,stage:'resume'});setBuyerScreen('me');
    }else setBuyerScreen(fallback);
  };
  // Each feature entry starts a fresh lifecycle notice for the currently assigned stage.
  const [konsolissVisitId, setKonsolissVisitId] = useState(0);
  const [konsolissNotice,setKonsolissNotice]=useState<{id?:string;noticeId?:string;origin:'messageHub'|'notifications'}>();
  useEffect(()=>{if(buyerScreen!=='konsoliss')setKonsolissNotice(undefined)},[buyerScreen]);
  const [notificationConversationId, setNotificationConversationId] = useState<string | undefined>(undefined);
  const [notificationFriendId, setNotificationFriendId] = useState<string | undefined>(undefined);
  const [savedReturnScreen,setSavedReturnScreen]=useState<BuyerScreen>('goodies');
  const [goodiesInitialRoute, setGoodiesInitialRoute] = useState<string | undefined>(undefined);
  const [stayzPropertyId, setStayzPropertyId] = useState<string>();
  const [goodiesDiscoveryIntent,setGoodiesDiscoveryIntent]=useState<GoodiesDiscoveryIntent|undefined>();
  const [inboxReturnScreen, setInboxReturnScreen] = useState<BuyerScreen>('messageHub');
  const [quickMenuReturnScreen, setQuickMenuReturnScreen] = useState<BuyerScreen>('me');
  const [goodiesReturnScreen,setGoodiesReturnScreen]=useState<BuyerScreen>('home');
  const [messageHubInitialTab,setMessageHubInitialTab]=useState<'messages'|'notifications'>('messages');
  useEffect(() => {
    if (buyerScreen !== 'goodies' && goodiesReturnScreen !== 'home') setGoodiesReturnScreen('home');
  }, [buyerScreen,goodiesReturnScreen]);
  const [chatHelp,setChatHelp]=useState<'help'|'feedback'|null>(null);
  const [settingsFeedback,setSettingsFeedback]=useState(false);
  const [directorySupportSubject,setDirectorySupportSubject]=useState<string>();
  const [settingsDetailReturn,setSettingsDetailReturn]=useState<'settings'|'qrIdentity'|'wallet'|'walletSettings'|'home'|'frenzies'>('settings');
  const [chatPayReturn,setChatPayReturn]=useState(false);
  const inbox = useUnreadSummary();
  const unreadNotificationsCount = inbox.notifications;
  const unreadMessagesCount = inbox.messages;
  const [flyzDestination, setFlyzDestination] = useState({ city: 'Miami', code: 'MIA', price: '$245' });
  const [flyzSearch, setFlyzSearch] = useState<any>(null);
  const [flyzSelectedFlight, setFlyzSelectedFlight] = useState<any>(null);
  const [practiceOrigin, setPracticeOrigin] = useState<'frenziesRpsLobby' | 'frenziesDemo'>('frenziesRpsLobby');
  const [simulatedPractice, setSimulatedPractice] = useState(false);
  const [practiceCredits, setPracticeCredits] = useState(10);
  const [arenaKind, setArenaKind] = useState<'titato' | 'kwos' | 'lls' | 'bout' | 'oddEven' | 'rps'>('rps');
  const [frenziesGame, setFrenziesGame] = useState<'rps' | 'lls' | 'korido'>('rps');
  const [playersOrigin, setPlayersOrigin] = useState<'frenziesDemo' | 'frenziesRpsLobby' | 'frenzies'>('frenziesDemo');
  const [shieldCheckout, setShieldCheckout] = useState({ quantity: 5, total: 1 });
  const [addressReturnScreen,setAddressReturnScreen]=useState<'me'|'settings'>('settings');
  const [settingsDetail, setSettingsDetail] = useState<SettingsDetailKey>('language');
  const [qrKind, setQrKind] = useState<'buyer_identity' | 'wallet_receive' | 'vendor_shop'>('buyer_identity');
  const [publicShop, setPublicShop] = useState({ vendorId: '', shopName: '' });
  const [pendingQrToken, setPendingQrToken] = useState<string | null>(null);
  const [qrLaunchToken, setQrLaunchToken] = useState<string | null>(null);
  const [walletQrDisplayToken, setWalletQrDisplayToken] = useState<string | null>(null);
  const [walletQrReturnScreen, setWalletQrReturnScreen] = useState<'wallet' | 'walletSettings' | 'walletContacts' | 'walletSend'>('wallet');
  const [publicBuyerProfile, setPublicBuyerProfile] = useState<any>(null);
  const [privacyReturnScreen, setPrivacyReturnScreen] = useState<BuyerScreen>('me');
  const [walletQrRecipient, setWalletQrRecipient] = useState<{token:string; recipient:any} | null>(null);
  const [walletHelpPayId,setWalletHelpPayId] = useState<string|null>(null);
  const [pendingHelpPayId,setPendingHelpPayId] = useState<string|null>(null);
  const [pendingGeneralLink,setPendingGeneralLink]=useState<GeneralLink>();
  const [pendingGroupInviteCode,setPendingGroupInviteCode] = useState<string|null>(null);
  const [qrAutoScan,setQrAutoScan] = useState(false);
  useEffect(() => { registerBuyerScreen(buyerScreen); }, [buyerScreen, registerBuyerScreen]);
  useEffect(() => { registerChallengePress(() => setBuyerScreen('frenziesChallenges')); registerChallengeDismiss(() => setShowChallenge(false)); }, [registerChallengePress, registerChallengeDismiss]);
  const [showChallenge, setShowChallenge] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isVendorMode, setIsVendorMode] = useState(false);
  useEffect(() => { let mounted = true; const handleUrl = async (url: string | null) => { if (!url || !mounted) return; const general=parseGeneralShareLink(url);if(general){setPendingGeneralLink(general);setAuthInitialMode('buyer');setAppMode('buyer');return;} const parsed = Linking.parse(url); const scheme = (parsed.scheme ?? '').toLowerCase(); const host = (parsed.hostname ?? '').toLowerCase(); const path = (parsed.path ?? '').split('/').filter(Boolean).join('/').toLowerCase(); const token = typeof parsed.queryParams?.token === 'string' ? parsed.queryParams.token : null; if (!['wantiss', 'exp', 'exps'].includes(scheme)) return; const incomingHelpPayId=helpPayIdFromLink(url); if(incomingHelpPayId){setPendingHelpPayId(incomingHelpPayId);setAuthInitialMode('buyer');setAppMode('buyer');return;} const incomingGroupCode=groupInviteCodeFromLink(url); if(incomingGroupCode){setPendingGroupInviteCode(incomingGroupCode);setAuthInitialMode('buyer');setAppMode('buyer');return;} const isQrRoute = host === 'qr' || path === 'qr'; if (isQrRoute) { if (!token || !/^[A-Za-z0-9_-]{32,256}$/.test(token)) { Alert.alert('Wantiss link not recognized', 'This Wantiss QR link is incomplete or invalid.'); return; } setPendingQrToken(token); setAuthInitialMode('buyer'); setScreen('auth'); setAppMode('buyer'); return; } const isResetRoute = host === 'reset-password' || path === 'reset-password' || path === '--/reset-password'; if (!isResetRoute) return; try { const kind = await consumeAuthLink(url); if (kind !== 'recovery') throw new Error('Invalid reset link.'); if (mounted) { authEpoch.current += 1; setAuthenticated(false); setScreen('reset'); } } catch (error) { if (mounted) { setScreen('auth'); Alert.alert('Invalid reset link', error instanceof Error ? error.message : 'Request a new reset email.'); } } }; Linking.getInitialURL().then(handleUrl); const subscription = Linking.addEventListener('url', ({ url }) => handleUrl(url)); return () => { mounted = false; subscription.remove(); }; }, []);
  useEffect(()=>{if(!authenticated||!pendingHelpPayId)return;setWalletHelpPayId(pendingHelpPayId);setPendingHelpPayId(null);setAppMode('buyer');setBuyerScreen('walletHelpPay');},[authenticated,pendingHelpPayId]);
  useEffect(()=>{if(authenticated&&pendingGeneralLink){setAppMode('buyer');setBuyerScreen('home');}},[authenticated,pendingGeneralLink]);
  useEffect(()=>{if(!authenticated||!pendingGroupInviteCode)return;setGoodiesDiscoveryIntent(undefined);setGoodiesInitialRoute('groupinvite:'+pendingGroupInviteCode);setPendingGroupInviteCode(null);setAppMode('buyer');setBuyerScreen('goodies');},[authenticated,pendingGroupInviteCode]);
  useEffect(() => { if (!authenticated || !pendingQrToken) return; let active = true; const token = pendingQrToken; void (async () => { try { const { data, error } = await supabase.rpc('resolve_qr_identity', { p_token: token }); if (error) throw error; if (!data?.valid) throw new Error('This Wantiss QR is invalid, expired, or revoked.'); if (!active) return; setPendingQrToken(null); if (data.is_self === true) { setQrLaunchToken(token); setWalletQrDisplayToken(null); setWalletQrReturnScreen('wallet'); setQrAutoScan(false); setQrKind(data.qr_type === 'wallet_receive' ? 'wallet_receive' : 'buyer_identity'); setBuyerScreen('qrIdentity'); setAppMode('buyer'); return; } if (data.destination === 'vendor-shop') { setPublicShop({ vendorId: data.vendor_id, shopName: data.shop_name }); setBuyerScreen('vendorShop'); } else if (data.destination === 'buyer-profile') { setPublicProfileReturn('home'); setPublicBuyerProfile(data); setBuyerScreen('publicBuyerProfile'); } else if (data.destination === 'wallet-receive' || data.qr_type === 'wallet_receive') { setWalletQrReturnScreen('wallet'); setWalletQrRecipient({ token, recipient: { ...data, destination: 'wallet-receive' } }); setQrLaunchToken(null); setWalletQrDisplayToken(null); setBuyerScreen('walletQrRecipient'); setAppMode('buyer'); } } catch (error) { Alert.alert('QR not recognized', error instanceof Error ? error.message : 'This QR could not be opened.'); } })(); return () => { active = false; }; }, [authenticated, pendingQrToken]);
  useGoodiesPush(authenticated,appMode==='courier'||(appMode==='vendor'&&goodiesVendorActive)||(appMode==='buyer'&&buyerScreen==='goodies'),destination=>{
    if(destination.mode==='konsoliss'){setAppMode('buyer');setMessageHubInitialTab('notifications');setInboxReturnScreen('messageHub');setKonsolissNotice({id:destination.pieceId,noticeId:destination.noticeId,origin:'messageHub'});setKonsolissVisitId(n=>n+1);setBuyerScreen('konsoliss');return;}
    if(destination.mode==='courier'){setAppMode('courier');return;}
    if(destination.mode==='vendor'){setGoodiesPushNotice(destination.notice);setAppMode('vendor');return;}
    setAppMode('buyer');
    if(destination.route==='messages'){setNotificationConversationId(destination.conversationId);setBuyerScreen('messages');return;}
    setGoodiesDiscoveryIntent(undefined);setGoodiesInitialRoute(destination.route==='orders'?'orders':'notifs');setBuyerScreen('goodies');
  },appMode==='buyer');
  useEffect(() => {
    if (!INTERNAL_GOODIES_PREVIEW_MODE || !authenticated) return;
    const version = previewModeVersion;
    const epoch = authEpoch.current;
    let active = true;
    const current = () => active && epoch === authEpoch.current && version === previewModeSequence.current;
    // Serialize transitions so an obsolete buyer request cannot complete after
    // the newer business/courier acknowledgement. A failed CAS is not retried.
    previewModeQueue.current = previewModeQueue.current.catch(() => undefined).then(async () => {
      if (!current()) return;
      const { data, error } = await supabase.auth.getSession();
      const session = data.session;
      if (error || !session || (appMode !== 'courier' && shoppingOwner?.userId !== session.user.id)) throw new Error('Internal preview session unavailable.');
      if (!current()) return;
      const call = createPreviewModeTransport(session.access_token, process.env.EXPO_PUBLIC_SUPABASE_URL ?? '', process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '');
      // Prove possession before any enrollment; ordinary builds never run this.
      // Diagnostics deliberately exclude the challenge, tokens, identity and server body.
      console.info('[Goodies internal] Host enabled; proof ' + (INTERNAL_GOODIES_PREVIEW_CHALLENGE ? 'configured' : 'not configured'));
      if (INTERNAL_GOODIES_PREVIEW_CHALLENGE) {
        console.info('[Goodies internal] Sending session proof');
        await provePreviewSession(INTERNAL_GOODIES_PREVIEW_CHALLENGE, session.access_token, process.env.EXPO_PUBLIC_SUPABASE_URL ?? '', process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '');
        if (!current()) return;
        console.info('[Goodies internal] Session proof verified');
      }
      const result = await synchronizePreviewMode(call, appMode, current);
      if (!current() || result === 'obsolete') return;
      const check = await supabase.auth.getSession();
      if (!current()) return;
      if (check.error || check.data.session?.access_token !== session.access_token) throw new Error('Internal preview session changed.');
      setPreviewModeAck({ version, error: false });
    }).catch(() => {
      if (current()) {
        console.warn('[Goodies internal] Session or workspace verification failed');
        setPreviewModeAck({ version, error: true });
      }
    });
    return () => { active = false; };
  }, [authenticated, appMode, previewModeVersion, shoppingOwner?.key]);
  // Register a single host fallback before child passive listeners. Child
  // navigators and native Modals retain first refusal of Android hardware back.
  const hostBack=useRef<()=>boolean>(()=>false);
  useLayoutEffect(()=>{
    if(Platform.OS!=='android')return;
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>hostBack.current());
    return()=>subscription.remove();
  },[]);
  const renderRoute=():React.ReactElement|null=>{
  if ((!fontsLoaded && !fontError) || !authReady) return <AppLoading/>;

  if (INTERNAL_GOODIES_PREVIEW_MODE && authenticated) {
    if (previewModeAck?.version !== previewModeVersion) return <AppLoading/>;
    if (previewModeAck.error) return <AppError title="Internal preview unavailable" error="The server could not confirm this workspace. Restart the test app and sign in again." />;
  }
  if (authenticated && appMode === 'courier') {
    return <GoodiesCourierScreen onSignOut={async () => { const {error}=await signOutAccount(); if(error)throw error; setAuthenticated(false); setAppMode('buyer'); setScreen('auth'); setBuyerScreen('home'); }} />;
  }
  if (authenticated && appMode === 'vendor') {
    return <BusinessSpaceScreen onGoodiesWorkspaceActive={setGoodiesVendorActive} initialGoodiesNotification={goodiesPushNotice} onGoodiesNotificationHandled={()=>setGoodiesPushNotice(null)} onSwitchToBuyer={() => { void switchToBuyer('home'); }} onOpenWallet={() => { void switchToBuyer('wallet'); }} onSignOut={async () => { const {error}=await signOutAccount(); if(error)throw error; setAuthenticated(false); setAppMode('buyer'); setScreen('auth'); setBuyerScreen('home'); }} />;
  }
  if (authenticated) {
    try {
      if (buyerScreen === 'businessRegistration') return <BusinessRegistrationScreen onBack={() => setBuyerScreen(businessRegistrationReturnScreen)} onComplete={() => { setAppMode('vendor'); setBuyerScreen('home'); }} />;
      const rememberChat=(conversationId:string)=>{
        if(buyerScreen==='messageHub')setInboxReturnScreen('messageHub');
        setNotificationFriendId(undefined);setNotificationConversationId(conversationId);
      };
      const openChatGoodiesRoute=(route:string,conversationId:string)=>{
        rememberChat(conversationId);setGoodiesReturnScreen('messages');setGoodiesDiscoveryIntent(undefined);setGoodiesInitialRoute(route);setBuyerScreen('goodies');
      };
      const chatUniversalAction=(action:QuickMenuAction,conversationId:string)=>{
        if(action==='dark'){void toggleMainAppearance().then(ok=>{if(!ok)Alert.alert('Appearance','Could not change appearance. Please try again.');});return;}
        if(action==='home'){setNotificationConversationId(undefined);setNotificationFriendId(undefined);setBuyerScreen('home');return;}
        rememberChat(conversationId);
        if(action==='notifications'){setInboxReturnScreen('messages');setBuyerScreen('notifications');}
        else if(action==='wallet'){setQuickMenuReturnScreen('messages');setBuyerScreen('wallet');}
        else if(action==='saved'){setSavedReturnScreen('messages');setBuyerScreen('saved');}
        else if(action==='activity'){setQuickMenuReturnScreen('messages');setBuyerScreen('universalActivity');}
        else if(action==='orders')openChatGoodiesRoute('orders',conversationId);
        else if(action==='help'||action==='feedback'){setChatHelp(action);setBuyerScreen('settingsDetail');}
        else if(action==='business')void handleOpenBusinessSpace('messages');
      };
      const openNotification = (target: string, conversationId: string | undefined, origin: 'messageHub' | 'notifications') => {
        if (origin === 'messageHub') {
          setInboxReturnScreen('messageHub');
          setMessageHubInitialTab('notifications');
        }
        if(target==='general/product'&&conversationId&&isGeneralId(conversationId)){setPendingGeneralLink({kind:'product',id:conversationId});setBuyerScreen('home');return;}
        if(target==='konsoliss/notice'&&conversationId&&isGeneralId(conversationId)){
          setKonsolissNotice({noticeId:conversationId,origin});setKonsolissVisitId(n=>n+1);setBuyerScreen('konsoliss');return;
        }
        if(target==='konsoliss/package'&&conversationId&&isGeneralId(conversationId)){setKonsolissNotice({id:conversationId,origin});setKonsolissVisitId(n=>n+1);setBuyerScreen('konsoliss');return;}
        if(target==='konsoliss/preview-package'){if(konsolissDemoEnabled()&&isWarehousePreviewPieceId(conversationId)){setKonsolissNotice({id:conversationId,origin});setKonsolissVisitId(n=>n+1);setBuyerScreen('konsoliss');}return;}
        if (target === 'goodies/orders') {
          setGoodiesReturnScreen(origin);
          setGoodiesDiscoveryIntent(undefined);
          setGoodiesInitialRoute('orders');
          setBuyerScreen('goodies');
          return;
        }
        if (target === 'messages/profile' && conversationId) {
          setNotificationFriendId(conversationId);
          setNotificationConversationId(undefined);
          setBuyerScreen('messages');
          return;
        }
        setNotificationFriendId(undefined);
        setNotificationConversationId(conversationId);
        setBuyerScreen(target as BuyerScreen);
      };
      if (buyerScreen === 'messageHub') return <MessageHubScreen initialTab={messageHubInitialTab} onNotificationNavigate={(target, conversationId) => openNotification(target, conversationId, 'messageHub')} inbox={inbox} onUniversalAction={chatUniversalAction} onOpenGoodiesRoute={openChatGoodiesRoute} onOpenHelpPay={(id,conversationId)=>{if(conversationId){rememberChat(conversationId);setChatPayReturn(true);}setWalletHelpPayId(id);setBuyerScreen('walletHelpPay');}} onOpenShop={(storeId) => { setGoodiesDiscoveryIntent(undefined);setGoodiesInitialRoute('store:' + storeId); setBuyerScreen('goodies'); }} onBack={() => setBuyerScreen('home')} onMessagesPress={() => { setMessageHubInitialTab('messages'); setInboxReturnScreen('messageHub'); setBuyerScreen('messages'); }} onNotificationsPress={() => { setInboxReturnScreen('messageHub'); setBuyerScreen('notifications'); }} unreadMessages={unreadMessagesCount} unreadNotifications={unreadNotificationsCount} />;
      if (buyerScreen === 'saved') return <SavedScreen preferredFeature={savedReturnScreen} onBack={() => { setBuyerScreen(savedReturnScreen); }} onOpenGoodies={(route) => { setGoodiesReturnScreen('saved');setGoodiesDiscoveryIntent(undefined);setGoodiesInitialRoute(route); setBuyerScreen('goodies'); }} onOpenFeature={(feature) => { if (feature === 'stayz') setBuyerScreen('stayzSaved'); else if (feature === 'gatherz') setBuyerScreen('gatherzSaved'); else if (['flyz','frenzies'].includes(feature)) setBuyerScreen(feature as BuyerScreen); }} />;
      if (buyerScreen === 'notifications') return <NotificationsScreen onBack={() => setBuyerScreen(inboxReturnScreen)} onNavigate={(target, conversationId) => openNotification(target, conversationId, 'notifications')} />;
      if (buyerScreen === 'messages') return <MessagesScreen inbox={inbox} onUniversalAction={chatUniversalAction} onOpenGoodiesRoute={openChatGoodiesRoute} initialConversationId={notificationConversationId} initialFriendId={notificationFriendId} onOpenHelpPay={(id,conversationId)=>{if(conversationId){rememberChat(conversationId);setChatPayReturn(true);}setWalletHelpPayId(id);setBuyerScreen('walletHelpPay');}} onOpenShop={(storeId) => { setGoodiesDiscoveryIntent(undefined);setGoodiesInitialRoute('store:' + storeId); setBuyerScreen('goodies'); }} onBack={() => { setNotificationConversationId(undefined);setNotificationFriendId(undefined);setBuyerScreen(inboxReturnScreen==='messages'?'messageHub':inboxReturnScreen); }} />;
      if (buyerScreen === 'flyzResults') return <FlyzResultsScreen {...flyzSearch} onBack={() => setBuyerScreen('flyz')} onSelect={(flight: any) => { setFlyzSelectedFlight(flight); setBuyerScreen('flyzDetails'); }} />;
      if (buyerScreen === 'flyzDetails') return <FlyzDetailsScreen flight={flyzSelectedFlight} onBack={() => setBuyerScreen('flyzResults')} onContinue={() => setBuyerScreen('flyzPassengerDetails')} />;
      if (buyerScreen === 'flyzPassengerDetails') return <FlyzPassengerDetailsScreen onBack={() => setBuyerScreen('flyzDetails')} onContinue={() => setBuyerScreen('flyzPayment')} />;
      if (buyerScreen === 'flyzPayment') return <FlyzPaymentScreen flight={flyzSelectedFlight} onBack={() => setBuyerScreen('flyzPassengerDetails')} />;
      if (buyerScreen === 'flyzDestination') return <FlyzDestinationScreen city={flyzDestination.city} code={flyzDestination.code} price={flyzDestination.price} onBack={() => setBuyerScreen('flyz')} />;
      if (buyerScreen === 'flyzMyTrips') return <FlyzMyTripsScreen onBack={() => setBuyerScreen('flyz')} onHomePress={() => setBuyerScreen('flyz')} onWalletPress={() => setBuyerScreen('wallet')} onDealsPress={() => setBuyerScreen('flyzDeals')} onMorePress={() => {}} />;
      if (buyerScreen === 'flyzDeals') return <FlyzDealsScreen onBack={() => setBuyerScreen('flyz')} onHomePress={() => setBuyerScreen('flyz')} onTripsPress={() => setBuyerScreen('flyzMyTrips')} onMorePress={() => setBuyerScreen('me')} />;
      if (buyerScreen === 'woulib') return <WoulibFlow onExit={() => returnFromFootprintsFeature('woulib')} />;
      if (buyerScreen === 'services') {
        const ServicesHomeScreen = require('./src/screens/Services/ServicesHomeScreen').default;
        return <ServicesHomeScreen onBack={()=>returnFromFootprintsFeature('services')} inbox={inbox} onUniversalAction={(action: import('./src/shared/quickMenu/menuContract').QuickMenuHostAction)=>{
          if(action==='home')setBuyerScreen('home');
          else if(action==='messages'||action==='notifications'){setNotificationConversationId(undefined);setNotificationFriendId(undefined);setInboxReturnScreen('services');setBuyerScreen(action);}
          else if(action==='wallet'){setQuickMenuReturnScreen('services');setBuyerScreen('wallet');}
          else if(action==='activity'){setQuickMenuReturnScreen('services');setBuyerScreen('universalActivity');}
          else if(action==='business')void handleOpenBusinessSpace('services');
          else if(action==='help'||action==='feedback')setBuyerScreen(action==='help'?'servicesHelp':'servicesFeedback');
        }}/>;
      }
      if (buyerScreen === 'servicesHelp'||buyerScreen==='servicesFeedback') return <SettingsDetailScreen key={buyerScreen} screen="help" initialSubject={buyerScreen==='servicesFeedback'?'Services feedback':'Services — '} onBack={()=>setBuyerScreen('services')}/>;
      if (buyerScreen === 'rideza') {
        const RidezaHomeScreen = require('./src/screens/Rideza/RidezaHomeScreen').default;
        return <RidezaHomeScreen onBack={()=>returnFromFootprintsFeature('rideza')} inbox={inbox} onUniversalAction={(action: import('./src/shared/quickMenu/menuContract').QuickMenuHostAction)=>{
          if(action==='home')setBuyerScreen('home');
          else if(action==='messages'||action==='notifications'){setNotificationConversationId(undefined);setNotificationFriendId(undefined);setInboxReturnScreen('rideza');setBuyerScreen(action);}
          else if(action==='wallet'){setQuickMenuReturnScreen('rideza');setBuyerScreen('wallet');}
          else if(action==='activity'){setQuickMenuReturnScreen('rideza');setBuyerScreen('universalActivity');}
          else if(action==='business')void handleOpenBusinessSpace('rideza');
          else if(action==='help'||action==='feedback')setBuyerScreen(action==='help'?'ridezaHelp':'ridezaFeedback');
        }}/>;
      }
      if (buyerScreen === 'ridezaHelp'||buyerScreen==='ridezaFeedback') return <SettingsDetailScreen key={buyerScreen} screen="help" initialSubject={buyerScreen==='ridezaFeedback'?'Rideza feedback':'Rideza — '} onBack={()=>setBuyerScreen('rideza')}/>;
      if (buyerScreen === 'bidz') {
        const BidzHomeScreen = require('./src/screens/Bidz/BidzHomeScreen').default;
        return <BidzHomeScreen onBack={()=>returnFromFootprintsFeature('bidz')} inbox={inbox} onUniversalAction={(action: import('./src/shared/quickMenu/menuContract').QuickMenuHostAction)=>{
          if(action==='home')setBuyerScreen('home');
          else if(action==='messages'||action==='notifications'){setNotificationConversationId(undefined);setNotificationFriendId(undefined);setInboxReturnScreen('bidz');setBuyerScreen(action);}
          else if(action==='wallet'){setQuickMenuReturnScreen('bidz');setBuyerScreen('wallet');}
          else if(action==='activity'){setQuickMenuReturnScreen('bidz');setBuyerScreen('universalActivity');}
          else if(action==='business')void handleOpenBusinessSpace('bidz');
          else if(action==='help'||action==='feedback')setBuyerScreen(action==='help'?'bidzHelp':'bidzFeedback');
        }}/>;
      }
      if (buyerScreen === 'bidzHelp'||buyerScreen==='bidzFeedback') return <SettingsDetailScreen key={buyerScreen} screen="help" initialSubject={buyerScreen==='bidzFeedback'?'Bidz feedback':'Bidz — '} onBack={()=>setBuyerScreen('bidz')}/>;
      if (buyerScreen === 'habita') {
        const HabitaHomeScreen = require('./src/screens/Habita/HabitaHomeScreen').default;
        return <HabitaHomeScreen onBack={()=>returnFromFootprintsFeature('habita')} onUniversalAction={(action: import('./src/shared/quickMenu/menuContract').QuickMenuAction)=>{
          if(action==='home')setBuyerScreen('home');
          else if(action==='messages'||action==='notifications'){setNotificationConversationId(undefined);setNotificationFriendId(undefined);setInboxReturnScreen('habita');setBuyerScreen(action);}
          else if(action==='wallet'){setQuickMenuReturnScreen('habita');setBuyerScreen('wallet');}
          else if(action==='activity'){setQuickMenuReturnScreen('habita');setBuyerScreen('universalActivity');}
          else if(action==='business')void handleOpenBusinessSpace('habita');
          else if(action==='help'||action==='feedback')setBuyerScreen(action==='help'?'habitaHelp':'habitaFeedback');
        }}/>;
      }
      if (buyerScreen === 'habitaHelp'||buyerScreen==='habitaFeedback') return <SettingsDetailScreen key={buyerScreen} screen="help" initialSubject={buyerScreen==='habitaFeedback'?'Habita feedback':'Habita — '} onBack={()=>setBuyerScreen('habita')}/>;
      if (buyerScreen === 'artsLits') return <ArtsLitsHomeScreen initialItem={footprintsReturn?.stage==='feature'&&footprintsReturn.feature==='artsLits'?footprintsReturn.itemId:undefined} key={shoppingOwner?.key} memberUserId={shoppingOwner?.userId} onBack={()=>returnFromFootprintsFeature('artsLits')} inbox={inbox} onUniversalAction={action=>{
        if(action==='home')setBuyerScreen('home');
        else if(action==='messages'||action==='notifications'){setNotificationConversationId(undefined);setNotificationFriendId(undefined);setInboxReturnScreen('artsLits');setBuyerScreen(action);}
        else if(action==='wallet'){setQuickMenuReturnScreen('artsLits');setBuyerScreen('wallet');}
        else if(action==='activity'){setQuickMenuReturnScreen('artsLits');setBuyerScreen('universalActivity');}
        else if(action==='business')void handleOpenBusinessSpace('artsLits');
        else if(action==='help'||action==='feedback')setBuyerScreen(action==='help'?'artsLitsHelp':'artsLitsFeedback');
      }}/>;
      if (buyerScreen === 'artsLitsHelp'||buyerScreen==='artsLitsFeedback') return <SettingsDetailScreen key={buyerScreen} screen="help" initialSubject={buyerScreen==='artsLitsFeedback'?'Arts & Lits feedback':'Arts & Lits — '} onBack={()=>setBuyerScreen('artsLits')}/>;
      if (buyerScreen === 'konsoliss') return <KonsolissHomeScreen key={konsolissVisitId} initialPieceId={konsolissNotice?.id} initialNoticeId={konsolissNotice?.noticeId} initialPage={konsolissNotice?.noticeId?'hub':undefined} initialHubPage={konsolissNotice?.noticeId?'notifications':undefined} onNotificationBack={konsolissNotice?()=>{setBuyerScreen(konsolissNotice.origin);setKonsolissNotice(undefined)}:undefined} onBack={() => returnFromFootprintsFeature('konsoliss')} unreadNotifications={unreadNotificationsCount} unreadMessages={unreadMessagesCount} onUniversalAction={action=>{
        if(action==='home')setBuyerScreen('home');
        else if(action==='messages'||action==='notifications'){setInboxReturnScreen('konsoliss');setBuyerScreen(action);}
        else if(action==='wallet'){setQuickMenuReturnScreen('konsoliss');setBuyerScreen('wallet');}
        else if(action==='saved'){setSavedReturnScreen('konsoliss');setBuyerScreen('saved');}
        else if(action==='activity'||action==='orders'){setQuickMenuReturnScreen('konsoliss');setBuyerScreen('universalActivity');}
        else if(action==='business')void handleOpenBusinessSpace();
        else if(action==='help'||action==='feedback'){setGoodiesDiscoveryIntent(undefined);setGoodiesInitialRoute(action==='help'?'help':'contact');setBuyerScreen('goodies');}
      }} />;
      if (buyerScreen === 'goodies') return <GoodiesHomeScreen initialRoute={goodiesInitialRoute} discoveryIntent={goodiesDiscoveryIntent} onInitialRouteConsumed={() => {setGoodiesInitialRoute(undefined);setGoodiesDiscoveryIntent(undefined);}} onBack={() => { setGoodiesInitialRoute(undefined);setGoodiesDiscoveryIntent(undefined);returnFromFootprintsFeature('goodies',goodiesReturnScreen); }} unreadNotifications={unreadNotificationsCount} unreadMessages={unreadMessagesCount} onUniversalAction={(action) => {
        if (action === 'home') setBuyerScreen('home');
        else if (action === 'messages' || action === 'notifications') { setInboxReturnScreen('goodies'); setBuyerScreen(action); }
        else if (action === 'wallet') { setQuickMenuReturnScreen('goodies'); setBuyerScreen('wallet'); }
        else if (action === 'activity') { setQuickMenuReturnScreen('goodies'); setBuyerScreen('universalActivity'); }
        else if (action === 'business') { void handleOpenBusinessSpace(); }
        else if (action === 'saved') { setSavedReturnScreen('goodies'); setBuyerScreen('saved'); }
        else if (action === 'orders') { const A = require('./src/features/Goodies/actions'); A.tab('orders'); }
        else if (action === 'help' || action === 'feedback') { const A = require('./src/features/Goodies/actions'); A.go(action === 'help' ? 'help' : 'contact'); }
      }} />;
      if (buyerScreen === 'glowz') return <GlowzEntry storage={AsyncStorage} onExit={() => returnFromFootprintsFeature('glowz')} />;
       if (buyerScreen === 'prezo') return <PrezoStandaloneEntry addressOwner={shoppingOwner?.userId} onExitRequested={() => returnFromFootprintsFeature('prezo')} />;
      if (buyerScreen === 'gatherz' || buyerScreen === 'gatherzSaved') return <GatherzStandaloneEntry initialEventId={footprintsReturn?.stage==='feature'&&footprintsReturn.feature==='gatherz'?footprintsReturn.itemId:undefined} initialRoute={buyerScreen === 'gatherzSaved' ? 'favorites' : 'home'} onExit={() => buyerScreen === 'gatherzSaved' ? setBuyerScreen('saved') : returnFromFootprintsFeature('gatherz')} onWalletPress={() => setBuyerScreen('wallet')} onRecentActivityPress={() => setBuyerScreen('universalActivity')} onMainHomePress={() => setBuyerScreen('home')} onMessagesPress={() => { setInboxReturnScreen(buyerScreen); setBuyerScreen('messages'); }} onNotificationsPress={() => { setInboxReturnScreen(buyerScreen); setBuyerScreen('notifications'); }} unreadNotifications={unreadNotificationsCount} unreadMessages={unreadMessagesCount} onBusinessSpacePress={() => { void handleOpenBusinessSpace(); }} />;
      if (buyerScreen === 'stayzSaved') return <StayzGuestScreen initialTab="Saved" onBack={() => setBuyerScreen('saved')} />;
      if (buyerScreen === 'stayz') return <StayzGuestScreen initialPropertyId={stayzPropertyId} onBack={() => { setStayzPropertyId(undefined); returnFromFootprintsFeature('stayz'); }} />;
      if (buyerScreen === 'walletHelpPay') return walletHelpPayId?<WalletHelpPayScreen requestId={walletHelpPayId} onBack={()=>{setWalletHelpPayId(null);setBuyerScreen(chatPayReturn?'messages':'wallet');setChatPayReturn(false);}}/>:<WalletHomeScreen onBack={()=>setBuyerScreen('home')}/>;
      if (buyerScreen === 'walletQrRecipient') return walletQrRecipient ? <WalletQRRecipientScreen token={walletQrRecipient.token} recipient={walletQrRecipient.recipient} onBack={() => { setWalletQrRecipient(null); setBuyerScreen(walletQrReturnScreen); }} /> : <AppError title="Wallet recipient unavailable" error="Scan the wallet QR again." />;
      if (buyerScreen === 'profilePrivacy') return <ProfilePrivacyScreen onBack={() => setBuyerScreen(privacyReturnScreen)} />;
      if (buyerScreen === 'flyzMoments') return <FlyzMomentsScreen onBack={() => setBuyerScreen('flyz')} onPrivacyPress={() => { setPrivacyReturnScreen('flyzMoments'); setBuyerScreen('profilePrivacy'); }} onHomePress={() => setBuyerScreen('flyz')} onDealsPress={() => setBuyerScreen('flyzDeals')} onWalletPress={() => setBuyerScreen('wallet')} onMorePress={() => setBuyerScreen('me')} />;
      if (buyerScreen === 'flyz') return <FlyzHomeScreen onMomentsPress={() => setBuyerScreen('flyzMoments')} onBack={() => returnFromFootprintsFeature('flyz')} onWalletPress={() => setBuyerScreen('wallet')} onNotificationsPress={() => setBuyerScreen('notifications')} onMyTripsPress={() => setBuyerScreen('flyzMyTrips')} onDealsPress={() => setBuyerScreen('flyzDeals')} onMorePress={() => {}} onDestinationPress={(city, code, price) => { setFlyzDestination({ city, code, price }); setBuyerScreen('flyzDestination'); }} onSearch={(data) => { setFlyzSearch({ ...data, departDate: data.departDate.toLocaleDateString(), returnDate: data.returnDate?.toLocaleDateString() }); setBuyerScreen('flyzResults'); }} />;
      const frenziesInfo = (title: string, detail: string, values?: Record<string, string>) => {
        const { tr } = getFrenziesCopy(wantissLanguageStore.getSnapshot().locale);
        if (Platform.OS === 'web') window.alert(tr(title) + '\n' + tr(detail, values));
        else Alert.alert(tr(title), tr(detail, values));
      };
      if (buyerScreen === 'gol') return <Gol
        onBack={() => setBuyerScreen('frenzies')}
        onLive={() => frenziesInfo('Live Challenge', 'Live challenges are not available yet. No funds have been locked.')}
        onTournament={() => frenziesInfo('Tournaments', '32 players · 5 rounds · 10% fee. Registration is not open yet.')} />;

      if (buyerScreen === 'practiceArena') return <PracticeArena key={arenaKind} kind={arenaKind}
        onBack={() => setBuyerScreen('frenzies')}
        onLive={() => frenziesInfo('Live Challenge', 'Live challenges are not available yet. No funds have been locked.')}
        onTournament={() => frenziesInfo('Tournaments', '32 players · 5 rounds · 10% fee. Registration is not open yet.')} />;
      if (buyerScreen === 'ricochet') return <Ricochet
        onBack={() => setBuyerScreen('frenzies')}
        onLive={() => frenziesInfo('Live Challenge', 'Live challenges are not available yet. No funds have been locked.')}
        onTournament={() => frenziesInfo('Tournaments', '32 players · 5 rounds · 10% fee. Registration is not open yet.')} />;
      if (buyerScreen === 'frenziesRpsLobby' && frenziesGame === 'korido') return <Korido
        onBack={() => setBuyerScreen('frenzies')}
        onLive={() => frenziesInfo('Live Challenge', 'Live challenges are not available yet. No funds have been locked.')}
        onTournament={() => frenziesInfo('Tournaments', '32 players · 5 rounds · 10% fee. Registration is not open yet.')} />;
      if (buyerScreen === 'frenziesRpsLobby') return <FrenziesChallengeLayer showChallenge={showChallenge} onPress={() => setBuyerScreen('frenziesChallenges')} onDismiss={() => setShowChallenge(false)}><FrenziesRpsLobbyScreen gameId={frenziesGame}
        practice={{
          credits: practiceCredits,
          onAdd: () => setPracticeCredits(previous => previous >= 1000 ? previous : Math.min(100000, Math.round(previous * 100) + 1000) / 100),
          onPlayers: () => { setPlayersOrigin('frenziesRpsLobby'); setBuyerScreen('frenziesOnlinePlayers'); },
          onPlay: simulated => { setPracticeOrigin('frenziesRpsLobby'); setSimulatedPractice(simulated); setBuyerScreen('frenziesRpsGame'); },
        }}
        onLive={() => frenziesInfo('Live Challenge', 'Live challenges are not available yet. No funds have been locked.')}
        onTournament={() => frenziesInfo('Tournaments', '32 players · 5 rounds · 10% fee. Registration is not open yet.')}
        onBack={() => setBuyerScreen('frenzies')} onDemoPress={() => setBuyerScreen('frenziesDemo')} /></FrenziesChallengeLayer>;
      if (buyerScreen === 'frenziesDemo') return <FrenziesChallengeLayer showChallenge={showChallenge} onPress={() => setBuyerScreen('frenziesChallenges')} onDismiss={() => setShowChallenge(false)}><FrenziesDemoScreen credits={practiceCredits} onCreditsChange={setPracticeCredits} gameId={frenziesGame} onBack={() => setBuyerScreen('frenziesRpsLobby')} onViewOnlinePlayers={() => { setPlayersOrigin('frenziesDemo'); setBuyerScreen('frenziesOnlinePlayers'); }} onPlayRps={simulated => { setPracticeOrigin('frenziesDemo'); setSimulatedPractice(simulated); setBuyerScreen('frenziesRpsGame'); }} /></FrenziesChallengeLayer>;
      if (buyerScreen === 'frenziesRpsGame') return <RpsPractice simulated={simulatedPractice} credits={practiceCredits} onCreditsChange={setPracticeCredits} onBack={() => setBuyerScreen(practiceOrigin)} />;
      if (buyerScreen === 'frenziesOnlinePlayers') return <FrenziesChallengeLayer showChallenge={showChallenge} onPress={() => setBuyerScreen('frenziesChallenges')} onDismiss={() => setShowChallenge(false)}><FrenziesOnlinePlayersScreen onBack={() => setBuyerScreen(playersOrigin)} onChallengesPress={() => setBuyerScreen('frenziesChallenges')} /></FrenziesChallengeLayer>;
      if (buyerScreen === 'frenziesChallenges') return <FrenziesChallengeLayer showChallenge={showChallenge} onPress={() => setBuyerScreen('frenziesChallenges')} onDismiss={() => setShowChallenge(false)}><FrenziesChallengeInboxScreen challenges={GLOBAL_DEMO_CHALLENGE_PREVIEW ? DEMO_CHALLENGES : []} onBack={() => setBuyerScreen('frenzies')} onAccept={() => setBuyerScreen('frenziesChallengeStatus')} onDecline={() => setShowChallenge(false)} /></FrenziesChallengeLayer>;
      if (buyerScreen === 'frenziesChallengeStatus') return <FrenziesChallengeStatusScreen onBack={() => setBuyerScreen('frenzies')} />;
      if (buyerScreen === 'frenziesChallengeReady') return <FrenziesChallengeStatusScreen ready onBack={() => setBuyerScreen('frenzies')} />;
      if (buyerScreen === 'frenziesRankings') return <FrenziesRankingScreen onBack={() => setBuyerScreen('frenzies')} />;
      if (buyerScreen === 'frenziesStreakShield') return <FrenziesStreakShieldScreen onBack={() => setBuyerScreen('frenzies')} onGetShield={() => setBuyerScreen('frenziesGetStreakShield')} />;
      if (buyerScreen === 'frenziesGetStreakShield') return <FrenziesGetStreakShieldScreen onBack={() => setBuyerScreen('frenziesStreakShield')} onCheckout={(quantity, total) => { setShieldCheckout({ quantity, total }); setBuyerScreen('frenziesShieldCheckout'); }} />;
      if (buyerScreen === 'frenziesShieldCheckout') return <FrenziesStreakShieldCheckoutScreen quantity={shieldCheckout.quantity} total={shieldCheckout.total} onBack={() => setBuyerScreen('frenziesGetStreakShield')} />;
      if (buyerScreen === 'vendorShop') return <VendorShopScreen shopName={publicShop.shopName} vendorId={publicShop.vendorId} onBack={() => setBuyerScreen('home')} />;
      if (buyerScreen === 'publicBuyerProfile') return <PublicBuyerProfileScreen profile={publicBuyerProfile ?? {}} onBack={() => setBuyerScreen(publicProfileReturn)} onPrivacyPress={() => { setPrivacyReturnScreen('publicBuyerProfile'); setBuyerScreen('profilePrivacy'); }} />;
      const openWalletActivity = (from: 'wallet' | 'walletInsights' | 'walletRewards') => {
        setWalletRecentReturn(from);
        setBuyerScreen('walletRecentActivity');
      };
      const openSettingsOrQrQuickMenu=(action:Exclude<QuickMenuAction,'dark'>,origin:'settings'|'qrIdentity'|'wallet'|'frenzies')=>{
        if(origin==='qrIdentity'){
          setQrKind('buyer_identity');
          setQrLaunchToken(null);
          setQrAutoScan(false);
          setWalletQrDisplayToken(null);
        }
        if(origin==='wallet'){
          if(action==='wallet')return;
          if(action==='notifications'){setBuyerScreen('walletNotifications');return;}
          if(action==='activity'){openWalletActivity('wallet');return;}
        }
        if(action==='home')setBuyerScreen('home');
        else if(action==='messages'||action==='notifications'){
          setNotificationConversationId(undefined);
          setNotificationFriendId(undefined);
          setInboxReturnScreen(origin);
          setBuyerScreen(action);
        }
        else if(action==='wallet'||action==='activity'){
          setQuickMenuReturnScreen(origin);
          setBuyerScreen(action==='wallet'?'wallet':'universalActivity');
        }
        else if(action==='saved'){setSavedReturnScreen(origin);setBuyerScreen('saved');}
        else if(action==='orders'){
          setGoodiesReturnScreen(origin);setGoodiesDiscoveryIntent(undefined);setGoodiesInitialRoute('orders');setBuyerScreen('goodies');
        }
        else if(action==='help'||action==='feedback'){
          setChatHelp(null);setSettingsFeedback(action==='feedback');setSettingsDetailReturn(origin);setSettingsDetail('help');setBuyerScreen('settingsDetail');
        }
        else if(action==='business')void handleOpenBusinessSpace(origin);
      };
      if (buyerScreen === 'frenzies') return <FrenziesChallengeLayer showChallenge={showChallenge} onPress={() => setBuyerScreen('frenziesChallenges')} onDismiss={() => setShowChallenge(false)}><FrenziesHomeScreen
        inbox={inbox} onQuickMenuAction={action => openSettingsOrQrQuickMenu(action, 'frenzies')}
        onBack={() => { returnFromFootprintsFeature('frenzies',frenziesReturn); setFrenziesReturn('home'); }} onPlayGame={gameId => {
        if (gameId === 'gol') {setBuyerScreen('gol');return;}
        if (gameId === 'titato' || gameId === 'oddEven' || gameId === 'rps' || gameId === 'kwos' || gameId === 'bout' || gameId === 'lls') {
          setArenaKind(gameId);
          setBuyerScreen('practiceArena');
          return;
        }
        if (gameId === 'ricochet') {setBuyerScreen('ricochet');return;}
        setFrenziesGame(gameId === 'lls' || gameId === 'korido' ? gameId : 'rps');
        setBuyerScreen('frenziesRpsLobby');
      }}
        onTab={tab => {
          if (tab === 'Contacts') { setPlayersOrigin('frenzies'); setBuyerScreen('frenziesOnlinePlayers'); }
          if (tab === 'Wallet') setBuyerScreen('wallet');
          if (tab === 'Profile') setBuyerScreen('me');
        }}
        onGetPass={() => frenziesInfo('Frenzies Pass', 'Subscriptions are not available yet.')}
        onOpenTier={tier => {
          const fee = tier === 'ultimate' ? 500 : Number(tier.slice(1));
          const gross = fee * 32;
          const { usd } = getFrenziesCopy(wantissLanguageStore.getSnapshot().locale);
          frenziesInfo('32-player tournament', 'Entry {fee} · Prize pool {pool}\nWinner receives {net} after the 10% fee. Registration is not open yet.', {
            fee: usd(fee), pool: usd(gross), net: usd(gross * 0.9, 2),
          });
        }} onOpenRankings={() => setBuyerScreen('frenziesRankings')} onOpenStreakShield={() => setBuyerScreen('frenziesStreakShield')} /></FrenziesChallengeLayer>;
      const buyerQrNavigation: Pick<React.ComponentProps<typeof QRIdentityScreen>,
        'onOpenHelpPay' | 'onOpenBuyer' | 'onOpenWallet' | 'onOpenShop' | 'onQuickMenuAction' | 'inbox'> = {
        onQuickMenuAction:action=>openSettingsOrQrQuickMenu(action,'qrIdentity'),
        inbox,
        onOpenHelpPay: id => { setWalletHelpPayId(id); setQrAutoScan(false); setBuyerScreen('walletHelpPay'); },
        onOpenBuyer: profile => { setPublicProfileReturn('home'); setPublicBuyerProfile(profile ?? {}); setBuyerScreen('publicBuyerProfile'); },
        onOpenWallet: (token, recipient) => { setWalletQrDisplayToken(null); setWalletQrRecipient({ token, recipient }); setBuyerScreen('walletQrRecipient'); },
        onOpenShop: (vendorId, shopName) => { setPublicShop({ vendorId, shopName }); setBuyerScreen('vendorShop'); },
      };
      if (buyerScreen === 'qrIdentity') return <QRIdentityScreen kind={qrKind} autoScan={qrAutoScan} walletMode={qrKind === 'wallet_receive' && walletQrReturnScreen === 'walletSend' ? (qrAutoScan ? 'send' : 'paste') : undefined} {...buyerQrNavigation} initialToken={qrLaunchToken} displayToken={qrKind === 'wallet_receive' ? walletQrDisplayToken : null} onBack={() => { setQrLaunchToken(null); setWalletQrDisplayToken(null); setQrAutoScan(false); setBuyerScreen(qrKind === 'buyer_identity' ? 'me' : walletQrReturnScreen); }} onPrivacyPress={() => { setPrivacyReturnScreen('qrIdentity'); setBuyerScreen('profilePrivacy'); }} />;
      if (buyerScreen === 'walletAddNewCard') return <WalletAddNewCardScreen onBack={() => setBuyerScreen('walletBankCards')} />;
      if (buyerScreen === 'walletBankCards') return <WalletBankCardsScreen onBack={() => setBuyerScreen('walletPaymentMethods')} onAddCardPress={() => setBuyerScreen('walletAddNewCard')} />;
      if (buyerScreen === 'walletPersonalInfo') return <WalletPersonalInfoScreen onBack={() => setBuyerScreen('walletSettings')} />;
      if (buyerScreen === 'walletPaymentMethods') return <WalletPaymentMethodsScreen onBack={() => setBuyerScreen('walletSettings')} onBankCardPress={() => setBuyerScreen('walletBankCards')} />;
      if (buyerScreen === 'universalActivity') return <UniversalActivityScreen onBack={() => { setBuyerScreen((quickMenuReturnScreen === 'frenzies' || quickMenuReturnScreen === 'settings' || quickMenuReturnScreen === 'qrIdentity' || quickMenuReturnScreen === 'home') ? quickMenuReturnScreen : quickMenuReturnScreen === 'messages' ? 'messages' : quickMenuReturnScreen === 'goodies' ? 'goodies' : quickMenuReturnScreen === 'konsoliss' ? 'konsoliss' : quickMenuReturnScreen === 'artsLits' ? 'artsLits' : quickMenuReturnScreen === 'habita' ? 'habita' : quickMenuReturnScreen === 'bidz' ? 'bidz' : quickMenuReturnScreen === 'services' ? 'services' : quickMenuReturnScreen === 'rideza' ? 'rideza' : 'gatherz'); setQuickMenuReturnScreen('me'); }} onNavigate={(destination) => { if (destination === 'wallet') setBuyerScreen('wallet'); else if (destination === 'gatherz') setBuyerScreen('gatherz'); else if (destination === 'business') void handleOpenBusinessSpace(); else if (destination === 'goodies') setBuyerScreen('goodies'); else if (destination === 'flyz') setBuyerScreen('flyz'); }} />;
      if (buyerScreen === 'walletRecentActivity') return <WalletActivityScreen key="recentWalletActivity" recent initialFilter={walletRecentReturn === 'walletRewards' ? 'points' : 'all'} onBack={() => setBuyerScreen(walletRecentReturn)} />;
      if (buyerScreen === 'walletHistory') return <WalletActivityScreen key="walletHistory" onBack={() => setBuyerScreen('walletSettings')} />;
      if (buyerScreen === 'walletActivityDetail' && walletActivity) return <WalletActivityDetail entry={walletActivity} onBack={() => setBuyerScreen('wallet')} />;
      if (buyerScreen === 'walletSettings') return <WalletSettingsScreen
          onHelpCenterPress={() => {
            setChatHelp(null); setSettingsFeedback(false); setSettingsDetailReturn('walletSettings');
            setSettingsDetail('help'); setBuyerScreen('settingsDetail');
          }}
          onBack={() => setBuyerScreen('wallet')} onPersonalInfoPress={() => setBuyerScreen('walletPersonalInfo')} onPaymentMethodsPress={() => setBuyerScreen('walletPaymentMethods')} onHistoryPress={() => setBuyerScreen('walletHistory')} onQRPress={(token) => { setWalletQrReturnScreen('walletSettings'); setWalletQrDisplayToken(token ?? null); setQrLaunchToken(null); setQrAutoScan(false); setQrKind('wallet_receive'); setBuyerScreen('qrIdentity'); }} />
      const openWalletMoneyRequest = (id: string) => { setWalletMoneyRequest(id); setBuyerScreen('walletMoneyRequest'); };
      if (buyerScreen === 'walletMoneyRequest' && walletMoneyRequest) return <WalletMoneyRequestScreen key={walletMoneyRequest} requestId={walletMoneyRequest} onBack={() => setBuyerScreen('walletNotifications')} />;
      if (buyerScreen === 'walletNotifications') return <WalletNotificationsScreen key={shoppingOwner?.userId} onBack={() => setBuyerScreen('wallet')}
        onAcceptRequest={openWalletMoneyRequest} onOpenRequestDetails={openWalletMoneyRequest} />;
      const openWalletQr = (scan: boolean, from: 'wallet' | 'walletContacts' | 'walletSend' = 'wallet') => {
        setWalletQrReturnScreen(from);
        setQrLaunchToken(null);
        setWalletQrDisplayToken(null);
        setQrAutoScan(scan);
        setQrKind('wallet_receive');
        setBuyerScreen('qrIdentity');
      };
      if (buyerScreen === 'walletRewards' || buyerScreen === 'walletInvitations') return <WalletRewardsScreen invitations={buyerScreen === 'walletInvitations'} onBack={() => setBuyerScreen('wallet')} onPointsActivity={() => openWalletActivity('walletRewards')} />;
      if (buyerScreen === 'walletFunding') return <WalletFundingScreen key={walletFunding} kind={walletFunding} onBack={() => setBuyerScreen('wallet')} />;
      if (buyerScreen === 'walletSend') return <WalletSendScreen onBack={() => setBuyerScreen('wallet')}
        onScan={() => openWalletQr(true, 'walletSend')} onPaste={() => openWalletQr(false, 'walletSend')} />;
      if (buyerScreen === 'walletRequest') return <QRIdentityScreen kind="wallet_receive" walletMode="request" onBack={() => setBuyerScreen('wallet')} />;
      if (buyerScreen === 'walletInsights') return <WalletInsightsScreen onBack={() => setBuyerScreen('wallet')} onActivity={() => openWalletActivity('walletInsights')} />;
      if (buyerScreen === 'walletContacts') return <WalletContactsScreen onBack={() => setBuyerScreen('wallet')}
        onScan={() => openWalletQr(true, 'walletContacts')} onOpenContact={person => {
          setPublicProfileReturn('walletContacts');
          setPublicBuyerProfile({ owner_user_id: person.id, display_name: person.name, avatar_url: person.avatar_url, wantiss_number: person.wantiss_number });
          setBuyerScreen('publicBuyerProfile');
        }} />;
      if (buyerScreen === 'wallet') return <WalletHomeScreen
        onActivityPress={entry => { setWalletActivity(entry); setBuyerScreen('walletActivityDetail'); }}
        onRecentActivityPress={() => openWalletActivity('wallet')}
        onBack={() => {
          if (walletOpenedFromBusiness.current) {
            walletOpenedFromBusiness.current = false;
            setAppMode('vendor');
            setBuyerScreen('home');
          } else setBuyerScreen(quickMenuReturnScreen);
          setQuickMenuReturnScreen('me');
        }}
        onMePress={() => setBuyerScreen('walletSettings')}
        onFundingPress={kind => { setWalletFunding(kind); setBuyerScreen('walletFunding'); }}
        onContactsPress={() => setBuyerScreen('walletContacts')}
        onInsightsPress={() => setBuyerScreen('walletInsights')}
        onUsePoints={() => setBuyerScreen('walletRewards')}
        onInvite={() => setBuyerScreen('walletInvitations')}
        onExplorePoints={() => { setFrenziesReturn('wallet'); setBuyerScreen('frenzies'); }}
        onNotificationsPress={() => setBuyerScreen('walletNotifications')} inbox={inbox}
        onQuickMenuAction={action => openSettingsOrQrQuickMenu(action, 'wallet')}
        onSendPress={() => setBuyerScreen('walletSend')} onRequestPress={() => setBuyerScreen('walletRequest')}
        onQRPress={() => openWalletQr(false)} onScanPress={() => openWalletQr(true)} />;
      if (buyerScreen === 'settings') return <SettingsScreen
        inbox={inbox}
        onQuickMenuAction={action=>openSettingsOrQrQuickMenu(action,'settings')}
        onBack={() => setBuyerScreen('me')}
        onOpen={(target) => {
          if (target === 'accountSecurity') setBuyerScreen('accountSecurity');
          else if (target === 'addresses') {setAddressReturnScreen('settings');setBuyerScreen('addresses');}
          else if (target === 'personalInformation') setBuyerScreen('personalInformation');
          else if (target === 'privacy') { setPrivacyReturnScreen('settings'); setBuyerScreen('profilePrivacy'); }
          else { setSettingsDetailReturn('settings'); setSettingsDetail(target); setBuyerScreen('settingsDetail'); }
        }}
        onSwitchAccount={async (destination: 'vendor' | 'buyer') => {
          if (destination === 'vendor') {
            try {
              const { data: modes, error } = await supabase.rpc('get_my_account_modes');
              if (error) throw error;
              if (modes?.business !== true) {
                Alert.alert('Business Space unavailable', 'This logged-in Wantiss account does not have Business Space access yet. Register B&P 2P for this same email first.');
                return;
              }
              setAppMode('vendor');
              setBuyerScreen('home');
            } catch (error) {
              Alert.alert('Could not open Business Space', error instanceof Error ? error.message : 'Please try again.');
            }
            return;
          }
          const { error } = await signOutAccount();
          if (error) { Alert.alert('Could not switch account', error.message); return; }
          setAuthenticated(false);
          setAppMode('buyer');
          setAuthInitialMode('buyer');
          setScreen('auth');
          setBuyerScreen('home');
        }}
        onLogOut={async () => { const { error } = await signOutAccount(); if (error) { Alert.alert('Could not log out', error.message); return; } setAuthenticated(false); setAppMode('buyer'); setScreen('auth'); setBuyerScreen('home'); }}
      />;
      if (buyerScreen === 'accountSecurity') return <AccountSecurityScreen onBack={() => setBuyerScreen('settings')} />;
      if (buyerScreen === 'addresses') return <AddressesScreen backLabel={addressReturnScreen==='me'?'Back to Me':'Back to Settings'} onBack={() => setBuyerScreen(addressReturnScreen)} />;
      if (buyerScreen === 'personalInformation') return <PersonalInformationScreen onBack={() => setBuyerScreen('settings')} />;
      if (buyerScreen === 'settingsDetail') return <SettingsDetailScreen shopMessaging={shopMessagingScope?shopMessaging:undefined} screen={chatHelp?'help':settingsDetail} initialSubject={chatHelp==='feedback'?'Messaging feedback':chatHelp==='help'?'Messaging — ':settingsFeedback?'Wantiss feedback':settingsDetailReturn==='walletSettings'?'Wallet':settingsDetailReturn==='home'?directorySupportSubject:undefined} onBack={() => {setBuyerScreen(chatHelp?'messages':settingsDetailReturn);setChatHelp(null);setSettingsFeedback(false);setDirectorySupportSubject(undefined);setSettingsDetailReturn('settings');}} />;
      // Home and Me share one scoped preview owner. Only the active body is mounted.
      const renderMe=buyerScreen==='me'?(dock:MeDockProps)=>{const MeScreen=require('./src/screens/Main/mainMeScreen').default;const ProfileEntry=require('./src/screens/Main/profilePreview/MeProfilePreviewEntry').default as typeof import('./src/screens/Main/profilePreview/MeProfilePreviewEntry').default;return <ProfileEntry key={shoppingOwner?.key} onHome={dock.onHomePress} memberUserId={shoppingOwner?.userId} memberQrNavigation={buyerQrNavigation}>{(open,openMembership)=><MeScreen {...dock} onAvatarPress={open} onNamePress={open} onMembershipPress={openMembership} onMemberCenterPress={openMembership} onQRPress={()=>{setQrLaunchToken(null);setQrAutoScan(false);setQrKind('buyer_identity');setBuyerScreen('qrIdentity');}} onWalletPress={()=>setBuyerScreen('wallet')} onSettingsPress={()=>setBuyerScreen('settings')} onAddressPress={()=>{setAddressReturnScreen('me');setBuyerScreen('addresses');}} onBusinessSpacePress={()=>handleOpenBusinessSpace()}/>}</ProfileEntry>;}:undefined;
      const HomeScreen = require('./src/screens/Main/mainHomeScreen').default;
      return <PreviewShopMessagingContext.Provider value={shopMessagingScope?shopMessaging:undefined}><HomeScreen renderMe={renderMe} generalLink={pendingGeneralLink} onGeneralLinkHandled={()=>setPendingGeneralLink(undefined)} onFootprintsFeatureLaunch={beginFootprintsFeature} resumeFootprints={footprintsReturn?.stage==='resume'&&footprintsReturn.scope===footprintsScope} onFootprintsResumed={()=>setFootprintsReturn(null)} onDirectoryAction={(action:import('./src/screens/Main/home/GeneralFollowedShopsWorkspace').FavsDirectoryAction)=>{if(action==='activity'||action==='wallet'){setQuickMenuReturnScreen('home');setBuyerScreen(action==='wallet'?'wallet':'universalActivity');}else if(action==='messages'||action==='notifications'){setMessageHubInitialTab(action);setBuyerScreen('messageHub');}else if(action==='help'||action==='feedback'){setChatHelp(null);setSettingsFeedback(false);setDirectorySupportSubject(action==='feedback'?'General shopping feedback':'General shopping help');setSettingsDetailReturn('home');setSettingsDetail('help');setBuyerScreen('settingsDetail');}else if(action==='business'){void handleOpenBusinessSpace('home');}}} onMainHomePress={()=>setBuyerScreen('home')} goodiesEntryOwner={shoppingOwner?.userId} addressBookOwner={shoppingOwner?.userId??null} goodiesEntryScope={shoppingOwner?.key} loginMarket={shopping.market} onMarketConfirmed={shopping.confirm} onMarketRetry={shopping.retry} onMessagesPress={() => {setMessageHubInitialTab('messages');setBuyerScreen('messageHub');}} onMePress={() => setBuyerScreen('me')} onFrenziesPress={() => setBuyerScreen('frenzies')} onFlyzPress={() => setBuyerScreen('flyz')} onKonsolissPress={() => { setKonsolissVisitId(id => id + 1); setBuyerScreen('konsoliss'); }} onGoodiesPress={() => { setGoodiesInitialRoute(undefined);setGoodiesDiscoveryIntent(undefined); setBuyerScreen('goodies'); }} onGoodiesHistoryPress={()=>{setGoodiesDiscoveryIntent(undefined);setGoodiesInitialRoute('orders');setBuyerScreen('goodies');}} onGoodiesDiscoveryPress={(intent:GoodiesDiscoveryIntent)=>{setGoodiesInitialRoute(undefined);setGoodiesDiscoveryIntent(intent);setBuyerScreen('goodies');}} onWoulibPress={() => setBuyerScreen('woulib')} onStayzPress={() => { setStayzPropertyId(undefined); setBuyerScreen('stayz'); }} onStayzDiscoveryPress={(id: string) => { setStayzPropertyId(id); setBuyerScreen('stayz'); }} onGlowzPress={() => setBuyerScreen('glowz')} onPrezoPress={() => setBuyerScreen('prezo')} onGatherzPress={() => setBuyerScreen('gatherz')} onArtsLitsPress={() => setBuyerScreen('artsLits')} onHabitaPress={() => setBuyerScreen('habita')} onBidzPress={() => setBuyerScreen('bidz')} onServicesPress={() => setBuyerScreen('services')} onRidezaPress={() => setBuyerScreen('rideza')} /></PreviewShopMessagingContext.Provider>;
    } catch (error) { return <AppError title="Home could not load" error={error} />; }
  }
  if (screen === 'forgot') return <ForgotPasswordScreen onBack={() => setScreen('auth')} onSignIn={() => setScreen('auth')} onSendResetLink={async email => { const redirectTo = Linking.createURL('reset-password'); const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo }); if (error) throw error; }} />;
  if (screen === 'reset') return <ResetPasswordScreen onBack={() => setScreen('auth')} onSignIn={() => setScreen('auth')} onUpdatePassword={async password => { const { error } = await supabase.auth.updateUser({ password }); if (error) throw error; const { error: signOutError } = await signOutAccount(); if (signOutError) throw signOutError; setScreen('auth'); }} />;
  return <AuthScreen initialMode={authInitialMode} onGooglePressed={async (requestedMode, registering) => {
    if (!await signInWithGoogle(supabase.auth, WebBrowser.openAuthSessionAsync, Linking.createURL('auth-callback'))) return;
    try {
      if (registering) {
        const { error: modeError } = await supabase.rpc('register_my_account_mode', { p_mode: requestedMode });
        if (modeError) throw new Error('Your selected account mode could not be registered. Please try again.');
      }
      await completeLogin(requestedMode);
    } catch (error) {
      await supabase.auth.signOut({ scope: 'local' });
      throw error;
    }
  }} onSignInPressed={async (email, password, requestedMode) => { const { error } = await withAuthRequestTimeout(supabase.auth.signInWithPassword({ email, password }), 'Signing in'); if (error) throw error; try { await completeLogin(requestedMode); } catch (routingError) { await supabase.auth.signOut({ scope: 'local' }); throw routingError; } }} onForgotPasswordPressed={async email => { const redirectTo = Linking.createURL('reset-password'); const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo }); if (error) throw error; }} onForgotPasswordScreenPressed={() => setScreen('forgot')} onSignUpPressed={async (email, password, role, fullName, businessName) => {
    const wantsBusiness = ['vendor', 'business', 'seller', 'merchant'].includes(String(role).trim().toLowerCase());
    const requestedMode = wantsBusiness ? 'business' : 'buyer';
    const openRegisteredAccount = async () => {
      if (wantsBusiness && businessName.trim()) {
        // Account registration has already succeeded. A failed application
        // request can be retried from Business Space after entering the account.
        await withAuthRequestTimeout(supabase.rpc('submit_business_application', { p_business_name: businessName.trim() }), 'Saving your business application').catch(() => undefined);
      }
      await completeLogin(requestedMode);
    };
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { data: { role: 'buyer', signup_mode: wantsBusiness ? 'business' : 'buyer', full_name: fullName || null, business_name: businessName || null } },
    });
    if (error) {
      const duplicate = /already registered|already exists|user already registered/i.test(error.message);
      if (!duplicate) throw error;

      // Same email means the same Wantiss identity. Authenticate the existing identity,
      // then explicitly activate only the selected mode using a server-checked RPC.
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        throw new Error('This email already has a Wantiss account. Enter its existing password to register the selected mode, or sign in first.');
      }
      const { error: modeError } = await supabase.rpc('register_my_account_mode', { p_mode: requestedMode });
      if (modeError) throw modeError;
      await openRegisteredAccount();
      return wantsBusiness
        ? 'B&P 2P mode is now registered for your existing Wantiss account. Continue in Business Space to complete the business access steps.'
        : 'Buyer mode is now registered for your existing Wantiss account.';
    }
    if (!data.user) throw new Error('Supabase did not return an account. Please try again.');
    // With email-enumeration protection enabled, Supabase may mask a duplicate email
    // as a user with no identities instead of returning an "already registered" error.
    if (!data.session && Array.isArray(data.user.identities) && data.user.identities.length === 0) {
      const { error: signInError } = await supabase.auth.signInWithPassword({ email, password });
      if (signInError) {
        throw new Error('This email may already have a Wantiss account. Enter its existing password to register the selected mode, or sign in first.');
      }
      const { error: modeError } = await supabase.rpc('register_my_account_mode', { p_mode: requestedMode });
      if (modeError) throw modeError;
      await openRegisteredAccount();
      return wantsBusiness
        ? 'B&P 2P mode is now registered for your existing Wantiss account. Continue in Business Space to complete the business access steps.'
        : 'Buyer mode is now registered for your existing Wantiss account.';
    }
    if (data.session) {
      await openRegisteredAccount();
      return wantsBusiness
        ? 'Your B&P 2P registration is ready. Continue to Business Space to complete the business access steps.'
        : 'Your Buyer registration is ready.';
    }
    return wantsBusiness
      ? 'B&P 2P registration started. Check your email to confirm your account, then sign in with B&P 2P selected.'
      : 'Buyer registration started. Check your email to confirm your account, then sign in with Buyer selected.';
  }} />;
  };
  const route=renderRoute();
  useLayoutEffect(()=>{
    hostBack.current=()=>{
      if(!authReady)return false;
      // Use exactly the same callback as the visible screen's own back button.
      // The Frenzies layer is just a decorative wrapper around its screen.
      let target=route;
      if(target?.type===FrenziesChallengeLayer){
        const child=(target.props as {children?:React.ReactNode}).children;
        target=React.isValidElement(child)?child:null;
      }
      if(target){
        const props=target.props as {onBack?:()=>void;onExit?:()=>void;onExitRequested?:()=>void};
        const back=props.onBack??props.onExit??props.onExitRequested;
        if(typeof back==='function'){back();return true;}
      }
      if(authenticated&&appMode==='buyer'&&buyerScreen==='me'){setBuyerScreen('home');return true;}
      return false;
    };
    return()=>{hostBack.current=()=>false;};
  });
  return route;
}

function AppLoading(){
  const {dark}=useMainAppearance();
  return <View style={{flex:1,alignItems:'center',justifyContent:'center',backgroundColor:dark?MAIN_DARK.background:'#fff'}}><ActivityIndicator color={dark?MAIN_DARK.accent:'#AB326D'} accessibilityLabel="Loading Wantiss"/></View>;
}

function AppRecovery({retry}:{retry:()=>void}){
  const {dark}=useMainAppearance();
  return <View style={{flex:1,alignItems:'center',justifyContent:'center',padding:24,backgroundColor:dark?MAIN_DARK.background:'#fff',gap:14}}>
    <Text style={{fontSize:16,color:dark?MAIN_DARK.ink:'#28232B',textAlign:'center'}}>Wantiss could not display this screen.</Text>
    <Pressable accessibilityRole="button" onPress={retry} style={{padding:12}}><Text style={{color:dark?MAIN_DARK.accent:'#AB326D',fontSize:15}}>Try again</Text></Pressable>
  </View>;
}

function AndroidNavigationSafeArea({ children, authenticated }: { children: React.ReactNode; authenticated: boolean }) {
  const { bottom } = useSafeAreaInsets();
  const { dark } = useMainAppearance();
  const darkNavigation = authenticated && dark;
  const isAndroid = Platform.OS === 'android';
  useEffect(() => {
    if (isAndroid) NavigationBar.setStyle(darkNavigation ? 'light' : 'dark');
  }, [darkNavigation, isAndroid]);
  return <View style={{ flex: 1, backgroundColor: darkNavigation ? MAIN_DARK.background : '#FFFFFF', paddingBottom: isAndroid ? bottom : 0 }}>{children}</View>;
}

// The global challenge banner uses static DEMO_CHALLENGES, not authenticated notifications.
// Keep its original design available only for an explicit internal development preview.
const GLOBAL_DEMO_CHALLENGE_PREVIEW = __DEV__ && process.env.EXPO_PUBLIC_WANTISS_INTERNAL_FRENZIES_CHALLENGE_PREVIEW === '1';

export default function App() {
  const [showChallenge, setShowChallenge] = useState(true);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [isVendorMode, setIsVendorMode] = useState(false);
  const challengePress = React.useRef<() => void>(() => {});
  const challengeDismiss = React.useRef<() => void>(() => setShowChallenge(false));
  const registerAuthenticated = React.useCallback((value: boolean) => { setIsAuthenticated(value); }, []);
  const registerVendorMode = React.useCallback((value: boolean) => { setIsVendorMode(value); }, []);
  const registerChallengePress = React.useCallback((fn: () => void) => { challengePress.current = fn; }, []);
  const registerChallengeDismiss = React.useCallback((fn: () => void) => { challengeDismiss.current = fn; }, []);
  const [buyerScreen, setBuyerScreen] = useState<BuyerScreen>('home');
  const registerBuyerScreen = React.useCallback((value: BuyerScreen) => { setBuyerScreen(value); }, []);
  return <GestureHandlerRootView style={{ flex: 1 }}><SafeAreaProvider><ManagedAccountCopyProvider><AndroidNavigationSafeArea authenticated={isAuthenticated}><Sentry.ErrorBoundary fallback={({resetError})=><AppRecovery retry={resetError}/>}><AppContent registerChallengePress={registerChallengePress} registerChallengeDismiss={registerChallengeDismiss} registerAuthenticated={registerAuthenticated} registerVendorMode={registerVendorMode} registerBuyerScreen={registerBuyerScreen} /></Sentry.ErrorBoundary>{GLOBAL_DEMO_CHALLENGE_PREVIEW && isAuthenticated && !isVendorMode && showChallenge && buyerScreen !== 'frenziesChallengeStatus' && buyerScreen !== 'frenziesChallengeReady' && <ChallengePlaceholder count={DEMO_CHALLENGES.length} onPress={() => challengePress.current()} onDismiss={() => { setShowChallenge(false); challengeDismiss.current(); }} />}</AndroidNavigationSafeArea></ManagedAccountCopyProvider></SafeAreaProvider></GestureHandlerRootView>;
}
