import {noticeText,noticeDisplay} from '../../lib/notificationCopy';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import {indicator} from '../../shared/featurePalette/contract';
import {useFeaturePalette} from '../../shared/featurePalette/useFeaturePalette';
import React, { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StayzCard } from './stayzCard';
import { StayzScreen } from './stayzScreen';
import { StayzErrorView, StayzListSkeleton, StayzStateView } from './stayzStates';
import { StayzTxt } from './stayzTxt';
import { useStayzAsync } from './stayzUseAsync';
import { RootStackParamList } from './stayzNavigationTypes';
import { useStayzApi } from './stayzApiContext';
import { useStayzTheme } from './stayzThemeContext';

type Nav = NativeStackNavigationProp<RootStackParamList>;

export const StayzNotificationsScreen = () => {
  const nav = useNavigation<Nav>();
  const { colors, isDark } = useStayzTheme();
  const palette = useFeaturePalette('stayz', isDark);
  const api = useStayzApi();
  const {locale}=useWantissLanguage();
  const nt = (source: string) => noticeText(locale,source);
  const { data, loading, error, reload } = useStayzAsync(() => api.listNotices(), [api]);

  useEffect(() => {
    if (data && data.some(n => !n.read)) api.markNoticesRead().catch(() => undefined);
  }, [api, data]);

  return (
    <StayzScreen title={nt("Notifications")}>
      {loading && !data ? (
        <StayzListSkeleton count={3} />
      ) : error ? (
        <StayzErrorView message={nt('Could not load notifications.')} onRetry={reload} />
      ) : (data ?? []).length === 0 ? (
        <StayzStateView icon="notifications-outline" title={nt("You are all caught up")} body={nt("Updates about your stays will appear here.")} />
      ) : (
        (data ?? []).map(n => (
          <Pressable key={n.id} accessibilityRole="button" disabled={!n.bookingId} onPress={() => n.bookingId && nav.navigate('BookingDetail', { id: n.bookingId })}>
            <StayzCard style={{ gap: 4, borderColor: n.read ? indicator(palette, 'unselectedIndicator', colors.line) : indicator(palette, 'selectedIndicator', colors.brand) }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <StayzTxt v="h3" style={{ flex: 1 }}>
                  {noticeDisplay(locale,'stayz',n.title)}
                </StayzTxt>
                {!n.read ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: indicator(palette, 'unreadNotificationDot', colors.brand), marginTop: 6 }} /> : null}
              </View>
              <StayzTxt sub>{noticeDisplay(locale,'stayz',n.body,true)}</StayzTxt>
              <StayzTxt v="small" sub>
                {new Date(n.createdAt).toLocaleString(locale)}
              </StayzTxt>
            </StayzCard>
          </Pressable>
        ))
      )}
    </StayzScreen>
  );
};
