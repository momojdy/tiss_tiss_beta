import { defaultWalletPricing, readWalletPricing } from '../../lib/walletPricingPolicy';
import { useManagedAccountCopy } from "../../lib/useManagedAccountCopy";
import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Linking, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import WalletRemittanceScreen, { remittanceProviders, type RemittanceProvider } from './WalletRemittanceScreen';
import WalletWithdrawalLimit from './WalletWithdrawalLimit';
import { defaultTopupFilters, WalletTopupDirectory, WalletTopupFilterScreen,
  type TopupFilters, type TopupMethod } from './WalletTopupDirectory';
import { WalletMethodList, type WalletMethodIcon } from '../../components/wallet/WalletMethodList';
import { WalletNavIcon } from '../../components/wallet/WalletNavIcon';
import { WalletPageHeader } from '../../components/wallet/WalletPageHeader';
import { supabase } from '../../lib/supabase';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';

export type WalletFundingKind = 'topup' | 'withdraw' | 'utility';
type Method = { id: string; title: string; subtitle?: string; icon: WalletMethodIcon };
type PendingTopup = { id: string; cents: number; version: number };
const titles = { topup: 'Top up', withdraw: 'Withdraw', utility: 'Utility' } as const;
const statusText: Record<string, string> = {
  not_available: 'Card top-ups are currently unavailable.',
  amount_out_of_range: 'Enter an amount within the current card top-up limits.',
  policy_changed: 'Wallet pricing changed. Review the updated fee before continuing.',
  identity_required: 'Verify your identity in Wallet Account to continue.',
  rate_unavailable: 'The HTG exchange rate is unavailable. Try again later.',
  pending_topup: 'You have a pending top-up. Check its status before starting another.',
  awaiting_payment: 'Stripe is waiting for payment confirmation.',
  processing: 'Payment is still being confirmed.',
  held: 'Stripe confirmed payment. The funds are pending release.',
  credited: 'Your top-up was credited.',
  review: 'This top-up is under review.',
  expired: 'This checkout session expired.',
  failed: 'Payment failed. You can start a new top-up.',
  wallet_unavailable: 'This Wallet cannot receive top-ups.',
  temporary_error: 'Could not confirm top-up status. Try again.',
};

function requestKey() {
  return globalThis.crypto?.randomUUID?.()
    ?? 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, letter => {
      const value = Math.floor(Math.random() * 16);
      return (letter === 'x' ? value : (value & 3) | 8).toString(16);
    });
}

