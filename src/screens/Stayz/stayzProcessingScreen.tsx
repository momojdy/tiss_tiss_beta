import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StayzButton } from './stayzButton';
import { StayzScreen } from './stayzScreen';
import { StayzStateView } from './stayzStates';
import { StayzTxt } from './stayzTxt';
import { buildInput } from './stayzStay';
import { RootProps, RootStackParamList } from './stayzNavigationTypes';
import { useStayzApi } from './stayzApiContext';
import { useStayzDraft } from './stayzDraftContext';
import { useStayzSearch } from './stayzSearchContext';
import { useStayzTheme } from './stayzThemeContext';

type Nav = NativeStackNavigationProp<RootStackParamList>;
type Fail = 'declined' | 'unavailable' | 'auth' | 'network' | 'insufficient_balance';

const COPY: Record<Fail, { title: string; body: string }> = {
  declined: { title: 'Payment was declined', body: 'Payment could not be completed. Check your Wallet before returning to checkout.' },
  unavailable: { title: 'Review your stay', body: 'This quote is no longer available. Review your dates and price again.' },
  auth: { title: 'Sign in required', body: 'Sign in to your Wantiss account to book this stay.' },
  network: { title: 'Booking status unknown', body: 'Check My stays before trying again.' },
  insufficient_balance: { title: 'Insufficient wallet balance', body: 'Your wallet balance is too low for this booking. Top up your Wallet to continue.' },
};

export const StayzProcessingScreen = ({ route }: RootProps<'Processing'>) => {
  const nav = useNavigation<Nav>();
  const { colors } = useStayzTheme();
  const api = useStayzApi();
  const { search } = useStayzSearch();
  const { draft } = useStayzDraft();
  const [fail, setFail] = useState<Fail | null>(null);
  const started = useRef(false);
  const active = useRef(true);
  useEffect(() => { active.current=true;return()=>{active.current=false;}; }, []);
  useFocusEffect(useCallback(() => {
    if(fail)return;
    const subscription=BackHandler.addEventListener('hardwareBackPress',()=>true);
    return()=>subscription.remove();
  },[fail]));

  const run = useCallback(async () => {
    setFail(null);
    let timedOut=false;
    const deadline=setTimeout(()=>{timedOut=true;if(active.current)setFail('network');},30000);
    try {
      const l = await api.getListing(route.params.id);
      if(!active.current||timedOut)return;
      const input = buildInput(l, search, draft);
      const r = await api.createBooking(input);
      if (!active.current||timedOut) return;
      if (r.ok) {
        nav.replace('Confirmation', { id: r.booking.id });
        return;
      }
      if (r.reason === 'insufficient_balance') {
        nav.replace('Insufficient', { needed: r.needed ?? input.quote.total, listingId: l.id });
        return;
      }
      setFail(r.reason);
    } catch {
      if(active.current)setFail('network');
    } finally {
      clearTimeout(deadline);
    }
  }, [api, draft, nav, route.params.id, search]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    run();
  }, [run]);

  if (fail)
    return (
      <StayzScreen title="Payment" scroll={false} titleKey="stayz.Processing.title.7048f38b33f1">
        <StayzStateView icon="alert-circle-outline" tone="danger" title={COPY[fail].title} body={COPY[fail].body} />
        <View style={{ padding: 16, gap: 10 }}>
          {fail === 'network' ? <StayzButton title="Check my stays" onPress={() => nav.navigate('Tabs', { screen: 'Stays' })} cmsKey="stayz.Processing.title.60c0a9972dc7" /> : null}
          {fail === 'declined' ? <StayzButton title="Back to checkout" onPress={() => nav.replace('Checkout', { id: route.params.id })} cmsKey="stayz.Processing.title.a3a8adc7db9f" /> : null}
          <StayzButton title="Back to stay" kind="secondary" onPress={() => nav.replace('Property', { id: route.params.id })} cmsKey="stayz.Processing.title.fb48d37410fa" />
        </View>
      </StayzScreen>
    );

  return (
    <StayzScreen back={false} menu={false} scroll={false} contentStyle={{ alignItems: 'center', justifyContent: 'center', gap: 16 }}>
      <ActivityIndicator size="large" color={colors.brand} />
      <StayzTxt v="h2" cmsKey="stayz.Processing.text.15cd550ce27e">Processing your payment</StayzTxt>
      <StayzTxt sub center cmsKey="stayz.Processing.text.6460cab0555b">
        Please do not close the app.
      </StayzTxt>
    </StayzScreen>
  );
};
