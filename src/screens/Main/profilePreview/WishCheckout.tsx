import { useManagedAccountCopy } from "../../../lib/useManagedAccountCopy";
import { useEffect, useState, type ComponentProps } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { supabase } from '../../../lib/supabase';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import WalletBalance from '../../../components/wallet/WalletBalance';
import WalletAddNewCardScreen from '../../Wallet/WalletAddNewCardScreen';
import WalletLifecycleScreen from '../../Wallet/WalletLifecycleScreen';
import { Glyph, type Palette } from './profilePrimitives';
import { formatWishPrice, WishPriceBreakdown } from './WishCards';

type SavedCard = { id: string; brand: string | null; last4: string; is_default: boolean };
type PaymentDetails = { balance: number | null; cards: SavedCard[] | null };
type GiftAmounts = { subtotal: number; deliveryFee: number; serviceFee: number; total: number };
type CheckoutPane = 'payment' | 'wallet' | 'card' | 'review' | 'create-wallet';

export function WishCheckout({ c, name, amounts, viewerId, busy, error, onBack, onPay }: {
  c: Palette; name: string; amounts: GiftAmounts; viewerId: string; busy?: boolean; error?: string;
  onBack: () => void; onPay: () => void;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.social.wishcheckout");

  const { t, locale } = useWantissLanguage();
  const { bottom } = useSafeAreaInsets();
  const { total } = amounts;
  const [details, setDetails] = useState<PaymentDetails>();
  const [loadFailed, setLoadFailed] = useState(false);
  const [pane, setPane] = useState<CheckoutPane>('payment');
  const [revision, setRevision] = useState(0);
  const money = (amount: number) => formatWishPrice(amount, locale);
  const reload = () => {
    setDetails(undefined);
    setLoadFailed(false);
    setRevision(value => value + 1);
  };

  useEffect(() => {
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

  const close = () => {
    if (busy) return;
    switch (pane) {
      case 'create-wallet':
      case 'card':
        setPane('wallet');
        reload();
        break;
      case 'wallet':
        setPane('payment');
        reload();
        break;
      case 'review':
        setPane('payment');
        break;
      default:
        onBack();
    }
  };
  const balance = details?.balance;
  const canPay = balance != null && balance >= total;
  const cards = details?.cards;
  const hasWallet = balance != null;
  const balanceLabel = hasWallet ? accountCopy("copy_d05e07b7c14e", t('Balance')) + ' ' + money(balance) :
    loadFailed ? accountCopy("copy_23fe9ec0df0e", t('Balance unavailable')) : details ? accountCopy("copy_570799cfa075", t('Wallet not created')) : accountCopy("copy_2fa6bbb351d0", t('Loading balance…'));
  const walletLink = () => setPane('wallet');
  const paymentError = loadFailed ? <View style={styles.notice}>
    <Text accessibilityRole="alert" style={{ color: c.ink }}>{accountCopy("copy_0f3f7feb2809", t('Could not load payment details.'))}</Text>
    <CheckoutLink label={accountCopy("copy_d8b8392e2c54", t('Try again'))} c={c} onPress={reload} />
  </View> : null;

  return <Modal animationType="slide" onRequestClose={close} visible>
    {pane === 'create-wallet' ? (
      <WalletLifecycleScreen opening onBack={() => setPane('wallet')}
        onComplete={() => { setPane('wallet'); reload(); }} />
    ) : pane === 'card' ? <View style={styles.page} testID="wish-add-card-page"><WalletAddNewCardScreen onBack={close} /></View> :
      <View style={[styles.page, { backgroundColor: c.surface }]}
        testID={pane === 'wallet' ? 'wish-wallet-page' : pane === 'review' ? 'wish-review-page' : 'wish-payment-page'}>
        <CheckoutHeader c={c} title={t(pane === 'wallet' ? 'Wallet and payments' : 'Checkout')} onBack={close} />
        <ScrollView contentContainerStyle={[styles.content, { paddingBottom: pane === 'wallet' ? bottom + 20 : 20 }]}>
          {pane === 'wallet' ? <>
            {hasWallet ? <View>
              <View style={styles.balanceCard}>
                <WalletBalance height={178}
                  contentLabel={(_, fallback) => t(fallback)} />
              </View>
              <CheckoutLink c={c} label={accountCopy("copy_79f52e0ce619", t('Top up'))} icon="plus" disabled />
              <Text style={[styles.hint, { color: c.muted }]}>{accountCopy("copy_5e6c952f6902", t('Wallet top-up is currently unavailable.'))}</Text>
            </View> : null}
            {paymentError}
            {!hasWallet && !details && !loadFailed ? <ActivityIndicator color={c.accent} /> : null}
            {details && details.balance == null ? <View style={styles.notice}>
              <Text style={[styles.label, { color: c.ink }]}>{accountCopy("copy_570799cfa075", t('Wallet not created'))}</Text>
              <CheckoutButton c={c} label={accountCopy("copy_40a49ea198af", t('Create wallet'))} onPress={() => setPane('create-wallet')} />
            </View> : null}
            <Text style={[styles.heading, styles.savedHeading, { color: c.ink }]}>{accountCopy("copy_07a91c61abd8", t('Saved cards'))}</Text>
            {cards?.map(card => <View key={card.id} style={[styles.savedCard, { backgroundColor: c.raised }]}>
              <MaterialCommunityIcons name="credit-card-outline" size={24} color={c.accent} />
              <Text style={[styles.label, styles.fill, { color: c.ink }]}>{(card.brand || accountCopy("copy_be3702e3f1af", t('Card'))) + ' •••• ' + card.last4}</Text>
              {card.is_default ? <Text style={{ color: c.muted }}>{accountCopy("copy_21b111cbfe6e", t('Default'))}</Text> : null}
            </View>)}
            {cards?.length === 0 ? <View style={styles.emptyCards}>
              <View style={[styles.emptyIcon, { backgroundColor: c.pink }]}>
                <MaterialCommunityIcons name="credit-card-outline" size={28} color={c.accent} />
              </View>
              <Text style={[styles.heading, { color: c.ink }]}>{accountCopy("copy_27758b9875dd", t('No saved cards yet'))}</Text>
              <Text style={[styles.emptyCopy, { color: c.muted }]}>{accountCopy("copy_18efc2450a55", t('Cards you add will appear here.'))}</Text>
            </View> : null}
            {details?.cards === null ? <Text style={{ color: c.muted }}>{accountCopy("copy_1f8e97a3b25b", t('Saved cards could not be loaded.'))}</Text> : null}
            <CheckoutButton c={c} label={'+ ' + accountCopy("copy_be8f51d20dd8", t('Add a card'))} disabled={!details || !hasWallet || busy}
              onPress={() => setPane('card')} />
            <Text style={[styles.hint, { color: c.muted }]}>{accountCopy("copy_7c06e03725d0", t('Gifts are paid with Wantiss Wallet.'))}</Text>
          </> : <>
            <CheckoutProgress c={c} review={pane === 'review'} />
            {pane === 'payment' ? <>
              <Text style={[styles.heading, { color: c.ink }]}>{accountCopy("copy_b948ac04b854", t('Payment method'))}</Text>
              <PaymentOption c={c} icon="wallet-outline" label={accountCopy("copy_91f9d270d6a4", t('Wantiss Wallet'))} description={balanceLabel} selected />
              <PaymentOption c={c} icon="credit-card-outline" label={accountCopy("copy_899a47a11bb7", t('Credit / debit card'))}
                description={cards?.length ? accountCopy("copy_24d874d282a2", t('Manage saved cards')) : accountCopy("copy_be8f51d20dd8", t('Add a card'))} onPress={walletLink} />
              <PaymentOption c={c} icon="shopping-outline" label={accountCopy("copy_f68cae27c6af", t('Cash on Delivery'))}
                description={accountCopy("copy_b6ad019bd1f7", t('Unavailable for gifts'))} disabled />
              {paymentError}
              {hasWallet && balance < total ? <View style={styles.notice}>
                <Text accessibilityRole="alert" style={[styles.label, { color: c.accent }]}>{accountCopy("copy_39d7058e7b23", t('Insufficient wallet balance'))}</Text>
                <Text style={[styles.hint, { color: c.muted }]}>{accountCopy("copy_2ef5c525de36", t('Balance: {balance} · Add at least {amount} to continue.'))
                  .replace('{balance}', money(balance)).replace('{amount}', money(total - balance))}</Text>
              </View> : null}
              <CheckoutLink c={c} label={accountCopy("copy_b4b9aec82462", t('Open Wallet'))} onPress={walletLink} />
            </> : <>
              <Text style={[styles.heading, { color: c.ink }]}>{accountCopy("copy_ac33713541b0", t('Review gift'))}</Text>
              <View style={[styles.review, { borderColor: c.line }]}>
                <Text style={[styles.label, { color: c.ink }]}>{name}</Text>
                <WishPriceBreakdown c={c} {...amounts} />
              </View>
              <Text style={{ color: c.muted }}>{accountCopy("copy_b948ac04b854", t('Payment method')) + ' · ' + accountCopy("copy_91f9d270d6a4", t('Wantiss Wallet'))}</Text>
              {error ? <Text accessibilityRole="alert" style={{ color: c.ink }}>{t(error)}</Text> : null}
            </>}
          </>}
        </ScrollView>
        {pane !== 'wallet' ? <View style={[styles.footer, { borderColor: c.line, paddingBottom: bottom + 12 }]}>
          {pane === 'payment' ?
            <CheckoutButton c={c} label={accountCopy("copy_31fbef162594", t('Continue'))} primary disabled={!canPay || busy} onPress={() => setPane('review')} /> :
            <CheckoutButton c={c} label={t(busy ? 'Processing…' : 'Buy with Wantiss Wallet')}
              primary disabled={!canPay || busy} onPress={onPay} />}
        </View> : null}
      </View>}
  </Modal>;
}

function CheckoutHeader({ c, title, onBack }: { c: Palette; title: string; onBack: () => void }) {
  const accountCopy = useManagedAccountCopy("dictionary.account.social.wishcheckout");

  const { t } = useWantissLanguage();
  const { top } = useSafeAreaInsets();
  return <>
    <View style={[styles.header, { paddingTop: top + 12 }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={accountCopy("copy_76900f1bfd16", t('Back'))} onPress={onBack}
        style={[styles.back, { backgroundColor: c.raised }]}>
        <Glyph name="back" color={c.ink} size={21} />
      </Pressable>
      <Text accessibilityRole="header" style={[styles.headerTitle, { color: c.ink }]}>{title}</Text>
    </View>
    <View style={[styles.headerStripe, { backgroundColor: c.accent }]} />
  </>;
}

function CheckoutProgress({ c, review }: { c: Palette; review: boolean }) {
  const { t } = useWantissLanguage();
  return <View style={styles.progress} accessibilityLabel={t(review ? 'Review' : 'Payment method')}>
    {(['Gift', 'Delivery', 'Payment method', 'Review'] as const).map((label, index) => <View key={label} style={styles.step}>
      <View style={[styles.progressBar, { backgroundColor: index < 3 || review ? c.accent : c.line }]} />
      <Text style={[styles.stepLabel, { color: c.ink }]}>{t(label)}</Text>
    </View>)}
  </View>;
}

function PaymentOption({ c, icon, label, description, selected = false, disabled, onPress }: {
  c: Palette; icon: ComponentProps<typeof MaterialCommunityIcons>['name']; label: string; description: string;
  selected?: boolean; disabled?: boolean; onPress?: () => void;
}) {
  const contents = <>
    <View style={[styles.radio, { borderColor: selected ? c.accent : c.line }, selected && { borderWidth: 6 }]} />
    <MaterialCommunityIcons name={icon} size={21} color={c.ink} />
    <View style={styles.fill}>
      <Text style={[styles.label, { color: c.ink }]}>{label}</Text>
      <Text style={[styles.hint, { color: c.muted }]}>{description}</Text>
    </View>
  </>;
  const style = [styles.option, { borderColor: selected ? c.accent : c.line, backgroundColor: selected ? c.pink : c.surface }];
  if (selected) return <View accessible accessibilityRole="radio" accessibilityState={{ checked: true }}
    accessibilityLabel={label + ', ' + description} style={style}>{contents}</View>;
  return <Pressable accessibilityRole={disabled ? 'radio' : 'button'} disabled={disabled}
    accessibilityState={disabled ? { checked: false, disabled: true } : undefined}
    accessibilityLabel={label + ', ' + description} onPress={onPress} style={style}>{contents}</Pressable>;
}

function CheckoutLink({ c, label, icon, onPress, disabled }: {
  c: Palette; label: string; icon?: 'plus'; onPress?: () => void; disabled?: boolean;
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
    style={[styles.link, disabled && styles.disabled]}>
    {icon ? <MaterialCommunityIcons name={icon} size={19} color={c.accent} /> : null}
    <Text style={[styles.label, { color: c.accent }]}>{label}</Text>
  </Pressable>;
}

function CheckoutButton({ c, label, onPress, disabled, primary = false }: {
  c: Palette; label: string; onPress?: () => void; disabled?: boolean; primary?: boolean;
}) {
  return <Pressable accessibilityRole="button" onPress={onPress} disabled={disabled}
    style={[styles.button, { backgroundColor: primary ? c.accent : c.raised }, disabled && styles.disabled]}>
    <Text style={[styles.label, { color: primary ? c.bg : c.ink }]}>{label}</Text>
  </Pressable>;
}

const styles = StyleSheet.create({
  page: { flex: 1 },
  header: { paddingHorizontal: 16, paddingBottom: 10, gap: 11, flexDirection: 'row', alignItems: 'center' },
  back: { width: 42, height: 42, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  headerTitle: { flex: 1, fontSize: 20, fontWeight: '600' },
  headerStripe: { height: 18 },
  content: { padding: 16, gap: 10 },
  fill: { flex: 1, minWidth: 0, gap: 2 },
  heading: { fontSize: 16, fontWeight: '600' },
  label: { fontSize: 15, fontWeight: '600' },
  hint: { fontSize: 13, lineHeight: 18 },
  progress: { flexDirection: 'row', gap: 7, marginBottom: 1 },
  step: { flex: 1, gap: 6, alignItems: 'center' },
  progressBar: { height: 5, borderRadius: 10, alignSelf: 'stretch' },
  stepLabel: { fontSize: 12, fontWeight: '500', textAlign: 'center' },
  option: { minHeight: 61, borderRadius: 17, borderWidth: 1, flexDirection: 'row',
    alignItems: 'center', paddingHorizontal: 14, paddingVertical: 11, gap: 12 },
  radio: { width: 21, height: 21, borderWidth: 2, borderRadius: 11 },
  notice: { marginTop: 8, gap: 3 },
  review: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 12, padding: 14, gap: 12 },
  balanceCard: { marginHorizontal: -15, marginTop: -13 },
  savedHeading: { marginTop: 12 },
  savedCard: { padding: 12, borderRadius: 12, flexDirection: 'row', alignItems: 'center', gap: 9 },
  emptyCards: { minHeight: 156, alignItems: 'center', justifyContent: 'center', gap: 8, paddingHorizontal: 8 },
  emptyIcon: { width: 48, height: 38, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  emptyCopy: { fontSize: 14, textAlign: 'center' },
  link: { alignSelf: 'flex-start', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5 },
  footer: { borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, paddingTop: 12 },
  button: { minHeight: 53, justifyContent: 'center', alignItems: 'center', borderRadius: 16, paddingHorizontal: 10 },
  disabled: { opacity: 0.5 },
});
