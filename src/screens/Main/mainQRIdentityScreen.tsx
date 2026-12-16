import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { useWalletTheme, WALLET_DARK } from '../../shared/appearance/walletStyles';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Image, KeyboardAvoidingView, Linking, Modal, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import QRCode from 'react-native-qrcode-svg';
import { Camera, CameraView, scanFromURLAsync, useCameraPermissions } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as ExpoLinking from 'expo-linking';
import { Ionicons, MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '../../lib/supabase';
import { getBuyerProfileQr, memberProfileLink } from '../../lib/memberProfileLink';
import { useMainAppearance } from '../../shared/appearance/useAppearance';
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
export default function QRIdentityScreen({ kind, onBack, businessId, onOpenShop, onOpenWallet, onOpenHelpPay, autoScan=false, onOpenBuyer, onPrivacyPress, onQuickMenuAction, inbox, initialToken, displayToken }: Props) {
  const { dark } = useMainAppearance();
  const { dark: walletDark, styles: walletStyles } = useWalletTheme(walletScreenStyles);
  const isWallet = kind === 'wallet_receive';
  const darkWallet = isWallet && walletDark;
  const styles = isWallet ? walletStyles : identityStyles;
  const theme = THEMES[kind];
  const actionColor = darkWallet ? WALLET_DARK.accent : theme.color;
  const actionBackground = darkWallet ? WALLET_DARK.action : theme.color;
  const tint = darkWallet ? WALLET_DARK.tint : theme.pale;
  const darkBuyer = kind === 'buyer_identity' && dark;
  const buyerActionColor = darkBuyer ? MAIN_DARK.ink : '#28232A';
  const insets = useSafeAreaInsets();
  const [quickMenuOpen, setQuickMenuOpen] = useState(false);
  const [record, setRecord] = useState<any>(null);
  const [busy, setBusy] = useState(true);
  const [wantissNumber, setWantissNumber] = useState('');
  const [profileName,setProfileName]=useState('');
  const [profileAvatar,setProfileAvatar]=useState<string|null>(null);
  const [walletId, setWalletId] = useState<string | null>(null);
  const [tokenInput, setTokenInput] = useState('');
  const [resolved, setResolved] = useState<any>(null);
  const [selfScan, setSelfScan] = useState(false);
  const [amount, setAmount] = useState('');
  const [resolving, setResolving] = useState(false);
  const [paying, setPaying] = useState(false);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [libraryBusy, setLibraryBusy] = useState(false);
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const resolveLock = useRef(false);
  const scrollRef = useRef<ScrollView>(null);
  useEffect(()=>{if(!autoScan||kind!=='wallet_receive')return;let active=true;
    if(cameraPermission?.granted)setCameraOpen(true);
    else void requestCameraPermission().then(p=>{if(active&&p.granted)setCameraOpen(true);});
    return()=>{active=false;};
  },[autoScan,kind]);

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
        setWalletId(id);
        const { data, error } = await supabase.rpc('issue_wallet_receive_qr', { p_wallet_id: id });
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
      console.error('[QRIdentityScreen] QR issuance failed', { kind, details, error });
      Alert.alert('Could not create QR', details || 'Please try again.');
    } finally { setBusy(false); }
  }, [kind, businessId]);

  useEffect(() => { if (initialToken) { setBusy(false); return; } if (displayToken) { setRecord({ token: displayToken }); setBusy(false); return; } void issue(); }, [issue, initialToken, displayToken]);
  useEffect(() => {
    if (kind !== 'buyer_identity') return;
    let active = true;
    void (async () => {
      const { data: auth } = await supabase.auth.getUser();
      if (!auth.user) return;
      const { data } = await supabase.from('profiles').select('wantiss_number,full_name,avatar_url').eq('id', auth.user.id).maybeSingle();
      if (active) {setWantissNumber(data?.wantiss_number ?? '');setProfileName(data?.full_name?.trim()||'Wantiss member');setProfileAvatar(data?.avatar_url||null);}
    })().catch(() => undefined);
    return () => { active = false; };
  }, [kind]);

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
      Alert.alert('Could not read QR image', `${scanStage}: ${details || 'Unknown error'}`);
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

  const resolve = async (scannedValue?: string) => {
    if (resolveLock.current || resolving) return;
    resolveLock.current = true;
    const raw = (scannedValue ?? tokenInput).trim();
    const helpPayId=helpPayIdFromLink(raw);
    if(helpPayId){setCameraOpen(false);setTokenInput('');resolveLock.current=false;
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
      const destination = { ...data, token };
      setResolved(destination);
      setRequestId(makeRequestId());
      setTokenInput(raw);
      if (data.is_self === true) {
        setSelfScan(true);
        Alert.alert('This is your own Wantiss QR', data.qr_type === 'wallet_receive' ? 'This QR belongs to your wallet. You can share it, but you cannot send money to yourself.' : 'This is your profile QR. Other people who scan it will see your public profile.');
        return;
      }
      setSelfScan(false);
      if (data.destination === 'vendor-shop') onOpenShop?.(data.vendor_id, data.shop_name);
      if (data.destination === 'wallet-receive' || data.qr_type === 'wallet_receive') { if (onOpenWallet) onOpenWallet(token, { ...data, destination: 'wallet-receive' }); else Alert.alert('Wallet destination unavailable', 'Return to your Wantiss wallet and scan the QR again.'); }
      if (data.destination === 'buyer-profile') onOpenBuyer?.(data);
    } catch (error) { Alert.alert('QR not recognized', error instanceof Error ? error.message : 'Please try another QR.'); }
    finally { setResolving(false); resolveLock.current = false; }
  };

  useEffect(() => {
    if (initialToken && !resolved) void resolve(initialToken);
  }, [initialToken]);

  const pay = () => {
    const value = Number(amount);
    if (!resolved?.token || resolved.qr_type !== 'wallet_receive') return;
    if (!Number.isFinite(value) || value <= 0 || !/^\d+(\.\d{1,2})?$/.test(amount.trim())) {
      Alert.alert('Check amount', 'Enter an amount greater than zero with up to two decimal places.'); return;
    }
    Alert.alert('Confirm transfer', `Send $${value.toFixed(2)} to ${resolved.display_name} (Wantiss ID ${resolved.wantiss_number})?`, [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Confirm & send', onPress: () => { void (async () => {
        setPaying(true);
        try {
          const { data, error } = await supabase.rpc('transfer_wallet_by_qr', {
            p_recipient_token: resolved.token, p_amount: value, p_request_id: requestId ?? makeRequestId(),
          });
          if (error) throw error;
          Alert.alert(data?.duplicate ? 'Already processed' : 'Transfer complete', data?.duplicate ? 'This transfer request was already processed.' : 'Your wallet transfer was recorded successfully.');
          setResolved(null); setTokenInput(''); setAmount(''); setRequestId(null);
        } catch (error) { Alert.alert('Transfer not completed', error instanceof Error ? error.message : 'Please try again.'); }
        finally { setPaying(false); }
      })(); } },
    ]);
  };

  return <KeyboardAvoidingView testID="wantiss-qr-screen" style={[styles.page, darkBuyer && styles.darkPage]} behavior={Platform.OS === 'ios' ? 'padding' : 'height'} keyboardVerticalOffset={insets.top}>
    {kind === 'buyer_identity' || isWallet ? <StatusBar style={darkBuyer || darkWallet ? 'light' : 'dark'} /> : null}
    {isWallet ? <WalletPageHeader title="Pay / add me" onBack={onBack} /> :
    <View style={[styles.header, darkBuyer && styles.darkHeader, { paddingTop: insets.top, height: 100 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={onBack} style={[styles.back, kind === 'buyer_identity' ? styles.buyerBack : styles.walletBack]}>
        <Ionicons name="chevron-back" size={23} color={darkBuyer ? MAIN_DARK.accent : "#c2007A"} />
      </Pressable>
      {kind === 'buyer_identity' && !initialToken && onQuickMenuAction ? (
        <Pressable testID="buyer-qr-quick-menu" accessibilityRole="button" accessibilityLabel="Open Wantiss quick menu"
          onPress={() => setQuickMenuOpen(true)} style={styles.quickMenuButton}>
          {QUICK_MENU_DOT_SIZES.map(size => <View key={size} style={{ width: size, height: size, borderRadius: size / 2,
            backgroundColor: darkBuyer ? MAIN_DARK.accent : theme.color }} />)}
        </Pressable>
      ) : null}
    </View>}
    <ScrollView ref={scrollRef} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
      <View style={[styles.hero, kind === 'buyer_identity' ? styles.buyerHero : { backgroundColor: tint, borderColor: actionColor }, darkBuyer && styles.darkPage]}>
        {!initialToken && kind !== 'buyer_identity' ? <Text style={[styles.eyebrow, { color: actionColor }]}>{kind === 'wallet_receive' ? 'WALLET RECEIVING QR' : 'PUBLIC SHOP'}</Text> : null}
        {kind !== 'wallet_receive' && kind !== 'buyer_identity' ? <Text style={styles.title}>{theme.title}</Text> : null}
        {!initialToken && kind !== 'buyer_identity' && theme.subtitle ? <Text style={styles.subtitle}>{theme.subtitle}</Text> : null}
        {kind==='buyer_identity'&&!initialToken?<View style={styles.buyerIdentity}><Image source={{uri:profileAvatar||DEFAULT_AVATAR}} style={[styles.buyerAvatar, darkBuyer && styles.darkAvatar]}/><Text style={[styles.buyerName, darkBuyer && styles.darkText]}>{profileName||'Wantiss member'}</Text></View>:null}
        <View testID="wantiss-qr-frame" style={isWallet ? [styles.qrFrame, { backgroundColor: '#FFFFFF' }] : styles.qrFrame}>
          {busy || (Boolean(initialToken) && resolving && !resolved) ? <View style={styles.qrLoading}><ActivityIndicator size="large" color={theme.color} /><Text style={[styles.qrLoadingText, { color: theme.color }]}>{initialToken ? 'Opening secure Wantiss QR…' : 'Preparing your secure Wantiss QR…'}</Text></View> : initialToken ? <Text style={styles.recipientName}>{resolved?.display_name ?? resolved?.shop_name ?? 'Opening Wantiss…'}</Text> : (record?.token ?? displayToken) ? <QRCode value={`wantiss://qr?token=${record?.token ?? displayToken}`} size={210} color={theme.color} backgroundColor="#FFFFFF" /> : <View style={styles.qrLoading}><MaterialCommunityIcons name="qrcode-remove" size={38} color={theme.color} /><Text style={styles.qrLoadingText}>Your QR is not available yet. Try refreshing.</Text></View>}
        </View>
        {kind === 'buyer_identity' ? (initialToken ? null : <>
          <Text style={[styles.buyerHint, darkBuyer && styles.darkMuted]}>Scan this QR code to add me on Wantiss</Text>
          <View style={styles.buyerActions}>
            <Pressable style={styles.buyerAction} onPress={() => { const token=record?.token??displayToken;if(!token)return;void Share.share({title:'My Wantiss ID',message:`Connect with me on Wantiss: ${memberProfileLink(token)}`}); }}><Ionicons name="link-outline" size={25} color={buyerActionColor}/><Text style={[styles.buyerActionLabel, darkBuyer && styles.darkText]}>Share</Text></Pressable>
            <Pressable style={styles.buyerAction} disabled={libraryBusy} onPress={()=>{void chooseQRFromLibrary();}}><Ionicons name="download-outline" size={25} color={buyerActionColor}/><Text style={[styles.buyerActionLabel, darkBuyer && styles.darkText]}>{libraryBusy?'Reading…':'Upload QR'}</Text></Pressable>
            <Pressable style={styles.buyerAction} onPress={()=>{if(cameraPermission?.granted)setCameraOpen(true);else void requestCameraPermission().then(p=>{if(p.granted)setCameraOpen(true);});}}><Ionicons name="scan-outline" size={25} color={buyerActionColor}/><Text style={[styles.buyerActionLabel, darkBuyer && styles.darkText]}>Scan</Text></Pressable>
          </View>
          {cameraOpen ? <View style={styles.buyerCamera}>{cameraPermission?.granted?<CameraView style={styles.camera} facing="back" barcodeScannerSettings={{barcodeTypes:['qr']}} onBarcodeScanned={({data})=>{void resolve(data);}}/>:<Text style={[styles.muted, darkBuyer && styles.darkMuted]}>Allow camera access to scan.</Text>}<Pressable onPress={()=>setCameraOpen(false)} style={styles.buyerClose}><Text style={[styles.buyerActionLabel, darkBuyer && styles.darkText]}>Close scanner</Text></Pressable></View>:null}
          <Pressable onPress={()=>Alert.alert('Refresh Wantiss QR?','Your previous QR and shared profile links will stop working.',[{text:'Cancel',style:'cancel'},{text:'Refresh',onPress:()=>{void issue(true);}}])} style={styles.buyerRefresh}><Text style={[styles.buyerRefreshText, darkBuyer && styles.darkMuted]}>Refresh QR</Text></Pressable>
        </>) : kind === 'wallet_receive' ? <>
          <Pressable style={[styles.primary, { backgroundColor: actionBackground }]} onPress={() => { const token = record?.token ?? displayToken ?? initialToken; if (!token) { Alert.alert('QR not ready', 'Wait for your wallet QR to load, then try again.'); return; } void Share.share({ title: 'Add me', message: `Add me on Wantiss: wantiss://qr?token=${token}` }); }}><Ionicons name="share-social-outline" size={18} color="#FFF" /><Text style={styles.primaryText}>Share Add me link</Text></Pressable>
          <Pressable style={[styles.outline, { borderColor: actionColor, marginTop: 10 }]} onPress={() => Alert.alert('Refresh wallet QR?', 'The old QR will be revoked immediately.', [{ text: 'Cancel', style: 'cancel' }, { text: 'Refresh', onPress: () => { void issue(); } }])}><Ionicons name="refresh" size={18} color={actionColor} /><Text style={[styles.outlineText, { color: actionColor }]}>Refresh wallet QR</Text></Pressable>
        </> : <Text style={styles.caption}>Customers scan this blue QR to find your public shop.</Text>}
        {record?.id && !initialToken && kind !== 'buyer_identity' ? <Pressable style={styles.revokeButton} onPress={revoke}><Text style={styles.revokeText}>Deactivate QR</Text></Pressable> : null}
      </View>

      {kind !== 'vendor_shop' && kind !== 'buyer_identity' ? <View style={styles.scannerCard}>
        {selfScan ? <View style={[styles.scanState, { backgroundColor: tint, borderColor: actionColor }]}><Ionicons name="shield-checkmark" size={22} color={actionColor} /><View style={{ flex: 1 }}><Text style={[styles.sectionTitle, { color: actionColor }]}>You scanned your own QR</Text><Text style={styles.muted}>{kind === 'wallet_receive' ? 'Your wallet QR is ready to share. Sending money to yourself is disabled.' : 'Your profile QR is ready to share. Other people who scan it will see your public profile.'}</Text></View></View> : null}
         <Text style={styles.sectionTitle}>Scan a Wantiss QR</Text>
        <Text style={styles.muted}>Scan a Wantiss QR or paste its link to open a profile, wallet, or shop.</Text>
        <Pressable style={[styles.outline, { borderColor: actionColor }]} onPress={() => { void chooseQRFromLibrary(); }} disabled={libraryBusy}>{libraryBusy ? <ActivityIndicator color={actionColor} /> : <Ionicons name="images-outline" size={19} color={actionColor} />}<Text style={[styles.outlineText, { color: actionColor }]}>{libraryBusy ? 'Reading QR image…' : 'Choose QR from photo library'}</Text></Pressable>
        {cameraOpen ? <View style={styles.cameraWrap}>
          {cameraPermission?.granted ? <CameraView style={styles.camera} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }} onBarcodeScanned={({ data }) => { void resolve(data); }} /> : <View style={styles.permissionBox}><Text style={styles.muted}>Camera permission is required to scan QR codes.</Text><Pressable style={[styles.primary, { backgroundColor: actionBackground }]} onPress={() => { void requestCameraPermission(); }}><Text style={styles.primaryText}>Allow camera</Text></Pressable></View>}
          <Pressable style={styles.outline} onPress={() => setCameraOpen(false)}><Text style={styles.outlineText}>Close scanner</Text></Pressable>
        </View> : <Pressable style={[styles.outline, { borderColor: actionColor }]} onPress={() => { if (cameraPermission?.granted) setCameraOpen(true); else void requestCameraPermission().then(p => { if (p.granted) setCameraOpen(true); }); }}><Ionicons name="scan-outline" size={19} color={actionColor} /><Text style={[styles.outlineText, { color: actionColor }]}>Open camera scanner</Text></Pressable>}
        <TextInput value={tokenInput} onChangeText={setTokenInput} placeholder="Paste QR token or link" autoCapitalize="none" autoCorrect={false} returnKeyType="go" onSubmitEditing={() => { void resolve(); }} onFocus={() => { setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 250); }} style={styles.input} />
        <Pressable style={[styles.outline, { borderColor: actionColor }]} onPress={() => { void resolve(); }} disabled={resolving}>{resolving ? <ActivityIndicator color={actionColor} /> : <Ionicons name="search-outline" size={18} color={actionColor} />}<Text style={[styles.outlineText, { color: actionColor }]}>Open QR</Text></Pressable>
        {resolved ? <View style={styles.recipient}>
          <Text style={styles.sectionTitle}>{resolved.destination === 'vendor-shop' ? 'Shop found' : resolved.destination === 'wallet-receive' ? 'Send money' : 'Wantiss profile found'}</Text>
          {resolved.destination === 'wallet-receive' ? <View style={styles.recipientIdentity}>{resolved.avatar_url ? <Image source={{ uri: resolved.avatar_url }} style={styles.recipientAvatar} /> : <View style={styles.recipientAvatarFallback}><Ionicons name="person" size={24} color={actionColor} /></View>}<View style={{ flex: 1 }}><Text style={styles.recipientName}>{resolved.display_name ?? 'Wantiss buyer'}</Text><Text style={styles.muted}>Confirm this is the right person</Text></View></View> : <Text style={styles.recipientName}>{resolved.display_name ?? resolved.shop_name ?? 'Wantiss account'}</Text>}
          {resolved.vendor_id ? <Text style={styles.muted}>Vendor ID: {resolved.vendor_id}</Text> : null}
          {resolved.wantiss_number ? <Text style={styles.muted}>Wantiss ID: {resolved.wantiss_number}</Text> : null}
          {resolved.qr_type === 'wallet_receive' ? <>
            <Text style={styles.muted}>Send from your existing Wantiss wallet. This does not fund a wallet from a bank or card.</Text>
            <TextInput value={amount} onChangeText={setAmount} placeholder="Amount (USD)" keyboardType="decimal-pad" style={styles.input} />
            <Pressable disabled={paying} style={[styles.primary, { backgroundColor: actionBackground, opacity: paying ? 0.6 : 1 }]} onPress={pay}>{paying ? <ActivityIndicator color="#FFF" /> : <Ionicons name="send" size={17} color="#FFF" />}<Text style={styles.primaryText}>{paying ? 'Processing…' : 'Review and send money'}</Text></Pressable>
          </> : null}
        </View> : null}
      </View> : null}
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
function makeRequestId() {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, c => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 3) | 8).toString(16);
  });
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
  page: { flex: 1, backgroundColor: '#FFFFFF' }, header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 10, borderBottomWidth: 1, borderBottomColor: '#ECEEF2', backgroundColor: '#FFF' }, back: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 12, flexShrink: 0 }, buyerBack: { backgroundColor: 'transparent' }, walletBack: { backgroundColor: '#DCE8D2' }, content: { padding: 16, paddingBottom: 38, gap: 14 }, hero: { borderRadius: 16, borderWidth: 0, padding: 18, alignItems: 'center' }, eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.3, alignSelf: 'flex-start' }, title: { fontSize: 24, fontWeight: '500', color: '#202735', marginTop: 8 }, subtitle: { fontSize: 13, color: '#707887', textAlign: 'center', marginTop: 5, lineHeight: 19 }, qrFrame: { backgroundColor: '#FFF', padding: 14, borderRadius: 18, marginTop: 20, minHeight: 236, minWidth: 236, alignItems: 'center', justifyContent: 'center' }, qrLoading: { minHeight: 208, width: 208, alignItems: 'center', justifyContent: 'center', gap: 12, paddingHorizontal: 10 }, qrLoadingText: { fontSize: 12, lineHeight: 18, fontWeight: '700', textAlign: 'center' }, scanState: { flexDirection: 'row', alignItems: 'flex-start', gap: 10, padding: 12, borderRadius: 14, borderWidth: 1, marginBottom: 4 }, caption: { fontSize: 12, color: '#6D7582', textAlign: 'center', marginTop: 14, lineHeight: 18 }, primary: { minHeight: 46, borderRadius: 13, paddingHorizontal: 18, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 9, marginTop: 18, width: '100%' }, primaryText: { fontSize: 14, fontWeight: '700', color: '#FFF' }, idLabel: { fontSize: 10, fontWeight: '500', letterSpacing: 0.8, color: '#8C7790', marginTop: 15 }, idValue: { fontSize: 17, fontWeight: '500', color: '#35253A', marginTop: 5 }, muted: { fontSize: 12, color: '#747C8B', lineHeight: 18 }, scannerCard: { padding: 16, borderRadius: 18, backgroundColor: '#FFF', gap: 10 }, sectionTitle: { fontSize: 16, fontWeight: '800', color: '#202735' }, input: { minHeight: 46, borderWidth: 1, borderColor: '#E1E5EB', borderRadius: 12, paddingHorizontal: 13, fontSize: 14, color: '#202735', backgroundColor: '#FFF' }, outline: { minHeight: 44, borderWidth: 1.3, borderRadius: 12, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 }, outlineText: { fontSize: 13, fontWeight: '700' }, recipientIdentity: { flexDirection: 'row', alignItems: 'center', gap: 12 }, recipientAvatar: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFF' }, recipientAvatarFallback: { width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFF', alignItems: 'center', justifyContent: 'center' }, recipient: { borderTopWidth: 1, borderTopColor: '#ECEEF2', paddingTop: 14, marginTop: 4, gap: 8 }, recipientName: { fontSize: 18, fontWeight: '800', color: '#202735' }, cameraWrap: { gap: 10 }, camera: { height: 300, borderRadius: 14, overflow: 'hidden' }, permissionBox: { minHeight: 140, alignItems: 'center', justifyContent: 'center', gap: 8 }, revokeButton: { paddingVertical: 10, paddingHorizontal: 16, borderRadius: 10, marginTop: 12, borderWidth: 1, borderColor: '#E1A6B2' }, revokeText: { color: '#B4455B', fontWeight: '800', fontSize: 12 }
});

const walletScreenStyles = StyleSheet.create({
  ...identityStyles,
  page: { ...identityStyles.page, backgroundColor: '#F5F8F3' },
  qrFrame: { ...identityStyles.qrFrame, backgroundColor: undefined },
  eyebrow: { ...identityStyles.eyebrow, fontWeight: '500' },
  qrLoadingText: { ...identityStyles.qrLoadingText, fontWeight: '500' },
  primaryText: { ...identityStyles.primaryText, fontWeight: '500' },
  outlineText: { ...identityStyles.outlineText, fontWeight: '500', color: '#3F6B37' },
  sectionTitle: { ...identityStyles.sectionTitle, fontWeight: '500', color: '#1A2517' },
  recipientName: { ...identityStyles.recipientName, fontWeight: '500', color: '#1A2517' },
  input: { ...identityStyles.input, color: '#1A2517', borderColor: '#D3DECB' },
  muted: { ...identityStyles.muted, color: '#5F6B5A' },
  revokeText: { ...identityStyles.revokeText, fontWeight: '500', color: '#A33D3D' },
});
