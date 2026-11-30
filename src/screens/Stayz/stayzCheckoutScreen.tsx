import React from 'react';
import { Switch, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StayzButton } from './stayzButton';
import { StayzCard } from './stayzCard';
import { StayzPaymentIcon } from './stayzPaymentIcon';
import { StayzPriceBreakdown } from './stayzPriceBreakdown';
import { StayzRow } from './stayzRow';
import { StayzScreen } from './stayzScreen';
import { StayzSection } from './stayzSection';
import { StayzErrorView, StayzSkeleton } from './stayzStates';
import { StayzTextField } from './stayzTextField';
import { StayzTxt } from './stayzTxt';
import { useStayzAsync } from './stayzUseAsync';
import { policyText } from './stayzCancellation';
import { fmtDate, fmtDateTime } from './stayzDates';
import { buildInput, stayWindow } from './stayzStay';
import { RootProps, RootStackParamList } from './stayzNavigationTypes';
import { useStayzApi } from './stayzApiContext';
import { useStayzDraft } from './stayzDraftContext';
import { useStayzHost } from './stayzHostContext';
import { useStayzSearch } from './stayzSearchContext';
import { useStayzSettings } from './stayzSettingsContext';
import { useStayzTheme } from './stayzThemeContext';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export const StayzCheckoutScreen = ({ route }: RootProps<'Checkout'>) => {
  const nav = useNavigation<Nav>();
  const { colors } = useStayzTheme();
  const api = useStayzApi();
  const host = useStayzHost();
  const { money } = useStayzSettings();
  const { search } = useStayzSearch();
  const { draft, setDraft } = useStayzDraft();
  const [promoInput,setPromoInput] = React.useState(draft.promoCode??'');
  const promoControls = <View style={{gap:8}}><StayzTextField label="Promotion code" value={promoInput} autoCapitalize="characters" maxLength={24} onChangeText={setPromoInput} labelKey="stayz.Checkout.label.a697d39905a5"/><StayzButton title="Apply code" kind="secondary" onPress={() => setDraft({promoCode:promoInput.trim().toUpperCase(),quoteId:undefined})} cmsKey="stayz.Checkout.title.2ab913027278"/>{draft.promoCode?<StayzButton title="Remove code" kind="ghost" onPress={() => {setPromoInput('');setDraft({promoCode:undefined,quoteId:undefined});}} cmsKey="stayz.Checkout.title.87c3ca57a9b5"/>:null}</View>;
  const listing = useStayzAsync(() => api.getListing(route.params.id), [api, route.params.id]);
  const methods = useStayzAsync(() => api.listPaymentMethods(), [api]);
  const wallet = useStayzAsync(() => api.walletBalance(), [api]);
  useFocusEffect(React.useCallback(() => {
    methods.reload();
    wallet.reload();
  }, [methods.reload, wallet.reload]));
  const l = listing.data;
  const serverQuote = useStayzAsync(() => l ? api.prepareQuote(buildInput(l, search, draft)) : Promise.resolve(null),
    [api, l, search.mode, search.date, search.endDate, search.time, search.hours, search.windowIndex, search.adults, search.children, draft.roomId, draft.roomCount, draft.breakfast, draft.promoCode]);

  if (listing.loading || methods.loading || wallet.loading || serverQuote.loading)
    return (
      <StayzScreen title="Review and pay" titleKey="stayz.Checkout.title.25aa0f37b476">
        <StayzSkeleton height={110} radius={18} />
        <StayzSkeleton height={160} radius={18} />
      </StayzScreen>
    );
  if (listing.error || !l) return <StayzScreen title="Review and pay" titleKey="stayz.Checkout.title.25aa0f37b476"><StayzErrorView message={listing.error ?? undefined} onRetry={listing.reload} /></StayzScreen>;
  if (methods.error || wallet.error) return <StayzScreen title="Review and pay" titleKey="stayz.Checkout.title.25aa0f37b476"><StayzErrorView onRetry={() => { methods.reload(); wallet.reload(); }} /></StayzScreen>;
  if (serverQuote.error || !serverQuote.data) return <StayzScreen title="Review and pay" titleKey="stayz.Checkout.title.25aa0f37b476"><StayzErrorView message={draft.promoCode?'This code or stay is unavailable. Remove the code or try again.':undefined} onRetry={serverQuote.reload} />{promoControls}</StayzScreen>;

  const quote = serverQuote.data;
  const method = (methods.data ?? []).find(m => m.id === draft.methodId) ?? (methods.data ?? [])[0];
  const w = stayWindow(l, search);
  const range = search.mode === 'overnight' || search.mode === 'extended';
  const low = method?.kind === 'wallet' && wallet.data !== null && wallet.data < quote.total;
  const room = l.rooms.find(r => r.id === draft.roomId);

  return (
    <StayzScreen
      title="Review and pay"
      footer={
        <View style={{ gap: 8 }}>
          {low ? (
            <StayzTxt v="small" color={colors.danger}>
              Your Wallet balance ({money(wallet.data ?? 0)}) is lower than the total.
            </StayzTxt>
          ) : null}
          <StayzButton
            title={low ? 'Top up Wallet' : `${l.instant ? 'Pay' : 'Send request and pay'} ${money(quote.total)}`}
            onPress={() => {
              if (low) { nav.navigate('Insufficient', { needed: quote.total - (wallet.data ?? 0), listingId: l.id }); return; }
              setDraft({ quoteId: quote.id });
              nav.navigate('Processing', { id: l.id });
            }}
            disabled={!method}
          />
          <StayzTxt v="small" sub center>Charged in USD · ${quote.total.toFixed(2)}</StayzTxt>
          {!l.instant?<StayzTxt v="small" sub center cmsKey="stayz.Checkout.text.88254acd063e">Unaccepted requests expire at check-in with a full Wallet refund.</StayzTxt>:null}
        </View>
      } titleKey="stayz.Checkout.title.25aa0f37b476">
      <StayzCard style={{ gap: 4 }}>
        <StayzTxt v="h2">{l.title}</StayzTxt>
        <StayzTxt sub>
          {l.type} · {l.city}
        </StayzTxt>
        <View style={{ height: 8 }} />
        <StayzRow icon="calendar-outline" label={range ? `${fmtDate(search.date)} → ${fmtDate(search.endDate)}` : fmtDate(search.date)} sub={`${fmtDateTime(w.start.toISOString(), l.timeZone)} – ${fmtDateTime(w.end.toISOString(), l.timeZone)}`} chevron={false} />
        <StayzRow icon="people-outline" label={`${search.adults + search.children} guest${search.adults + search.children > 1 ? 's' : ''}`} sub={room?`${draft.roomCount??1} × ${room.name}`:undefined} chevron={false} />
      </StayzCard>

      {range && l.breakfast ? (
        <StayzCard style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ flex: 1 }}>
            <StayzTxt v="h3" cmsKey="stayz.Checkout.text.913d33c7fd39">Breakfast</StayzTxt>
            <StayzTxt v="small" sub>
              {draft.breakfast ? 'Included for every guest' : 'Without breakfast'} · +{money(l.breakfast)} per guest, per night
            </StayzTxt>
          </View>
          <Switch value={draft.breakfast} onValueChange={v => setDraft({ breakfast: v })} trackColor={{ true: colors.brand, false: colors.line }} />
        </StayzCard>
      ) : null}

      <StayzSection title="Special request (optional)" titleKey="stayz.Checkout.title.4e09a0295359">
        <StayzTextField value={draft.special} onChangeText={t => setDraft({ special: t })} multiline placeholder="Late arrival, extra bed, quiet room…" maxLength={300} placeholderKey="stayz.Checkout.placeholder.300146f27264" />
        <StayzTxt v="small" sub cmsKey="stayz.Checkout.text.fdacf80d77c0">
          Subject to availability. Not guaranteed.
        </StayzTxt>
      </StayzSection>

      <StayzSection title="Price details" titleKey="stayz.Checkout.title.66a98f7f1b24">
        <StayzCard>
          <StayzPriceBreakdown quote={quote} />
      {promoControls}
          {quote.deposit > 0 ? (
            <StayzTxt v="small" sub style={{ marginTop: 8 }}>
              A deposit of {money(quote.deposit)} is collected by the property at check-in. It is not part of the total above.
            </StayzTxt>
          ) : null}
        </StayzCard>
      </StayzSection>

      <StayzSection title="Payment method" titleKey="stayz.Checkout.title.b948ac04b854">
        <StayzCard>
          {method ? (
            <StayzRow
              label={method.detail ? `${method.label} ${method.detail}` : method.label}
              sub={method.kind === 'wallet' ? `Balance ${money(wallet.data ?? 0)}` : undefined}
              onPress={() => nav.navigate('PaymentMethods')}
              right={<StayzPaymentIcon />}
            />
          ) : null}
        </StayzCard>
        {low ? (
          <View style={{ flexDirection: 'row', gap: 10 }}>
            <StayzButton title="Top up Wallet" kind="secondary" small style={{ flex: 1 }} onPress={host.onOpenWallet} cmsKey="stayz.Checkout.title.0baea7ea2a2d" />
            <StayzButton title="Wallet details" kind="secondary" small style={{ flex: 1 }} onPress={() => nav.navigate('PaymentMethods')} cmsKey="stayz.Checkout.title.5269efa66aca" />
          </View>
        ) : null}
      </StayzSection>

      <StayzSection title="Cancellation" titleKey="stayz.Checkout.title.53c8fc0bacc0">
        <StayzTxt sub>{policyText(l)}</StayzTxt>
        <StayzTxt v="small" sub cmsKey="stayz.Checkout.text.73f67c39f078">
          Eligible refunds return to your Wantiss Wallet.
        </StayzTxt>
      </StayzSection>
    </StayzScreen>
  );
};
