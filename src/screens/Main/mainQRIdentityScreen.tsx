import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import { walletPhotoUrl } from '../../lib/walletPhoto';
import { WalletQRContent } from '../Wallet/WalletQRContent';
import { useFeatureAppearance, useMainAppearance } from '../../shared/appearance/useAppearance';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import { CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as ExpoLinking from 'expo-linking';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { getBuyerProfileQr, memberProfileLink } from '../../lib/memberProfileLink';
import { MAIN_DARK } from '../../shared/appearance/mainStyles';
import { StatusBar } from 'expo-status-bar';
import {helpPayIdFromLink} from '../../features/Goodies/helpPayApi';

import {QUICK_MENU_DOT_SIZES} from '../../shared/quickMenu/FloatingQuickMenuButton';
import type {QuickMenuAction, QuickMenuInbox} from '../../shared/quickMenu/menuContract';
import {PreviewChatQuickMenu} from './home/discovery/PreviewChatQuickMenu';

type QRKind = 'buyer_identity' | 'wallet_receive' | 'vendor_shop';
type Props = {
  kind: QRKind;
  onBack: () => void;
  businessId?: string;
  onOpenShop?: (vendorId: string, shopName: string) => void;
  onOpenWallet?: (token: string, recipient: any) => void;
  onOpenHelpPay?: (id:string) => void;
  autoScan?: boolean;
  walletMode?: 'send' | 'paste' | 'request';
  onOpenBuyer?: (recipient?: any) => void;
  onPrivacyPress?: () => void;
  onQuickMenuAction?: (action: Exclude<QuickMenuAction, 'dark'>) => void;
  inbox?: QuickMenuInbox;
  initialToken?: string | null;
  displayToken?: string | null;
};
const DEFAULT_AVATAR='https://raw.githubusercontent.com/momojdy/tiss_icons_assets/refs/heads/main/MainDefaultAvatar.PNG';
const THEMES = {
  buyer_identity: { title: 'My Wantiss ID', subtitle: 'Scan to connect on Wantiss', color: '#BF008E', pale: '#FFFFFF' },
  wallet_receive: { title: 'Add me', subtitle: '', color: '#438C53', pale: '#EFF8EF' },
  vendor_shop: { title: 'Your shop QR', subtitle: 'Let customers open your public shop', color: '#397BC6', pale: '#EEF5FF' },
};
export default function QRIdentityScreen({ kind, onBack, businessId, onOpenShop, onOpenWallet, onOpenHelpPay, autoScan=false, walletMode, onOpenBuyer, onPrivacyPress, onQuickMenuAction, inbox, initialToken, displayToken }: Props) {
  const accountCopy = useManagedAccountCopy("dictionary.account.social.mainqridentityscreen");

  const { dark } = useMainAppearance();
  const { dark: walletDark } = useFeatureAppearance('wallet');
  const isWallet = kind === 'wallet_receive';
  const darkWallet = isWallet && walletDark;
  const styles = identityStyles;
  const theme = THEMES[kind];
  const darkBuyer = kind === 'buyer_identity' && dark;
  const buyerActionColor = darkBuyer ? MAIN_DARK.ink : '#28232A';
  const insets = useSafeAreaInsets();
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [record, setRecord] = useState<any>(null);
  const [busy, setBusy] = useState(true);
  const [profileName,setProfileName]=useState('');
  const [profileAvatar,setProfileAvatar]=useState<string|null>(null);
  const [resolved, setResolved] = useState<any>(null);
  const [resolving, setResolving] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [libraryBusy, setLibraryBusy] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const resolveLock = useRef(false);
  const [walletScanner, setWalletScanner] = useState(autoScan);
  const cameraPrompted = useRef(false);

  const enableWalletCamera = useCallback(async () => {
    try {
      const permission = await requestCameraPermission();
      if (!permission.granted && !permission.canAskAgain) {
        Alert.alert('Camera access is off', 'Allow camera access in settings, or upload a QR from your library.', [
          { text: 'Cancel', style: 'cancel' }, { text: 'Open settings', onPress: () => { void Linking.openSettings(); } },
        ]);
      }
    } catch {
      Alert.alert('Camera unavailable', 'You can still upload a QR from your library.');
    }
  }, [requestCameraPermission]);

  useEffect(() => {
    if (!isWallet || !walletScanner || cameraPrompted.current || cameraPermission?.granted) return;
    cameraPrompted.current = true;
    void enableWalletCamera();
  }, [isWallet, walletScanner, cameraPermission?.granted, enableWalletCamera]);

  const issue = useCallback(async (refresh = false) => {
    setBusy(true);
    setRecord(null);
    try {
      let result: any;
      if (kind === 'wallet_receive') {
        const { data: summary, error: summaryError } = await supabase.rpc('get_my_wallet_summary');
        if (summaryError) throw summaryError;
        const id = summary?.wallet_id as string | undefined;
        if (!id) throw new Error('Your wallet is not ready yet.');
        const { data, error } = await supabase.rpc('get_my_wallet_receive_qr', { p_wallet_id: id });
        if (error) throw error;
        result = data;
      } else if (kind === 'buyer_identity') {
        result = await getBuyerProfileQr(undefined, refresh);
      } else {
        const { data, error } = await supabase.rpc('issue_qr_identity', {
          p_qr_type: kind,
          p_business_id: businessId,
        });
        if (error) throw error;
        result = data;
      }
      setRecord(result);
    } catch (error) {
      const details = typeof error === 'object' && error !== null && 'message' in error && typeof (error as { message?: unknown }).message === 'string' ? (error as { message: string }).message : error instanceof Error ? error.message : String(error ?? 'Unknown error');
      if (kind !== 'wallet_receive') {
        console.error('[QRIdentityScreen] QR issuance failed', { kind, details, error });
        Alert.alert('Could not create QR', details || 'Please try again.');
      }
    } finally { setBusy(false); }
  }, [kind, businessId]);

  const hasWalletCode = isWallet && Boolean(record?.token || displayToken);
  useEffect(() => {
    if (isWallet) return;
    if (initialToken) { setBusy(false); return; }
    void issue();
  }, [issue, initialToken, isWallet]);
  useEffect(() => {
    if (isWallet && !walletScanner && walletMode !== 'paste' && !hasWalletCode) void issue();
  }, [issue, isWallet, walletScanner, hasWalletCode, walletMode]);
  useEffect(() => {
    if (kind === 'vendor_shop') return;
    let active = true;
    void (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data } = await supabase.from('profiles').select('full_name,avatar_url').eq('id', auth.user.id).maybeSingle();
      if (active) {setProfileName(data?.full_name?.trim() || (typeof auth.user.user_metadata?.full_name === 'string' ? auth.user.user_metadata.full_name.trim() : '') || 'Wantiss member');setProfileAvatar(isWallet ? walletPhotoUrl(data?.avatar_url, auth.user.user_metadata?.wallet_hidden_avatar_url) : data?.avatar_url || null);}
    })().catch(() => undefined);
    return () => { active = false; };
  }, [kind, isWallet]);

  const chooseQRFromLibrary = async () => {
    let scanStage = 'starting';
    try {
      scanStage = 'requesting photo permission';
      if (typeof ImagePicker.requestMediaLibraryPermissionsAsync !== 'function') throw new Error('Photo permission API is unavailable in this app runtime.');
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Photo library permission', 'Allow Wantiss to access your photos so you can choose a QR code image.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Open settings', onPress: () => { void Linking.openSettings(); } }]);
        return;
      }
      scanStage = 'opening photo library';
      if (typeof ImagePicker.launchImageLibraryAsync !== 'function') throw new Error('Photo library API is unavailable in this app runtime.');
      const picked = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: false, quality: 1 });
      if (picked.canceled || !picked.assets?.[0]?.uri) return;
      setLibraryBusy(true);
      scanStage = 'decoding QR from selected image';
      if (typeof scanFromURLAsync !== 'function') throw new Error('This Expo Camera runtime does not provide QR scanning from saved images. Use the live scanner, or update the app build with an image QR decoder.');
      const results = await scanFromURLAsync(picked.assets[0].uri, ['qr']);
      scanStage = 'reading QR result';
      const scanned = Array.isArray(results) ? results.find((item: any) => typeof item?.data === 'string' && item.data.length > 0) : null;
      if (!scanned) { Alert.alert('No QR code found', 'Choose an image that clearly shows a Wantiss QR code.'); return; }
      await resolve(scanned.data);
    } catch (error) {
      const details = error instanceof Error ? error.message : error && typeof error === 'object' && 'message' in error && typeof (error as { message?: unknown }).message === 'string' ? (error as { message: string }).message : String(error ?? 'Unknown error');
      console.error('[QRIdentityScreen] Could not read QR image', { stage: scanStage, details, error });
      Alert.alert('Could not read QR image', 'Try a clearer image, or use the camera scanner.');
    } finally { setLibraryBusy(false); }
  };

  const revoke = () => {
    if (!record?.id) return;
    Alert.alert('Deactivate this QR?', 'Anyone using this QR link will no longer be able to open its destination.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Revoke', style: 'destructive', onPress: () => { void (async () => {
        try {
          const { error } = await supabase.rpc('revoke_qr_identity', { p_record_id: record.id });
          if (error) throw error;
          setRecord(null);
          Alert.alert('QR deactivated', 'Create a new QR whenever you are ready.');
        } catch (error) { Alert.alert('Could not revoke QR', error instanceof Error ? error.message : 'Please try again.'); }
      })(); } },
    ]);
  };

  const resolve = async (scannedValue: string) => {
    if (resolveLock.current || resolving) return;
    resolveLock.current = true;
    const raw = scannedValue.trim();
    const helpPayId=helpPayIdFromLink(raw);
    if (helpPayId && (walletMode === 'send' || walletMode === 'paste')) {
      resolveLock.current = false;
      Alert.alert('Wallet link required', 'Use the recipient’s Wantiss Wallet QR or link.');
      return;
    }
    if(helpPayId){setCameraOpen(false);resolveLock.current=false;
      if(onOpenHelpPay)onOpenHelpPay(helpPayId);else Alert.alert('Open Help Pay','Open the Wallet to pay this Goodies request.');
      return;
    }
    let token = raw;
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(raw)) {
      const parsed = ExpoLinking.parse(raw);
      const scheme = (parsed.scheme ?? '').toLowerCase();
      const host = (parsed.hostname ?? '').toLowerCase();
      const path = (parsed.path ?? '').split('/').filter(Boolean).join('/').toLowerCase();
      if (scheme !== 'wantiss' || host !== 'qr' || path !== '') {
        resolveLock.current = false;
        Alert.alert('Wantiss link only', 'For your safety, Wantiss can only open QR links created by Wantiss. Scan a Wantiss QR code or paste its token.');
        return;
      }
      token = typeof parsed.queryParams?.token === 'string' ? parsed.queryParams.token : '';
    } else if (raw.includes('?') || raw.includes('/') || raw.includes('\\')) {
      resolveLock.current = false;
      Alert.alert('Paste a Wantiss token', 'Use a Wantiss QR link or paste the QR token itself. Other links are not accepted.');
      return;
    }
    if (!/^[A-Za-z0-9_-]{32,256}$/.test(token)) { resolveLock.current = false; Alert.alert('Wantiss QR not recognized', 'This Wantiss QR token is incomplete or invalid.'); return; }
    setCameraOpen(false);
    setResolving(true);
    try {
      const { data, error } = await supabase.rpc('resolve_qr_identity', { p_token: token });
      if (error) throw error;
      if (!data?.valid) throw new Error('This QR is invalid, expired, or revoked.');
      if ((walletMode === 'send' || walletMode === 'paste') && data.destination !== 'wallet-receive' && data.qr_type !== 'wallet_receive') {
        Alert.alert('Wallet QR required', 'Use the recipient’s Wantiss Wallet QR or link.');
        return;
      }
      const destination = { ...data, token };
      setResolved(destination);
      if (data.is_self === true) {
        Alert.alert('This is your own Wantiss QR', data.qr_type === 'wallet_receive' ? 'This QR belongs to your wallet. You can share it, but you cannot send money to yourself.' : 'This is your profile QR. Other people who scan it will see your public profile.');
        return;
      }
      if (data.destination === 'vendor-shop') onOpenShop?.(data.vendor_id, data.shop_name);
      if (data.destination === 'wallet-receive' || data.qr_type === 'wallet_receive') { if (onOpenWallet) onOpenWallet(token, { ...data, destination: 'wallet-receive' }); else Alert.alert('Wallet destination unavailable', 'Return to your Wantiss wallet and scan the QR again.'); }
      if (data.destination === 'buyer-profile') onOpenBuyer?.(data);
    } catch (error) { Alert.alert('QR not recognized', error instanceof Error ? error.message : 'Please try another QR.'); }
    finally { setResolving(false); resolveLock.current = false; }
  };

  useEffect(() => {
    if (!isWallet && initialToken && !resolved) void resolve(initialToken);
  }, [initialToken]);

  if (isWallet) {
    return (
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <StatusBar style={darkWallet ? 'light' : 'dark'} />
        <WalletQRContent name={profileName} avatar={profileAvatar} token={record?.token ?? displayToken}
          mode={walletMode} loading={busy} retry={() => { void issue(); }} scanning={walletScanner}
          openScanner={() => setWalletScanner(true)} openCode={() => setWalletScanner(false)}
          onBack={() => walletScanner && !autoScan ? setWalletScanner(false) : onBack()}
          cameraGranted={cameraPermission?.granted === true} enableCamera={() => { void enableWalletCamera(); }}
          upload={() => { void chooseQRFromLibrary(); }} onRead={value => { void resolve(value); }}
          reading={libraryBusy || resolving} />
      </KeyboardAvoidingView>
    );
  }

  return <KeyboardAvoidingView testID="wantiss-qr-screen" style={[styles.page, darkBuyer && styles.darkPage]} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={insets.top}>
    {kind === 'buyer_identity' ? <StatusBar style={darkBuyer ? 'light' : 'dark'} /> : null}
    <View style={[styles.header, darkBuyer && styles.darkHeader, { paddingTop: insets.top, height: 100 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_76900f1bfd16", "Back")} onPress={onBack} style={[styles.back, kind === 'buyer_identity' ? styles.buyerBack : styles.walletBack]}>
        <Ionicons name="chevron-back" size={23} color={darkBuyer ? MAIN_DARK.accent : "#c2007A"} />
      </Pressable>
      {kind === 'buyer_identity' && !initialToken && onQuickMenuAction ? (
        <Pressable testID="buyer-qr-quick-menu" accessibilityRole="button" accessibilityLabel={accountCopy("copy_5d1aa9dacb38", "Open Wantiss quick menu")}
          onPress={() => setQuickMenuOpen(true)} style={styles.quickMenuButton}>
          {QUICK_MENU_DOT_SIZES.map(size => <View key={size} style={{ width: size, height: size, borderRadius: size / 2,
            backgroundColor: darkBuyer ? MAIN_DARK.accent : theme.color }} />)}
        </Pressable>
      ) : null}
    </View>
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <View style={[styles.hero, kind === 'buyer_identity' ? styles.buyerHero : { backgroundColor: theme.pale, borderColor: theme.color }, darkBuyer && styles.darkPage]}>
        {!initialToken && kind !== 'buyer_identity' ? <Text style={[styles.eyebrow, { color: theme.color }]}>{accountCopy("copy_6308b929bf0f", "PUBLIC SHOP")}</Text> : null}
        {kind !== 'buyer_identity' ? <Text style={styles.title}>{theme.title}</Text> : null}
        {!initialToken && kind !== 'buyer_identity' && theme.subtitle ? <Text style={styles.subtitle}>{theme.subtitle}</Text> : null}
        {kind==='buyer_identity'&&!initialToken?<View style={styles.buyerIdentity}><Image source={{uri:profileAvatar||DEFAULT_AVATAR}} style={[styles.buyerAvatar, darkBuyer && styles.darkAvatar]}/><Text style={[styles.buyerName, darkBuyer && styles.darkText]}>{profileName||'Wantiss member'}</Text></View>:null}
        <View testID="wantiss-qr-frame" style={styles.qrFrame}>
          {busy || (Boolean(initialToken) && resolving && !resolved) ? <View style={styles.qrLoading}><ActivityIndicator size="large" color={theme.color} /><Text style={[styles.qrLoadingText, { color: theme.color }]}>{initialToken ? accountCopy("copy_9fb5604a13d3", "Opening secure Wantiss QR…") : accountCopy("copy_80fd26c8521a", "Preparing your secure Wantiss QR…")}</Text></View> : initialToken ? <Text style={styles.recipientName}>{resolved?.display_name ?? resolved?.shop_name ?? 'Opening Wantiss…'}</Text> : (record?.token ?? displayToken) ? <QRCode value={`wantiss://qr?token=${record?.token ?? displayToken}`} size={210} color={theme.color} backgroundColor="#FFFFFF" /> : <View style={styles.qrLoading}><MaterialCommunityIcons name="qrcode-remove" size={38} color={theme.color} /><Text style={styles.qrLoadingText}>{accountCopy("copy_bee302341401", "Your QR is not available yet. Try refreshing.")}</Text></View>}
        </View>
        {kind === 'buyer_identity' ? (initialToken ? null : <>
          <Text style={[styles.buyerHint, darkBuyer && styles.darkMuted]}>{accountCopy("copy_cd9f246f5da3", "Scan this QR code to add me on Wantiss")}</Text>
          <View style={styles.buyerActions}>
            <Pressable style={styles.buyerAction} onPress={() => { const token=record?.token??displayToken;if(!token)return;void Share.share({title:'My Wantiss ID',message:`Connect with me on Wantiss: ${memberProfileLink(token)}`}); }}><Ionicons name="link-outline" size={25} color={buyerActionColor}/><Text style={[styles.buyerActionLabel, darkBuyer && styles.darkText]}>{accountCopy("copy_29887a5ff984", "Share")}</Text></Pressable>
            <Pressable style={styles.buyerAction} disabled={libraryBusy} onPress={()=>{void chooseQRFromLibrary();}}><Ionicons name="download-outline" size={25} color={buyerActionColor}/><Text style={[styles.buyerActionLabel, darkBuyer && styles.darkText]}>{libraryBusy?accountCopy("copy_874bfa5bedd7", "Reading…"):accountCopy("copy_8ac4424628cb", "Upload QR")}</Text></Pressable>
            <Pressable style={styles.buyerAction} onPress={()=>{if(cameraPermission?.granted)setCameraOpen(true);else void requestCameraPermission().then(p=>{if(p.granted)setCameraOpen(true);});}}><Ionicons name="scan-outline" size={25} color={buyerActionColor}/><Text style={[styles.buyerActionLabel, darkBuyer && styles.darkText]}>{accountCopy("copy_ea1c510d1ddb", "Scan")}</Text></Pressable>
          </View>
          {cameraOpen ? <View style={styles.buyerCamera}>{cameraPermission?.granted?<CameraView style={styles.camera} facing="back" barcodeScannerSettings={{barcodeTypes:['qr']}} onBarcodeScanned={({data})=>{void resolve(data);}}/>:<Text style={[styles.muted, darkBuyer && styles.darkMuted]}>{accountCopy("copy_d98fec7b61ca", "Allow camera access to scan.")}</Text>}<Pressable onPress={()=>setCameraOpen(false)} style={styles.buyerClose}><Text style={[styles.buyerActionLabel, darkBuyer && styles.darkText]}>{accountCopy("copy_929d4aafa630", "Close scanner")}</Text></Pressable></View>:null}
          <Pressable onPress={()=>Alert.alert('Refresh Wantiss QR?','Your previous QR and shared profile links will stop working.',[{text:'Cancel',style:'cancel'},{text:'Refresh',onPress:()=>{void issue(true);}}])} style={styles.buyerRefresh}><Text style={[styles.buyerRefreshText, darkBuyer && styles.darkMuted]}>{accountCopy("copy_41da1f72ec44", "Refresh QR")}</Text></Pressable>
        </>) : <Text style={styles.caption}>{accountCopy("copy_1a1e78f79e1b", "Customers scan this blue QR to find your public shop.")}</Text>}
        {record?.id && !initialToken && kind !== 'buyer_identity' ? <Pressable style={styles.revokeButton} onPress={revoke}><Text style={styles.revokeText}>{accountCopy("copy_bdf26e6225c0", "Deactivate QR")}</Text></Pressable> : null}
      </View>

    </ScrollView>
    {quickMenuOpen && kind === 'buyer_identity' && !initialToken && onQuickMenuAction ? (
      <Modal visible transparent statusBarTranslucent onRequestClose={() => setQuickMenuOpen(false)}>
        <PreviewChatQuickMenu page="menu" dark={darkBuyer} inbox={inbox} reducedMotion={false}
          testID="buyer-qr-quick-menu-sheet" onClose={() => setQuickMenuOpen(false)} onAction={action => {
            setQuickMenuOpen(false);
            if (action !== 'dark') onQuickMenuAction(action);
          }} />
      </Modal>
    ) : null}
  </KeyboardAvoidingView>;
}
const identityStyles = StyleSheet.create({
  quickMenuButton: { marginLeft: 'auto', width: 44, height: 44, alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 3 },
  darkPage: { backgroundColor: MAIN_DARK.background },
  darkHeader: { backgroundColor: MAIN_DARK.background, borderBottomColor: MAIN_DARK.line },
  darkAvatar: { backgroundColor: MAIN_DARK.raised },
  darkText: { color: MAIN_DARK.ink },
  darkMuted: { color: MAIN_DARK.muted },
  buyerIdentity:{alignItems:'center',gap:16,marginBottom:18},buyerAvatar:{width:80,height:80,borderRadius:40,backgroundColor:'#F5F1F5'},buyerName:{fontSize:21,fontWeight:'600',color:'#201D22',textAlign:'center'},
  buyerHero:{backgroundColor:'#FFFFFF',paddingTop:54,paddingHorizontal:8,borderRadius:0},buyerHint:{fontSize:12,color:'#9B96A0',textAlign:'center',marginTop:22},buyerActions:{width:'100%',flexDirection:'row',justifyContent:'space-around',marginTop:66,paddingHorizontal:8},buyerAction:{minWidth:80,alignItems:'center',gap:12,paddingVertical:8},buyerActionLabel:{fontSize:12,color:'#68626D',fontWeight:'400'},buyerCamera:{width:'100%',marginTop:20},buyerClose:{alignSelf:'center',padding:12},buyerRefresh:{marginTop:28,padding:12},buyerRefreshText:{fontSize:12,color:'#A39BA5'},
  page: { flex: 1, backgroundColor: '#FFFFFF' }, header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: '#ECEEF2', backgroundColor: '#FFF' }, back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12, flexShrink: 0 }, buyerBack: { backgroundColor: 'transparent' }, walletBack: { backgroundColor: '#DCE8D2' }, content: { padding: 16, paddingBottom: 38, gap: 14 }, hero: { borderRadius: 16, borderWidth: 0, padding: 18, alignItems: 'center' }, eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.3, alignSelf: 'flex-start' }, title: { fontSize: 24, fontWeight: '500', color: '#202735', marginTop: 8 }, subtitle: { fontSize: 13, color: '#707887', textAlign: 'center', marginTop: 5, lineHeight: 19 }, qrFrame: { backgroundColor: '#FFF', padding: 14, borderRadius: 18, marginTop: 20, minHeight: 236, minWidth: 236, alignItems: 'center', justifyContent: 'center' }, qrLoading: { minHeight: 208, width: 208, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 10 }, qrLoadingText: { fontSize: 12, lineHeight: 18, fontWeight: '700', textAlign: 'center' }, caption: { fontSize: 12, color: '#6D7582', textAlign: 'center', marginTop: 14, lineHeight: 18 }, muted: { fontSize: 12, color: '#747C8B', lineHeight: 18 }, recipientName: { fontSize: 18, fontWeight: '800', color: '#202735' }, camera: { height: 300, borderRadius: 14, overflow: 'hidden' }, revokeButton: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 10, marginTop: 12, borderWidth: 1, borderColor: '#E1A6B2' }, revokeText: { color: '#B4455B', fontWeight: '800', fontSize: 12 }
});
