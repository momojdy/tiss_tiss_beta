import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Feather } from '@expo/vector-icons';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { supabase } from '../../lib/supabase';

type Card = {
  id: string;
  brand: string | null;
  last4: string | null;
  expiry_month: number | null;
  expiry_year: number | null;
  is_default: boolean;
};

type Props = { onBack: () => void; onAddCardPress: () => void };

export default function WalletBankCardsScreen({ onBack, onAddCardPress }: Props) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletbankcardsscreen");

  const { styles, dark } = useWalletTheme(lightStyles);
  const [cards, setCards] = useState<Card[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [problem, setProblem] = useState('');
  const [working, setWorking] = useState(false);
  const [confirm, setConfirm] = useState<string | null>(null);
  const mounted = useRef(false);
  const busy = useRef(false);
  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const { data, error } = await supabase.rpc('get_my_payment_methods');
      if (error || !Array.isArray(data)) throw error ?? new Error('Invalid saved cards response');
      if (mounted.current) setCards(data as Card[]);
    } catch {
      if (mounted.current) setLoadError(true);
    } finally {
      if (mounted.current) setLoading(false);
    }
  }, []);
  useEffect(() => {
    mounted.current = true;
    void load();
    return () => { mounted.current = false; };
  }, [load]);

  async function update(action: 'default' | 'remove', id: string) {
    if (busy.current) return;
    busy.current = true;
    setWorking(true);
    setProblem('');
    try {
      const { data, error } = await supabase.rpc(
        action === 'default' ? 'set_default_payment_method' : 'delete_payment_method',
        { p_payment_method_id: id },
      );
      if (error || data !== true) throw error ?? new Error('The change could not be confirmed');
      if (!mounted.current) return;
      setConfirm(null);
      await load();
    } catch {
      if (mounted.current) setProblem(action === 'default' ? 'Could not update the default card.' : 'Could not remove this card.');
    } finally {
      busy.current = false;
      if (mounted.current) setWorking(false);
    }
  }

  return (
    <View style={styles.page}>
      <WalletPageHeader title={accountCopy("copy_07a91c61abd8", "Saved cards")} onBack={onBack} />
      <ScrollView contentContainerStyle={styles.content}>
        {loading ? <ActivityIndicator color={walletForeground('#385F30', dark)} />
          : loadError ? <View style={styles.rowCard} accessibilityRole="alert">
            <Text style={styles.copy}>{accountCopy("copy_0f2c87c353d5", "Saved cards could not load.")}</Text>
            <Pressable accessibilityRole="button" onPress={() => void load()} style={styles.control}>
              <Text style={styles.link}>{accountCopy("copy_d8b8392e2c54", "Try again")}</Text>
            </Pressable>
          </View> : cards.length === 0 ? <View style={styles.empty}>
            <Feather name="credit-card" size={32} color={walletForeground('#5F6B5A', dark)} />
            <Text style={styles.title}>{accountCopy("copy_27758b9875dd", "No saved cards yet")}</Text>
          </View> : cards.map(card => (
            <View key={card.id} style={styles.rowCard}>
              <Text style={styles.title}>{card.brand || 'Card'} •••• {card.last4}{card.is_default ? accountCopy("copy_2a7e0b7b2062", " · Default") : ''}</Text>
              {card.expiry_month && card.expiry_year ? <Text style={styles.copy}>{accountCopy("copy_f6725f3af08a", "Expires") + " "}{String(card.expiry_month).padStart(2, '0')}/{String(card.expiry_year).slice(-2)}
              </Text> : null}
              {confirm === card.id ? <View style={styles.actions}>
                <Pressable accessibilityRole="button" disabled={working} onPress={() => setConfirm(null)} style={styles.control}>
                  <Text style={styles.link}>{accountCopy("copy_19766ed6ccb2", "Cancel")}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={working} onPress={() => void update('remove', card.id)} style={styles.control}>
                  <Text style={styles.remove}>{working ? accountCopy("copy_d4b09919ec92", "Removing…") : accountCopy("copy_bb0f9ad6dc33", "Confirm removal")}</Text>
                </Pressable>
              </View> : <View style={styles.actions}>
                {!card.is_default ? <Pressable accessibilityRole="button" disabled={working} onPress={() => void update('default', card.id)} style={styles.control}>
                  <Text style={styles.link}>{accountCopy("copy_d09b4dd6265a", "Set as default")}</Text>
                </Pressable> : null}
                <Pressable accessibilityRole="button" accessibilityLabel={'Remove card ending in ' + card.last4}
                  disabled={working} onPress={() => { setConfirm(card.id); setProblem(''); }} style={styles.control}>
                  <Text style={styles.remove}>{accountCopy("copy_c3812fc4acb8", "Remove")}</Text>
                </Pressable>
              </View>}
            </View>
          ))}
        {problem ? <Text accessibilityRole="alert" style={styles.copy}>{problem}</Text> : null}
        {!loading && !loadError ? <Pressable accessibilityRole="button" disabled={working} onPress={onAddCardPress} style={styles.add}>
          <Text style={styles.addText}>{accountCopy("copy_7a579c0ef722", "Add bank card")}</Text>
        </Pressable> : null}
      </ScrollView>
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  content: { padding: 16, gap: 12 },
  rowCard: { backgroundColor: '#FFFFFF', borderRadius: 12, padding: 14, gap: 5 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 },
  control: { minHeight: 42, justifyContent: 'center' },
  title: { color: '#1A2517', fontSize: 16, fontWeight: '500' },
  copy: { color: '#5F6B5A', fontSize: 14 },
  link: { color: '#385F30', fontSize: 14, fontWeight: '500' },
  remove: { color: '#AE2439', fontSize: 14 },
  empty: { alignItems: 'center', paddingVertical: 24, gap: 12 },
  add: { alignItems: 'center', padding: 13, borderRadius: 12, backgroundColor: '#385F30' },
  addText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500' },
});
