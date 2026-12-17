import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';

const BACKGROUND = '#F5F8F3';
const TEXT = '#1A2517';
const MUTED = '#5F6B5A';

type Props = {
  onBack?: () => void;
  onBankCardPress?: () => void;
  onDigitalWalletPress?: () => void;
};


function Option({
  icon,
  title,
  body,
  onPress,
}: {
  icon: React.ComponentProps<typeof Feather>['name'];
  title: string;
  body: string;
  onPress?: () => void;
}) {
  const {styles,dark}=useWalletTheme(lightStyles);
  if (!onPress) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={title} onPress={onPress} style={({ pressed }) => [styles.option, pressed && styles.optionPressed]}>
      <Feather name={icon} size={19} color={walletForeground(TEXT, dark)} />
      <View style={styles.optionCopy}>
        <Text style={styles.optionTitle}>{title}</Text>
        <Text style={styles.optionBody}>{body}</Text>
      </View>
      <Feather name="chevron-right" size={17} color={walletForeground(MUTED, dark)} />
    </Pressable>
  );
}

export default function WalletPaymentMethodsScreen({ onBack, onBankCardPress, onDigitalWalletPress }: Props) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletpaymentmethodsscreen");

  const {styles}=useWalletTheme(lightStyles);
  return (
    <View style={styles.page}>
      <WalletPageHeader title={accountCopy("copy_16d26116c2f4", "Payment methods")} onBack={onBack} />
      <View style={styles.content}>
        <Option
          icon="credit-card"
          title={accountCopy("copy_07a91c61abd8", "Saved cards")}
          body="Manage debit and credit cards."
          onPress={onBankCardPress}
        />
        <Option
          icon="smartphone"
          title={accountCopy("copy_bafe85b28938", "Digital wallets")}
          body="Manage your connected digital wallets."
          onPress={onDigitalWalletPress}
        />
      </View>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: BACKGROUND },
  content: { paddingHorizontal: 16, paddingTop: 28 },
  option: { minHeight: 68, flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 8, padding: 14, borderRadius: 14, backgroundColor: '#FFFFFF' },
  optionPressed: { opacity: 0.7 },
  optionCopy: { flex: 1 },
  optionTitle: { color: TEXT, fontSize: 16, fontWeight: '500' },
  optionBody: { color: MUTED, fontSize: 13, lineHeight: 18, fontFamily: 'Inter_400Regular', marginTop: 4 },
});
