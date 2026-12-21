import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import { useState } from 'react';
import { ActivityIndicator, Image, Platform, Pressable, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { CameraView } from 'expo-camera';
import { Ionicons } from '@expo/vector-icons';
import QRCode from 'react-native-qrcode-svg';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { useWalletTheme } from '../../shared/appearance/walletStyles';

export const WALLET_QR_INK = '#286337';

type WalletQRContentProps = {
  name: string;
  mode?: 'send' | 'paste' | 'request';
  avatar: string | null;
  token?: string | null;
  loading: boolean;
  retry: () => void;
  scanning: boolean;
  openScanner: () => void;
  openCode: () => void;
  onBack: () => void;
  cameraGranted: boolean;
  enableCamera: () => void;
  upload: () => void;
  onRead: (value: string) => void;
  reading: boolean;
};

export function WalletQRContent({
  name, avatar, token, mode, loading, retry, scanning, openScanner, openCode, onBack,
  cameraGranted, enableCamera, upload, onRead, reading,
}: WalletQRContentProps) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletqrcontent");

  const { styles } = useWalletTheme(lightStyles);
  const [captured, setCaptured] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [shareStatus, setShareStatus] = useState('');
  const [link, setLink] = useState('');
  const codeLink = token ? 'wantiss://qr?token=' + token : null;

  const request = mode === 'request';
  const paste = mode === 'paste';
  async function shareRequest(copyOnly: boolean) {
    if (!codeLink) return;
    setShareStatus('');
    try {
      if (!copyOnly && Platform.OS !== 'web') {
        await Share.share({ title: 'Wantiss payment request', message: codeLink });
      } else {
        const copied = await Clipboard.setStringAsync(codeLink);
        setShareStatus(copied ? accountCopy('copy_wallet_qr_copied', 'Link copied') : accountCopy('copy_wallet_qr_copy_failed', 'Could not copy the link.'));
      }
    } catch {
      setShareStatus(accountCopy('copy_wallet_qr_copy_failed', 'Could not copy the link.'));
    }
  }

  const linkInput = () => <View style={styles.linkRow}>
    <TextInput accessibilityLabel={accountCopy('copy_d3e42afa82a9', 'Wantiss QR link')}
      placeholder={accountCopy('copy_76da74286c08', 'Paste a Wantiss QR link')}
      placeholderTextColor={styles.hint.color} value={link} onChangeText={setLink}
      autoCapitalize="none" autoCorrect={false} returnKeyType="go"
      onSubmitEditing={() => { if (link.trim() && !reading) onRead(link); }} style={styles.input} />
    <Pressable accessibilityRole="button" accessibilityLabel={accountCopy('copy_37f40aa134ec', 'Open QR')} disabled={reading || !link.trim()}
      onPress={() => onRead(link)} style={[styles.openLink, (reading || !link.trim()) && styles.disabled]}>
      <Ionicons name="arrow-forward" size={22} color={styles.title.color} />
    </Pressable>
  </View>;

  function resetScanner() {
    setCaptured(false);
    setShowLink(false);
    setLink('');
  }

  function action(icon: keyof typeof Ionicons.glyphMap, label: string, onPress: () => void, disabled = false) {
    return (
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
        disabled={disabled} style={[styles.action, disabled && styles.disabled]}>
        <Ionicons name={icon} size={25} color={styles.title.color} />
        <Text style={styles.actionLabel}>{label}</Text>
      </Pressable>
    );
  }

  return (
    <View style={styles.page} testID={scanning ? 'wallet-qr-scanner' : 'wallet-receiving-qr'}>
      <WalletPageHeader title={request ? accountCopy('copy_wallet_qr_request', 'Request money') : paste ? accountCopy('copy_wallet_qr_paste', 'Paste Wallet link') : scanning ? accountCopy("copy_5a99f6fa7e98", "Scan QR") : accountCopy("copy_4eaea630ef55", "My Wallet QR")} onBack={() => {
        resetScanner();
        onBack();
      }} />
      <ScrollView automaticallyAdjustKeyboardInsets contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {paste ? <>
          {linkInput()}
          {reading && <ActivityIndicator color={styles.title.color} />}
        </> : scanning ? (
          <>
            <View style={styles.scanBox}>
              {cameraGranted ? (
                <CameraView style={StyleSheet.absoluteFill} facing="back" barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
                  onBarcodeScanned={reading || captured || showLink ? undefined : ({ data }) => {
                    setCaptured(true);
                    onRead(data);
                  }} />
              ) : (
                <Pressable accessibilityRole="button" onPress={enableCamera} style={styles.action}>
                  <Ionicons name="scan-outline" size={34} color={styles.title.color} />
                  <Text style={styles.actionLabel}>{accountCopy("copy_8c1e3c324db8", "Enable camera")}</Text>
                </Pressable>
              )}
            </View>
            {reading ? <ActivityIndicator accessibilityLabel={accountCopy("copy_e47e98e89f81", "Reading QR")} color={styles.title.color} /> : (
              captured && <Pressable accessibilityRole="button" onPress={() => setCaptured(false)}>
                <Text style={styles.actionLabel}>{accountCopy("copy_3d04584dff38", "Scan again")}</Text>
              </Pressable>
            )}
            <View style={styles.actions}>
              {action('images-outline', 'Upload QR', upload, reading)}
              {action('link-outline', 'Paste link', () => setShowLink(value => !value), reading)}
              {mode !== 'send' && action('qr-code-outline', 'My QR', () => { resetScanner(); openCode(); }, reading)}
            </View>
            {showLink && linkInput()}
          </>
        ) : (
          <>
            <View style={styles.identity}>
              {avatar ? <Image source={{ uri: avatar }} style={styles.avatar} /> : (
                <View style={styles.avatar}><Ionicons name="person-outline" size={26} color={styles.title.color} /></View>
              )}
              <Text style={styles.title}>{name || 'Wantiss member'}</Text>
            </View>
            <View style={styles.qrPreview} testID="wantiss-qr-frame">
              {codeLink ? <QRCode value={codeLink} size={206} color={WALLET_QR_INK} backgroundColor="#FFFFFF" /> :
                loading ? <ActivityIndicator accessibilityLabel={accountCopy("copy_c031412b31a7", "Loading Wallet QR")} color={WALLET_QR_INK} /> :
                  <Pressable accessibilityRole="button" onPress={retry} style={styles.action}>
                    <Text style={lightStyles.actionLabel}>{accountCopy("copy_b09c67c5b33b", "Couldn’t load your Wallet QR. Try again.")}</Text>
                  </Pressable>}
            </View>
            <Text style={styles.hint}>{accountCopy("copy_1c4f372b044e", "Scan to send me money on Wantiss.")}</Text>
            {request ? <>
              <Pressable accessibilityRole="button" onPress={() => void shareRequest(false)} disabled={!codeLink}
                style={[styles.primary, !codeLink && styles.disabled]}>
                <Text style={styles.primaryText}>{Platform.OS === 'web'
                  ? accountCopy('copy_wallet_qr_copy', 'Copy payment link')
                  : accountCopy('copy_wallet_qr_share', 'Share payment link')}</Text>
              </Pressable>
              {Platform.OS !== 'web' && action('link-outline', accountCopy('copy_wallet_qr_copy', 'Copy payment link'), () => void shareRequest(true), !codeLink)}
              {shareStatus ? <Text accessibilityLiveRegion="polite" style={styles.hint}>{shareStatus}</Text> : null}
            </> : <View style={styles.actions}>
              {action('share-social-outline', 'Share', () => {
                if (codeLink) void Share.share({ title: 'My Wantiss Wallet QR', message: codeLink });
              }, !codeLink)}
              {action('scan-outline', 'Scan', openScanner)}
            </View>}
          </>
        )}
      </ScrollView>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  content: { paddingHorizontal: 22, paddingTop: 28, paddingBottom: 30, alignItems: 'center', gap: 16 },
  identity: { alignItems: 'center', gap: 10 },
  avatar: { width: 64, height: 64, borderRadius: 32, backgroundColor: '#DCE8D2', alignItems: 'center', justifyContent: 'center' },
  title: { color: '#1A2517', fontSize: 21, fontWeight: '500', textAlign: 'center' },
  qrPreview: { width: 238, height: 238, backgroundColor: '#FFFFFF', borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  hint: { fontSize: 13, color: '#5F6B5A', textAlign: 'center' },
  actions: { width: '100%', maxWidth: 330, flexDirection: 'row', justifyContent: 'space-evenly' },
  action: { minHeight: 48, minWidth: 64, padding: 8, alignItems: 'center', justifyContent: 'center', gap: 7 },
  actionLabel: { fontSize: 13, color: '#3F6B37', textAlign: 'center', fontWeight: '500' },
  disabled: { opacity: 0.45 },
  scanBox: { width: '100%', maxWidth: 400, aspectRatio: 1, backgroundColor: '#DCE8D2', borderRadius: 22, overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  linkRow: { flexDirection: 'row', alignItems: 'center', width: '100%', maxWidth: 400 },
  input: { flex: 1, minHeight: 48, borderRadius: 12, paddingHorizontal: 12, backgroundColor: '#FFFFFF', color: '#1A2517' },
  primary: { alignSelf: 'stretch', maxWidth: 330, width: '100%', marginHorizontal: 'auto', minHeight: 48, borderRadius: 12, alignItems: 'center', justifyContent: 'center', padding: 10, backgroundColor: '#3F6B37' },
  primaryText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500', textAlign: 'center' },
  openLink: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
});
