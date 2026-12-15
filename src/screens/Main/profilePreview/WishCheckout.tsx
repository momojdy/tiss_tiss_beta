import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import WalletAddNewCardScreen from '../../Wallet/WalletAddNewCardScreen';
import { Header, type Palette } from './profilePrimitives';
import { formatWishPrice } from './WishCards';

type SavedCard = { id: string; brand: string | null; last4: string; is_default: boolean };
type PaymentDetails = { balance: number | null; cards: SavedCard[] | null };

export function WishCheckout({ c, name, total, viewerId, busy, error, onBack, onPay }: {
  c: Palette; name: string; total: number; viewerId?: string; busy?: boolean; error?: string;
  onBack: () => void; onPay?: () => void;
}) {
  const { t, locale } = useWantissLanguage();
  const { bottom } = useSafeAreaInsets();
  const sample = !viewerId;
  const [details, setDetails] = useState<PaymentDetails>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [walletError, setWalletError] = useState(false);
  const [creating, setCreating] = useState(false);
  const [addCard, setAddCard] = useState(false);
  const [revision, setRevision] = useState(0);
  const money = (amount: number) => formatWishPrice(amount, locale);
  const reload = () => {
    setDetails(undefined);
    setLoadFailed(false);
    setRevision(value => value + 1);
  };

  useEffect(() => {
    if (!viewerId) return;
    let active = true;
    void (async () => {
      try {
        const { data: auth, error } = await supabase.auth.getUser();
        if (error || auth.user?.id !== viewerId) throw error ?? new Error('Account changed');
        const [wallet, methods] = await Promise.all([
          supabase.from('wallets').select('id,balance').eq('user_id', viewerId).maybeSingle(),
          supabase.rpc('get_my_payment_methods'),
        ]);
        const value = wallet.data?.balance;
        const balance = value == null ? null : Number(value);
        if (wallet.error || (wallet.data && (value == null || !Number.isFinite(balance)))) {
          throw wallet.error ?? new Error('Balance unavailable');
        }
        if (active) setDetails({
          balance,
          cards: !methods.error && Array.isArray(methods.data) ? methods.data : null,
        });
      } catch {
        if (active) setLoadFailed(true);
      }
    })();
    return () => { active = false; };
  }, [viewerId, revision]);

  async function createWallet() {
    if (creating) return;
    setCreating(true);
    setWalletError(false);
    try {
      const { data: auth, error: authError } = await supabase.auth.getUser();
      if (authError || auth.user?.id !== viewerId) throw authError ?? new Error('Account changed');
      const { error } = await supabase.rpc('ensure_my_wallet');
      if (error) throw error;
      reload();
    } catch {
      setWalletError(true);
    } finally {
      setCreating(false);
    }
  }

  const close = () => {
    if (busy || creating) return;
    if (addCard) {
      setAddCard(false);
      reload();
    } else onBack();
  };
  const balance = sample ? total + 15 : details?.balance;
  const canPay = !sample && !!onPay && balance != null && balance >= total;
  const cards = sample ? [{ id: 'sample-card', brand: 'Visa', last4: '4242', is_default: true }] : details?.cards;

  return <Modal animationType="slide" onRequestClose={close} visible>
    {addCard ? <View style={styles.page} testID="wish-add-card-page"><WalletAddNewCardScreen onBack={close} /></View> : <View style={[styles.page, { backgroundColor: c.bg }]} testID="wish-payment-page">
      <Header c={c} title={t('Gift checkout')} back={close} />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: bottom + 20 }]}>
        <View style={styles.row}>
          <View style={styles.fill}>
            <Text style={[styles.heading, { color: c.ink }]}>{name}</Text>
            {sample ? <Text style={{ color: c.muted }}>{t('Sample checkout')}</Text> : null}
          </View>
          <Text style={[styles.heading, { color: c.accent }]}>{money(total)}</Text>
        </View>
        {loadFailed ? <View>
          <Text accessibilityRole="alert" style={{ color: c.ink }}>{t('Could not load payment details.')}</Text>
          <CheckoutButton label={t('Try again')} c={c} onPress={reload} />
        </View> : !sample && !details ? <ActivityIndicator color={c.accent} /> : null}
        <Text style={[styles.heading, { color: c.ink }]}>{t('Payment method')}</Text>
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
          <View style={styles.row}>
            <MaterialCommunityIcons name="wallet-outline" size={22} color={c.accent} />
            <View style={styles.fill}>
              <Text style={[styles.label, { color: c.ink }]}>{t('Wantiss Wallet')}</Text>
              {balance != null ? <Text style={{ color: c.muted }}>{t('Balance') + ' ' + money(balance)}</Text> :
                details ? <Text style={{ color: c.muted }}>{t('Wallet not created')}</Text> : null}
            </View>
            <CheckoutButton label={t('Top up')} c={c} disabled />
          </View>
          <Text style={{ color: c.muted }}>{t('Wallet top-up is currently unavailable.')}</Text>
          {!sample && details && details.balance == null ?
            <CheckoutButton label={t('Create wallet')} c={c} disabled={creating} onPress={() => void createWallet()} /> : null}
          {walletError ? <Text accessibilityRole="alert" style={{ color: c.ink }}>{t('Could not create your wallet.')}</Text> : null}
          {balance != null && balance < total ?
            <Text style={{ color: c.muted }}>{t('Additional funds needed') + ' ' + money(total - balance)}</Text> : null}
        </View>
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
          <Text style={[styles.label, { color: c.ink }]}>{t('Credit / debit card')}</Text>
          {cards?.map(card => <View key={card.id} style={[styles.savedCard, { backgroundColor: c.pink }]}>
            <MaterialCommunityIcons name="credit-card-outline" size={21} color={c.accent} />
            <Text style={[styles.label, { color: c.ink }]}>{(card.brand || t('Card')) + ' •••• ' + card.last4}</Text>
            {card.is_default ? <Text style={{ color: c.muted }}>{t('Default')}</Text> : null}
          </View>)}
          {cards?.length === 0 ? <Text style={{ color: c.muted }}>{t('No saved cards yet.')}</Text> : null}
          {details?.cards === null ? <Text style={{ color: c.muted }}>{t('Saved cards could not be loaded.')}</Text> : null}
          <Text style={{ color: c.muted }}>{t('Direct card payments are currently unavailable for gifts.')}</Text>
          <CheckoutButton c={c} label={t('Add a card')} disabled={sample || !details || balance == null || busy}
            onPress={() => setAddCard(true)} />
        </View>
        <View style={[styles.card, { backgroundColor: c.surface, borderColor: c.line }]}>
          <Text style={[styles.label, { color: c.ink }]}>{t('Other payment methods')}</Text>
          {([
            { label: 'Cash on delivery', icon: 'cash' },
            { label: 'Mobile wallet', icon: 'cellphone' },
          ] as const).map(method => <View key={method.label} style={styles.row}>
            <MaterialCommunityIcons name={method.icon} size={21} color={c.muted} />
            <View style={styles.fill}>
              <Text style={[styles.label, { color: c.ink }]}>{t(method.label)}</Text>
              <Text style={{ color: c.muted }}>{t('Unavailable for gifts')}</Text>
            </View>
          </View>)}
        </View>
        {error ? <Text accessibilityRole="alert" style={{ color: c.ink }}>{t(error)}</Text> : null}
        <CheckoutButton c={c} label={sample ? t('Close sample checkout') : busy ? t('Processing…') : t('Buy with Wantiss Wallet')}
          primary disabled={!sample && (!canPay || busy)} onPress={sample ? onBack : onPay} />
      </ScrollView>
    </View>}
  </Modal>;
}

function CheckoutButton({ c, label, onPress, disabled, primary = false }: {
  c: Palette; label: string; onPress?: () => void; disabled?: boolean; primary?: boolean;
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
    style={[styles.button, { backgroundColor: primary ? c.accent : c.pink }, disabled && styles.disabled]}>
    <Text style={[styles.label, { color: primary ? c.bg : c.accent }]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  content: { padding: 16, gap: 14 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 9 },
  fill: { flex: 1, minWidth: 0, gap: 3 },
  heading: { fontSize: 17, fontWeight: '600' },
  label: { fontSize: 14, fontWeight: '600' },
  card: { padding: 12, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, gap: 9 },
  savedCard: { padding: 11, borderRadius: 8, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8 },
  button: { minHeight: 44, justifyContent: 'center', alignItems: 'center', borderRadius: 8, paddingHorizontal: 10 },
  disabled: { opacity: 0.48 },
});
