import React, { useCallback } from 'react';
import { Alert, Linking, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StayzBadge } from './stayzBadge';
import { StayzButton } from './stayzButton';
import { StayzCard } from './stayzCard';
import { StayzRow } from './stayzRow';
import { StayzScreen } from './stayzScreen';
import { StayzSection } from './stayzSection';
import { StayzErrorView, StayzSkeleton } from './stayzStates';
import { StayzTxt } from './stayzTxt';
import { useStayzAsync } from './stayzUseAsync';
import { canChange, canExtend, canReview, doorCodeVisible } from './stayzBooking';
import { canCancel, policyText } from './stayzCancellation';
import { fmtDateTime } from './stayzDates';
import { RootProps, RootStackParamList } from './stayzNavigationTypes';
import { useStayzApi } from './stayzApiContext';
import { useStayzSettings } from './stayzSettingsContext';
import { useStayzTheme } from './stayzThemeContext';
import { statusTone } from './stayzMyStaysScreen';
import { hasCoordinates } from './stayzCoordinates';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export const StayzBookingDetailScreen = ({ route }: RootProps<'BookingDetail'>) => {
  const nav = useNavigation<Nav>();
  const { colors } = useStayzTheme();
  const api = useStayzApi();
  const { money } = useStayzSettings();
  const { data: b, loading, error, reload } = useStayzAsync(() => api.getBooking(route.params.id), [api, route.params.id]);

  useFocusEffect(
    useCallback(() => {
      reload();
      const timer=setInterval(reload,15000);
      return()=>clearInterval(timer);
    }, [reload]),
  );

  if (loading && !b)
    return (
      <StayzScreen title="Booking" titleKey="stayz.BookingDetail.title.948e03e7054b">
        <StayzSkeleton height={160} radius={18} />
        <StayzSkeleton height={200} radius={18} />
      </StayzScreen>
    );
  if (error || !b) return <StayzScreen title="Booking" titleKey="stayz.BookingDetail.title.948e03e7054b"><StayzErrorView message={error ?? undefined} onRetry={reload} /></StayzScreen>;

  const code = doorCodeVisible(b);
  const location = { lat: Number(b.lat ?? NaN), lng: Number(b.lng ?? NaN) };
  const message = async () => {
    try {
      const id = await api.startThread(b.listingId, b.title);
      nav.navigate('Chat', { id, title: b.title });
    } catch {
      Alert.alert('Messages unavailable','Could not open the conversation. Please try again.');
    }
  };

  return (
    <StayzScreen title="Booking" titleKey="stayz.BookingDetail.title.948e03e7054b">
      <StayzCard style={{ gap: 8 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <StayzTxt v="h2" style={{ flex: 1 }}>
            {b.title}
          </StayzTxt>
          <StayzBadge label={b.status} tone={statusTone(b.status)} />
        </View>
        <StayzTxt sub>{b.city}</StayzTxt>
        <StayzRow icon="log-in-outline" label="Check-in" sub={fmtDateTime(b.start, b.timeZone)} chevron={false} labelKey="stayz.BookingDetail.label.adc719587244" />
        <StayzRow icon="log-out-outline" label="Check-out" sub={fmtDateTime(b.end, b.timeZone)} chevron={false} labelKey="stayz.BookingDetail.label.93061eff839d" />
        <StayzRow icon="people-outline" label={`${b.guests} guest${b.guests > 1 ? 's' : ''}`} sub={b.roomName} chevron={false} />
      </StayzCard>

      {b.status === 'Upcoming' || b.status === 'Checked in' ? (
        <StayzCard style={{ gap: 6, backgroundColor: code ? colors.tealSoft : colors.card }}>
          <StayzTxt v="h3" cmsKey="stayz.BookingDetail.text.8b83d343f528">Door code</StayzTxt>
          {code && b.doorCode ? (
            <StayzTxt v="hero" color={colors.teal} style={{ letterSpacing: 6 }}>
              {b.doorCode}
            </StayzTxt>
          ) : (
            b.doorCodeConfigured ? <StayzTxt sub cmsKey="stayz.BookingDetail.text.5e11796554f7">Your door code appears 2 hours before check-in.</StayzTxt> : <StayzTxt sub cmsKey="stayz.BookingDetail.text.4a632df83ba6">Message the property for check-in instructions.</StayzTxt>
          )}
        </StayzCard>
      ) : null}

      {b.extension ? (
        <StayzCard style={{ gap: 4, backgroundColor: colors.warnSoft }}>
          <StayzTxt v="h3">Extension {b.extension.status === 'pending' ? 'requested' : b.extension.status}</StayzTxt>
          <StayzTxt sub>
            +{b.extension.units} {b.extension.unit}
            {b.extension.units > 1 ? 's' : ''} · {money(b.extension.price)}
            {b.extension.status === 'pending' ? ' · waiting for the property to confirm' : ''}
          </StayzTxt>
        </StayzCard>
      ) : null}

      {b.change ? (
        <StayzCard style={{ gap: 4, backgroundColor: colors.warnSoft }}>
          <StayzTxt v="h3">Change {b.change.status === 'pending' ? 'requested' : b.change.status}</StayzTxt>
          <StayzTxt sub>
            {fmtDateTime(b.change.start)} → {fmtDateTime(b.change.end)} · {b.change.diff >= 0 ? '+' : '-'}
            {money(Math.abs(b.change.diff))}
          </StayzTxt>
        </StayzCard>
      ) : null}

      <StayzSection title="Payment" titleKey="stayz.BookingDetail.title.7048f38b33f1">
        <StayzCard style={{ gap: 6 }}>
          {b.breakfastAmount > 0 ? <Line label="Breakfast" value={money(b.breakfastAmount)} /> : null}
          {b.cleaning > 0 ? <Line label="Cleaning fee" value={money(b.cleaning)} /> : null}
          {b.discount > 0 ? <Line label="Discount" value={`-${money(b.discount)}`} /> : null}
          <Line label="Total paid (tax included)" value={money(b.total)} bold />
          <Line label="Paid with" value={b.paymentLabel} />
          {b.deposit > 0 ? <Line label="Deposit at property" value={money(b.deposit)} /> : null}
        </StayzCard>
        {b.refund ? (
          <StayzCard style={{ backgroundColor: colors.tealSoft }}>
            <StayzTxt v="h3">Refund {b.refund.status === 'paid' ? 'paid' : 'on its way'}</StayzTxt>
            <StayzTxt sub>
              {money(b.refund.amount)} to your Wantiss Wallet.
            </StayzTxt>
          </StayzCard>
        ) : null}
      </StayzSection>

      {b.special ? (
        <StayzSection title="Your request" titleKey="stayz.BookingDetail.title.73023a399137">
          <StayzTxt sub>{b.special}</StayzTxt>
          <StayzTxt v="small">{b.specialStatus === 'available' ? 'Property marked available' : b.specialStatus === 'unavailable' ? 'Property marked unavailable' : 'Awaiting the property'}</StayzTxt>
          <StayzTxt v="small" sub cmsKey="stayz.BookingDetail.text.fdacf80d77c0">
            Subject to availability. Not guaranteed.
          </StayzTxt>
        </StayzSection>
      ) : null}

      <StayzSection title="Cancellation policy" titleKey="stayz.BookingDetail.title.51d5a0527c80">
        <StayzTxt sub>{policyText(b)}</StayzTxt>
      </StayzSection>

      <View style={{ gap: 10 }}>
        {canExtend(b) ? <StayzButton title="Request an extension" icon="add-circle-outline" onPress={() => nav.navigate('ExtendStay', { id: b.id })} cmsKey="stayz.BookingDetail.title.9b4b3fdd80a6" /> : null}
        {canReview(b) ? <StayzButton title="Write a review" icon="star-outline" onPress={() => nav.navigate('WriteReview', { id: b.id })} cmsKey="stayz.BookingDetail.title.136286bc5a89" /> : null}
        <StayzButton title="Message the property" kind="secondary" icon="chatbubble-ellipses-outline" onPress={message} cmsKey="stayz.BookingDetail.title.16bd00bda12a" />
        {hasCoordinates(location) ? <StayzButton title="Get directions" kind="secondary" icon="navigate-outline" onPress={() => Linking.openURL(`https://www.google.com/maps/search/?api=1&query=${location.lat},${location.lng}`).catch(()=>Alert.alert('Maps unavailable','Try again or use the property address.'))} cmsKey="stayz.BookingDetail.title.46bfe9d07893" /> : null}
        {canChange(b) ? <StayzButton title="Request a change" kind="secondary" icon="swap-horizontal-outline" onPress={() => nav.navigate('ChangeRequest', { id: b.id })} cmsKey="stayz.BookingDetail.title.dab1cccf0c80" /> : null}
        {canCancel(b) ? <StayzButton title="Cancel booking" kind="danger" onPress={() => nav.navigate('CancelBooking', { id: b.id })} cmsKey="stayz.BookingDetail.title.cb33063ef51e" /> : null}
      </View>
    </StayzScreen>
  );
};

const Line = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
  <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
    <StayzTxt sub={!bold} bold={bold}>
      {label}
    </StayzTxt>
    <StayzTxt bold={bold}>{value}</StayzTxt>
  </View>
);
