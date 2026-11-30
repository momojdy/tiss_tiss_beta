import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { StayzButton } from './stayzButton';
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
  const { colors } = useStayzTheme();
  const api = useStayzApi();
  const { data, loading, error, reload } = useStayzAsync(() => api.listNotices(), [api]);

  const [readIds,setReadIds]=useState<Set<string>>(()=>new Set());
  useFocusEffect(useCallback(()=>{reload();const timer=setInterval(reload,15000);return()=>clearInterval(timer);},[reload]));
  const [readError, setReadError] = useState(false);
  const [readBusy, setReadBusy] = useState(false);
  const markRead = useCallback(async () => {
    setReadBusy(true);
    try { await api.markNoticesRead(); setReadError(false); setReadIds(previous=>new Set([...previous,...(data??[]).map(notice=>notice.id)])); }
    catch { setReadError(true); }
    finally { setReadBusy(false); }
  }, [api,data]);
  useEffect(() => {
    if (data && data.some(n => !n.read)) void markRead();
  }, [data, markRead]);

  return (
    <StayzScreen title="Notifications" titleKey="stayz.Notifications.title.788011833a5a">
      {readError ? <View style={{gap:8}}><StayzTxt color={colors.danger} cmsKey="stayz.Notifications.text.dcfe382dafc5">Could not mark notifications as read.</StayzTxt><StayzButton title="Try again" kind="secondary" loading={readBusy} onPress={() => void markRead()} cmsKey="stayz.Notifications.title.d8b8392e2c54" /></View> : null}
      {loading && !data ? (
        <StayzListSkeleton count={3} />
      ) : error ? (
        <StayzErrorView message={error} onRetry={reload} />
      ) : (data ?? []).length === 0 ? (
        <StayzStateView icon="notifications-outline" title="You are all caught up" body="Updates about your stays will appear here." bodyKey="stayz.Notifications.body.e1e53c6697a8" titleKey="stayz.Notifications.title.fbfc24039429" />
      ) : (
        (data ?? []).map(n => (
          <Pressable key={n.id} accessibilityRole="button" disabled={!n.bookingId && !n.threadId} onPress={() => n.threadId ? nav.navigate('Chat', { id: n.threadId, title: n.title }) : n.bookingId && nav.navigate('BookingDetail', { id: n.bookingId })}>
            <StayzCard style={{ gap: 4, borderColor: n.read || readIds.has(n.id) ? colors.line : colors.brand }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 8 }}>
                <StayzTxt v="h3" style={{ flex: 1 }}>
                  {n.title}
                </StayzTxt>
                {!n.read && !readIds.has(n.id) ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: colors.brand, marginTop: 6 }} /> : null}
              </View>
              <StayzTxt sub>{n.body}</StayzTxt>
              <StayzTxt v="small" sub>
                {new Date(n.createdAt).toLocaleString()}
              </StayzTxt>
            </StayzCard>
          </Pressable>
        ))
      )}
    </StayzScreen>
  );
};
