import { StyleSheet, Text, View } from 'react-native';
import { WalletMethodList } from '../../components/wallet/WalletMethodList';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { useManagedAccountCopy } from '../../lib/useManagedAccountCopy';
import { useWalletTheme } from '../../shared/appearance/walletStyles';

export default function WalletSendScreen({ onBack, onScan, onPaste }: {
  onBack: () => void;
  onScan: () => void;
  onPaste: () => void;
}) {
  const copy = useManagedAccountCopy('dictionary.account.wallet.walletsendscreen');
  const { styles } = useWalletTheme(lightStyles);
  return <View style={styles.page}>
    <WalletPageHeader title={copy('copy_wallet_send_title', 'Send money')} onBack={onBack} />
    <View style={styles.content}>
      <Text accessibilityRole="header" style={styles.heading}>{copy('copy_wallet_send_recipient', 'Find a recipient')}</Text>
      <WalletMethodList methods={[
        { id: 'scan', title: copy('copy_wallet_send_scan', 'Scan or upload a QR code'), icon: 'scan', onPress: onScan },
        { id: 'link', title: copy('copy_wallet_send_link', 'Paste a Wallet link'), icon: 'link', onPress: onPaste },
      ]} />
    </View>
  </View>;
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  content: { padding: 18, gap: 12 },
  heading: { color: '#1A2517', fontSize: 19, fontWeight: '500' },
});
