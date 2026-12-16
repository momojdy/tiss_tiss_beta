import { useWalletTheme } from '../../shared/appearance/walletStyles';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';

const BACKGROUND = '#F5F8F3';
const TEXT = '#1A2517';
const MUTED = '#5F6B5A';
const TINT = '#DCE8D2';

type Props = { onBack?: () => void; onAddCardPress?: () => void };


export default function WalletBankCardsScreen({ onBack, onAddCardPress }: Props) {
  const {styles}=useWalletTheme(lightStyles);
  return (
    <View style={styles.page}>
      <WalletPageHeader title="Bank cards" onBack={onBack} /><View style={styles.strip} />
      <View style={styles.content}>
        <View style={styles.emptyIcon}>
          <MaterialCommunityIcons name="credit-card-outline" size={34} color={MUTED} />
        </View>
        <Text style={styles.emptyTitle}>No bank cards yet</Text>
        <Text style={styles.emptyBody}>
          Add a debit or credit card to make payments faster and easier.
        </Text>
        <Pressable
          onPress={onAddCardPress}
          style={({ pressed }) => [styles.addButton, pressed && styles.addButtonPressed]}
        >
          <MaterialCommunityIcons name="plus" size={20} color="#FFFFFF" />
          <Text style={styles.addButtonText}>Add bank card</Text>
        </Pressable>
      </View>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: BACKGROUND },
  strip: { height: 20, backgroundColor: '#E6EDE1' },
  content: { alignItems: 'center', paddingHorizontal: 28, paddingTop: 64 },
  emptyIcon: { width: 92, height: 92, borderRadius: 46, backgroundColor: TINT, alignItems: 'center', justifyContent: 'center', marginBottom: 20 },
  emptyTitle: { color: TEXT, fontSize: 20, fontFamily: 'Inter_600SemiBold', marginBottom: 8 },
  emptyBody: { color: MUTED, fontSize: 14, lineHeight: 20, fontFamily: 'Inter_400Regular', textAlign: 'center', maxWidth: 330, marginBottom: 22 },
  addButton: { flexDirection: 'row', alignItems: 'center', gap: 7, borderRadius: 999, paddingVertical: 13, paddingHorizontal: 22, backgroundColor: TEXT },
  addButtonPressed: { opacity: 0.72 },
  addButtonText: { color: '#FFFFFF', fontSize: 14, fontFamily: 'Inter_500Medium' },
});
