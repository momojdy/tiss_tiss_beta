import {noticeText,noticeDisplay} from '../../lib/notificationCopy';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import {indicator} from '../../shared/featurePalette/contract';
import {useFeaturePalette} from '../../shared/featurePalette/useFeaturePalette';
import React from 'react';
import { Pressable, View } from 'react-native';
import { useNotifications } from '../../hooks/Glowz/useNotifications';
import { useGlowzNav } from '../../navigation/glowz/GlowzNavigationContext';
import { useGutter } from '../../styles/Glowz/LayoutContext';
import { useGlowzTheme } from '../../styles/Glowz/ThemeContext';
import { GlowzCard } from '../../components/glowz/GlowzCard';
import { GlowzEmptyState } from '../../components/glowz/GlowzEmptyState';
import { GlowzScreen } from '../../components/glowz/GlowzScreen';
import { GlowzText } from '../../components/glowz/GlowzText';
import { GlowzTopBar } from '../../components/glowz/GlowzTopBar';

export function GlowzNotificationsScreen() {
  const { c, mode } = useGlowzTheme();
  const palette = useFeaturePalette('glowz',mode==='dark');
  const g = useGutter();
  const nav = useGlowzNav();
  const n = useNotifications();
  const {locale}=useWantissLanguage();
  const nt = (source: string) => noticeText(locale,source);
  const right = (
    <Pressable onPress={n.markAllRead} disabled={!n.unreadCount} accessibilityRole="button" accessibilityLabel={nt("Mark all read")} hitSlop={8} style={{ opacity: n.unreadCount ? 1 : 0.4 }}>
      <GlowzText kind="small" weight={600} color={c.roseInk}>{nt("Mark all read")}</GlowzText>
    </Pressable>
  );
  return (
    <GlowzScreen header={<GlowzTopBar title={nt("Notifications")} onBack={nav.back} right={right} />}>
      <View style={{ paddingLeft: g.left, paddingRight: g.right, gap: 8 }}>
        {n.visible.length ? (
          n.visible.map(({ n: note, index }) => (
            <Pressable key={index} onPress={() => n.open(index)} accessibilityRole="button" accessibilityLabel={`${note.u ? nt('Unread')+'. ' : ''}${noticeDisplay(locale,'glowz',note.t)}. ${noticeDisplay(locale,'glowz',note.s,true)}`}>
              <GlowzCard row>
                <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: note.u ? indicator(palette,'unreadNotificationDot',c.accent) : 'transparent' }} />
                <View style={{ flex: 1 }}>
                  <GlowzText weight={note.u ? 600 : 500}>{noticeDisplay(locale,'glowz',note.t)}</GlowzText>
                  <GlowzText kind="small" muted>{noticeDisplay(locale,'glowz',note.s,true)}</GlowzText>
                </View>
                <GlowzText muted>›</GlowzText>
              </GlowzCard>
            </Pressable>
          ))
        ) : (
          <GlowzEmptyState title={nt("No notifications")} subtitle={nt("Booking updates and offers show up here.")} />
        )}
      </View>
    </GlowzScreen>
  );
}
