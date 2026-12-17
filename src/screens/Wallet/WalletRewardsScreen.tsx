import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import WalletPoints from '../../components/wallet/WalletPoints';
import { useWalletTheme } from '../../shared/appearance/walletStyles';

type Props = { invitations: boolean; onBack: () => void; onPointsActivity: () => void };

export default function WalletRewardsScreen({ invitations, onBack, onPointsActivity }: Props) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletrewardsscreen");

  const { styles } = useWalletTheme(lightStyles);
  return (
    <View style={styles.page}>
      <WalletPageHeader title={invitations ? accountCopy("copy_1efe5a1a01e2", "Invite a friend") : accountCopy("copy_9ab0d15f6b2f", "Wantiss Points")} onBack={onBack} />
      {invitations ? <Text style={styles.copy}>{accountCopy("copy_ffc3f994c13f", "Referral rewards are currently unavailable.")}</Text> : <>
        <WalletPoints />
        <Text style={styles.copy}>{accountCopy("copy_7147e7468954", "Points redemption is currently unavailable.")}</Text>
        <Pressable accessibilityRole="button" onPress={onPointsActivity} style={styles.button}>
          <Text style={styles.buttonText}>{accountCopy("copy_ede453c2ef2b", "View points activity")}</Text>
        </Pressable>
      </>}
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  copy: { margin: 16, color: '#5F6B5A', fontSize: 15, lineHeight: 22 },
  button: { marginHorizontal: 16, backgroundColor: '#385F30', padding: 13, alignItems: 'center', borderRadius: 12 },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
});
