import React, { useEffect, useRef } from 'react';
import { Animated, StyleSheet, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useStayzTheme } from './stayzThemeContext';
import { StayzButton } from './stayzButton';
import { StayzTxt } from './stayzTxt';

export const StayzSkeleton = ({ height = 16, width = '100%', radius = 8 }: { height?: number; width?: number | string; radius?: number }) => {
  const { colors } = useStayzTheme();
  const v = useRef(new Animated.Value(0.4)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([Animated.timing(v, { toValue: 1, duration: 700, useNativeDriver: true }), Animated.timing(v, { toValue: 0.4, duration: 700, useNativeDriver: true })]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return <Animated.View style={{ height, width: width as any, borderRadius: radius, backgroundColor: colors.placeholder, opacity: v }} />;
};

export const StayzCardSkeleton = () => (
  <View style={{ gap: 10 }}>
    <StayzSkeleton height={190} radius={20} />
    <StayzSkeleton height={18} width="60%" />
    <StayzSkeleton height={14} width="40%" />
  </View>
);

export const StayzListSkeleton = ({ count = 3 }: { count?: number }) => (
  <View style={{ gap: 22 }}>
    {Array.from({ length: count }).map((_, i) => (
      <StayzCardSkeleton key={i} />
    ))}
  </View>
);

interface StateProps {
  titleKey?: string;
  bodyKey?: string;
  actionKey?: string;
  icon: keyof typeof Ionicons.glyphMap;
  title: string;
  body?: string;
  action?: string;
  onAction?: () => void;
  tone?: 'brand' | 'danger';
}

export const StayzStateView = ({ icon, title, titleKey, body, bodyKey, action, actionKey, onAction, tone = 'brand' }: StateProps) => {
  const { colors } = useStayzTheme();
  const bg = tone === 'danger' ? colors.dangerSoft : colors.brandSoft;
  const fg = tone === 'danger' ? colors.danger : colors.brand;
  return (
    <View style={styles.state}>
      <View style={[styles.disc, { backgroundColor: bg }]}>
        <Ionicons name={icon} size={36} color={fg} />
      </View>
      <StayzTxt cmsKey={titleKey} v="h2" center>
        {title}
      </StayzTxt>
      {body ? (
        <StayzTxt cmsKey={bodyKey} sub center>
          {body}
        </StayzTxt>
      ) : null}
      {action && onAction ? <StayzButton cmsKey={actionKey} title={action} onPress={onAction} style={{ alignSelf: 'stretch', marginTop: 8 }} /> : null}
    </View>
  );
};

export const StayzErrorView = ({ message, onRetry }: { message?: string; onRetry?: () => void }) => (
  <StayzStateView icon="alert-circle-outline" tone="danger" title="Something went wrong" body={message === 'auth' ? 'Sign in to continue.' : 'Please try again.'} action={onRetry ? 'Try again' : undefined} onAction={onRetry} titleKey="stayz.States.title.ab827e3fe17d" />
);

export const StayzOfflineView = ({ onRetry }: { onRetry?: () => void }) => (
  <StayzStateView icon="cloud-offline-outline" title="You are offline" body="Check your connection and try again." action={onRetry ? 'Retry' : undefined} onAction={onRetry} bodyKey="stayz.States.body.481859b689b0" titleKey="stayz.States.title.4d5c943931a4" />
);

const styles = StyleSheet.create({
  state: { alignItems: 'center', gap: 10, paddingVertical: 48, paddingHorizontal: 24 },
  disc: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
});