export default function WalletFundingScreen({ kind, onBack }: { kind: WalletFundingKind; onBack: () => void }) {
  const accountCopy = useManagedAccountCopy("dictionary.account.wallet.walletfundingscreen");

  const { styles, dark } = useWalletTheme(lightStyles);
  const [available, setAvailable] = useState(false);
  const [loading, setLoading] = useState(kind === 'topup');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [pricing, setPricing] = useState(defaultWalletPricing);
  const [pricingReady, setPricingReady] = useState(false);
  const [reviewing, setReviewing] = useState(false);
  const [methodId, setMethodId] = useState<string | null>(null);
  const [helpOpen, setHelpOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [topupFilters, setTopupFilters] = useState<TopupFilters>(defaultTopupFilters);
  const [topupQuery, setTopupQuery] = useState('');
  const topupScrollMemory = useRef<Partial<Record<TopupFilters['category'], number>>>({});
  const directoryBack = useRef<(() => boolean) | null>(null);
  const registerDirectoryBack = React.useCallback((fn: () => boolean) => { directoryBack.current = fn; return () => { if (directoryBack.current === fn) directoryBack.current = null; }; }, []);
  const [readAttempt, setReadAttempt] = useState(0);
  const [pending, setPending] = useState<PendingTopup | null>(null);
  const [awaitingSettlement, setAwaitingSettlement] = useState(false);
  const locked = useRef(false);

  useEffect(() => {
    if (kind === 'utility') return;
    let active = true;
    void readWalletPricing().then(value => { if (active) { setPricing(value); setPricingReady(true); } }).catch(() => undefined);
    if (kind !== 'topup') return () => { active = false; };
    void (async () => {
      try {
        const { data, error } = await supabase.functions.invoke('wallet-card-topup', { body: { action: 'availability' } });
        if (active) setAvailable(!error && data?.status === 'available');
      } catch {
        if (active) setAvailable(false);
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => { active = false; };
  }, [kind, readAttempt]);

  async function runTopup(action: 'start' | 'status') {
    if (locked.current) return;
    let request = pending;
    if (action === 'start' && !request) {
      if (!pricingReady || !/^\d+(?:\.\d{1,2})?$/.test(amount.trim()) || !Number.isSafeInteger(cents) || cents < pricing.card_min_cents || cents > 2147483647) {
        setMessage('Enter an amount within the current card top-up limits.');
        return;
      }
      if (!reviewing) {
        setMessage('');
        setReviewing(true);
        return;
      }
      request = { id: requestKey(), cents, version: pricing.version };
      setPending(request);
      setAwaitingSettlement(false);
    }
    if (!request) return;
    locked.current = true;
    setBusy(true);
    setMessage('');
    try {
      const { data, error } = await supabase.functions.invoke('wallet-card-topup', {
        body: { action, requestId: request.id, amountCents: request.cents, policyVersion: request.version },
      });
      if (error || typeof data?.status !== 'string') throw error ?? new Error('Invalid top-up status');
      if (data.status === 'checkout') {
        const checkout = new URL(data.url);
        if (checkout.protocol !== 'https:' || checkout.hostname !== 'checkout.stripe.com') throw new Error('Invalid Stripe Checkout URL');
        await Linking.openURL(checkout.href);
        setMessage('Return to Wallet to check your payment status.');
        return;
      }
      if (['processing', 'held', 'review'].includes(data.status)) setAwaitingSettlement(true);
      if (data.status === 'policy_changed') {
        setPending(null);
        setReviewing(false);
        setPricingReady(false);
        try { setPricing(await readWalletPricing()); setPricingReady(true); } catch { /* Checkout must wait for current pricing. */ }
      }
      if (['amount_out_of_range', 'identity_required', 'wallet_unavailable', 'rate_unavailable', 'failed', 'expired', 'credited', 'not_available'].includes(data.status)) {
        setPending(null);
        setReviewing(false);
      }
      setMessage(statusText[data.status] ?? statusText.temporary_error);
    } catch {
      setMessage(statusText.temporary_error);
    } finally {
      locked.current = false;
      setBusy(false);
    }
  }

  const cents = Math.round(Number(amount) * 100);
  const feeCents = Math.round(cents * pricing.card_fee_bps / 10000);
  const money = (minor: number, currency: string) => (minor / 100).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' ' + currency;
  const fee = (bps: number) => (bps / 100).toLocaleString(undefined, { maximumFractionDigits: 2 }) + '%';
  const acrossRails = accountCopy('copy_wallet_funding_unavailable', 'Currently unavailable');
  const topupMethods: TopupMethod[] = [
    {
      id: 'card', title: accountCopy('copy_388869915477', 'Credit or debit card'), icon: 'credit-card',
      availability: loading ? 'checking' : available ? 'available' : 'unavailable',
      subtitle: pending ? accountCopy('copy_wallet_funding_payment_progress', 'Payment in progress')
        : !loading && !available ? acrossRails : undefined,
      onPress: () => setMethodId('card'),
    },
    { id: 'bank', title: accountCopy('copy_d69d587c8165', 'Bank transfer'), subtitle: acrossRails,
      icon: 'bank', availability: 'unavailable', onPress: () => setMethodId('bank') },
    { id: 'mobile', title: accountCopy('copy_449b602f9460', 'Mobile money'), subtitle: acrossRails,
      icon: 'mobile', availability: 'unavailable', onPress: () => setMethodId('mobile') },
    { id: 'digital', title: accountCopy('copy_wallet_funding_digital', 'Digital wallets'), subtitle: acrossRails,
      icon: 'wallet', availability: 'unavailable', onPress: () => setMethodId('digital') },
    ...(['moneygram', 'western_union'] as const).map(id => ({
      id, title: remittanceProviders[id].name, subtitle: accountCopy('copy_wallet_remittance_preview', 'Claim preview'),
      availability: 'unavailable' as const, icon: 'file-text' as const, onPress: () => setMethodId(id),
    })),
  ];
  const withdrawalMethods: Method[] = [
    { id: 'mobile', title: accountCopy('copy_449b602f9460', 'Mobile money'), subtitle: acrossRails, icon: 'mobile' },
    { id: 'bank', title: accountCopy('copy_1b4271352e44', 'Bank account'), subtitle: acrossRails, icon: 'bank' },
  ];
  const methods = kind === 'topup' ? topupMethods : withdrawalMethods;
  const method = methods.find(item => item.id === methodId);
  const isCard = kind === 'topup' && methodId === 'card';
  const topupTerms = methodId === 'card' ? [pricing.card_min_cents, 'USD', pricing.card_fee_bps] as const
    : methodId === 'bank' ? [pricing.bank_min_cents, 'USD', pricing.bank_fee_bps] as const
    : methodId === 'mobile' ? [pricing.mobile_min_cents, 'HTG', pricing.mobile_fee_bps] as const
    : [pricing.digital_min_cents, 'HTG', pricing.digital_fee_bps] as const;
  const infoLabel = accountCopy('copy_wallet_funding_help', 'Top-up help');

  function back() {
    if (locked.current) return;
    if (helpOpen) { setHelpOpen(false); return; }
    if (methodId) { setMethodId(null); return; }
    if (kind === 'topup' && directoryBack.current?.()) return;
    onBack();
  }

  function line(label: string, value: string) {
    return <View style={styles.detailLine}>
      <Text style={styles.copy}>{label}</Text>
      <Text style={styles.value}>{value}</Text>
    </View>;
  }

  if (kind === 'topup' && (methodId === 'moneygram' || methodId === 'western_union')) {
    const provider: RemittanceProvider = methodId;
    return <WalletRemittanceScreen key={provider} provider={provider} onBack={back} />;
  }

  if (filtersOpen) {
    return <WalletTopupFilterScreen methods={topupMethods} filters={topupFilters}
      onBack={() => setFiltersOpen(false)} onApply={filters => {
        topupScrollMemory.current = {};
        setTopupFilters(filters);
        setFiltersOpen(false);
      }} />;
  }

  return (
    <View style={styles.page}>
      <WalletPageHeader title={method?.title ?? (methodId === 'limits' ? accountCopy('copy_wallet_funding_limits', 'Withdrawal limits') : kind === 'topup' ? 'Cash In' : titles[kind])}
        onBack={back} lightTitle={kind === 'topup'} right={kind === 'topup' && !methodId ? (
          <Pressable accessibilityRole="button" accessibilityLabel={infoLabel} accessibilityState={{ expanded: helpOpen }}
            onPress={() => setHelpOpen(value => !value)} hitSlop={5} style={styles.info}>
            <WalletNavIcon name="info" size={21} color={styles.heading.color} />
          </Pressable>
        ) : undefined} />
      {kind === 'topup' && !methodId ? <WalletTopupDirectory methods={topupMethods} filters={topupFilters} query={topupQuery}
        onQuery={setTopupQuery} onFilter={() => setFiltersOpen(true)}
        onCategory={category => setTopupFilters(previous => previous.category === category ? previous : { ...previous, category, methods: [] })}
        onReset={() => { topupScrollMemory.current = {}; setTopupQuery(''); setTopupFilters(defaultTopupFilters); }}
        guideOpen={helpOpen} onGuideClose={() => setHelpOpen(false)} scrollMemory={topupScrollMemory} registerBack={registerDirectoryBack} /> : <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        {kind === 'utility' ? <>
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy('copy_73a424c45214', 'Mobile airtime and data')}</Text>
          <Text style={styles.copy}>{accountCopy('copy_41da1f78b966', 'Provider connection pending')}</Text>
          <Text accessibilityRole="header" style={styles.heading}>{accountCopy('copy_b7072b8e824b', 'Utility bills')}</Text>
          <Text style={styles.copy}>{accountCopy('copy_41da1f78b966', 'Provider connection pending')}</Text>
        </> : methodId === 'limits' ? (
          <WalletWithdrawalLimit pricing={pricingReady ? pricing : null} />
        ) : method ? (
          <>
            {(!isCard || (!reviewing && !pending)) && <View style={styles.details}>
              <View style={styles.methodHeading}>
                <View style={styles.info}><WalletNavIcon name={method.icon} size={22} color={walletForeground('#3F6B37', dark)} /></View>
                <Text accessibilityRole="header" style={styles.heading}>{kind === 'topup'
                  ? accountCopy('copy_wallet_funding_topup_details', 'Top-up details')
                  : accountCopy('copy_wallet_funding_withdrawal_details', 'Withdrawal details')}</Text>
              </View>
              {pricingReady ? <>
                {kind === 'topup' && line(accountCopy('copy_wallet_funding_minimum', 'Minimum top-up'), money(topupTerms[0], topupTerms[1]))}
                {line(accountCopy('copy_wallet_funding_fee', 'Wantiss fee'), fee(kind === 'topup' ? topupTerms[2] : pricing.withdrawal_fee_bps))}
                {kind === 'withdraw' && <Text style={styles.copy}>{accountCopy('copy_wallet_funding_on_top', 'The fee is added to the withdrawal amount.')}</Text>}
              </> : <Text style={styles.copy}>{accountCopy('copy_wallet_funding_pricing_missing', 'Current pricing is unavailable.')}</Text>}
            </View>}
            {!isCard ? (
              <Text style={styles.copy}>{kind === 'withdraw'
                ? accountCopy('copy_wallet_funding_withdraw_pending', 'Withdrawals through this method are currently unavailable.')
                : accountCopy('copy_wallet_funding_topup_pending', 'Top-ups through this method are currently unavailable.')}</Text>
            ) : loading ? <ActivityIndicator color={walletForeground('#3F6B37', dark)} />
              : !available && !pending ? <Text style={styles.copy}>{accountCopy('copy_wallet_funding_card_pending', 'Card top-ups are currently unavailable.')}</Text>
              : <>
                {!reviewing && !pending && <View style={styles.details}>
                  <Text style={styles.value}>{accountCopy('copy_aa86c818d8e3', 'Top-up amount in USD')}</Text>
                  <View style={styles.amountRow}>
                    <Text style={styles.currency}>$</Text>
                    <TextInput accessibilityLabel={accountCopy('copy_aa86c818d8e3', 'Top-up amount in USD')}
                      placeholder="0.00" placeholderTextColor={styles.copy.color}
                      keyboardType="decimal-pad" value={amount} onChangeText={value => { setAmount(value); setMessage(''); }} style={styles.input} />
                  </View>
                </View>}
                {(reviewing || pending) && <View style={styles.details}>
                  <Text accessibilityRole="header" style={styles.heading}>{accountCopy('copy_wallet_funding_review', 'Review top-up')}</Text>
                  {line(accountCopy('copy_wallet_funding_credit', 'Wallet credit'), money(cents, 'USD'))}
                  {line(accountCopy('copy_wallet_funding_fee', 'Wantiss fee'), money(feeCents, 'USD'))}
                  {line(accountCopy('copy_wallet_funding_total', 'Total to pay'), money(cents + feeCents, 'USD'))}
                </View>}
                {!pricingReady && !pending && <Pressable accessibilityRole="button" onPress={() => setReadAttempt(value => value + 1)} style={styles.link}>
                  <Text style={styles.linkText}>{accountCopy('copy_d8b8392e2c54', 'Try again')}</Text>
                </Pressable>}
                {available && (pricingReady || pending) && !(pending && awaitingSettlement) && <Pressable accessibilityRole="button" disabled={busy} onPress={() => void runTopup('start')} style={styles.button}>
                  <Text style={styles.buttonText}>{busy ? accountCopy('copy_4660a983366f', 'Please wait…')
                    : pending ? accountCopy('copy_36aae5c6c779', 'Resume Stripe checkout')
                    : reviewing ? accountCopy('copy_0c45ad0c9a4d', 'Continue to Stripe') : accountCopy('copy_wallet_funding_review', 'Review top-up')}</Text>
                </Pressable>}
                {pending ? <Pressable accessibilityRole="button" disabled={busy} onPress={() => void runTopup('status')} style={styles.link}>
                  <Text style={styles.linkText}>{accountCopy('copy_ae1b6f51f5f5', 'Check payment status')}</Text>
                </Pressable> : reviewing && <Pressable accessibilityRole="button" onPress={() => setReviewing(false)} style={styles.link}>
                  <Text style={styles.linkText}>{accountCopy('copy_wallet_funding_edit', 'Edit amount')}</Text>
                </Pressable>}
                {message ? <Text accessibilityLiveRegion="polite" style={styles.copy}>{message}</Text> : null}
              </>}
          </>
        ) : (
          <>
            <Text accessibilityRole="header" style={styles.heading}>{accountCopy('copy_wallet_funding_where', 'Where to withdraw')}</Text>
            <WalletMethodList methods={withdrawalMethods.map(item => ({ ...item, onPress: () => setMethodId(item.id) }))} />
            <WalletMethodList methods={[{ id: 'limits', icon: 'shield',
              title: accountCopy('copy_wallet_funding_limits', 'Withdrawal limits'), onPress: () => setMethodId('limits') }]} />
          </>
        )}
      </ScrollView>}
    </View>
  );
}

const lightStyles = StyleSheet.create({
  page: { flex: 1, backgroundColor: '#F5F8F3' },
  content: { padding: 18, paddingBottom: 32, gap: 14 },
  heading: { color: '#1A2517', flexShrink: 1, fontSize: 19, fontWeight: '500' },
  copy: { color: '#5F6B5A', fontSize: 14, lineHeight: 21, flexShrink: 1 },
  info: { width: 38, height: 38, borderRadius: 12, backgroundColor: '#DCE8D2', justifyContent: 'center', alignItems: 'center' },
  details: { padding: 16, gap: 12, backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: '#E4EAE1' },
  methodHeading: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  detailLine: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 12, paddingVertical: 3 },
  value: { color: '#1A2517', fontSize: 15, fontWeight: '500', flexShrink: 1 },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 8, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#D3DECB' },
  currency: { color: '#3F6B37', fontSize: 25 },
  input: { flex: 1, minHeight: 52, fontSize: 30, color: '#1A2517' },
  button: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: '#3F6B37', paddingHorizontal: 14 },
  buttonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '500', textAlign: 'center' },
  link: { minHeight: 44, justifyContent: 'center', alignItems: 'center' },
  linkText: { color: '#3F6B37', fontSize: 15, fontWeight: '500' },
});
