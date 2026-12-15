import { useEffect, useState, type ReactNode } from 'react';
import { ActivityIndicator, Platform, Pressable, Share, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { s, type Palette } from './profilePrimitives';

type Translate = (source: string) => string;
const english: Translate = source => source;

function CreatorSheet({ c, title, close, dismissLabel, busy = false, children }: {
  c: Palette; title: string; close: () => void; dismissLabel: string; busy?: boolean; children: ReactNode;
}) {
  const { bottom } = useSafeAreaInsets();
  return <View style={s.overlay} accessibilityViewIsModal>
    <Pressable style={StyleSheet.absoluteFill} onPress={close} disabled={busy} accessibilityLabel={dismissLabel} />
    <View style={[s.sheet, styles.content, { backgroundColor: c.surface, paddingBottom: bottom + 16 }]}>
      <Text accessibilityRole="header" style={[styles.title, { color: c.ink }]}>{title}</Text>
      {children}
    </View>
  </View>;
}

export function DeleteWorksSheet({ c, count, busy, error, close, confirm, t = english }: {
  c: Palette; count: number; busy: boolean; error?: string; close: () => void; confirm: () => void; t?: Translate;
}) {
  return <CreatorSheet c={c} title={t('Delete selected works?')} close={close} dismissLabel={t('Dismiss sheet')} busy={busy}>
    <Text style={[styles.body, { color: c.muted }]}>{t('This action cannot be undone.')}</Text>
    {error ? <Text accessibilityRole="alert" style={[styles.body, { color: c.ink }]}>{error}</Text> : null}
    <View style={styles.actions}>
      <Pressable accessibilityRole="button" disabled={busy} onPress={close}
        style={[styles.action, { backgroundColor: c.raised }]}>
        <Text style={[styles.actionText, { color: c.ink }]}>{t('Cancel')}</Text>
      </Pressable>
      <Pressable accessibilityRole="button" disabled={busy || !count} onPress={confirm}
        style={[styles.action, styles.danger]}>
        {busy ? <ActivityIndicator accessibilityLabel={t('Deleting…')} color="#FFF" /> :
          <Text style={styles.actionText}>{t('Delete ({count})').replace('{count}', String(count))}</Text>}
      </Pressable>
    </View>
  </CreatorSheet>;
}

export function ShareProfileSheet({ c, loadLink, close, t = english }: {
  c: Palette; loadLink?: () => Promise<string | null>; close: () => void; t?: Translate;
}) {
  const [link, setLink] = useState<string>();
  const [status, setStatus] = useState<'loading' | 'ready' | 'disabled' | 'failed'>(loadLink ? 'loading' : 'disabled');
  const [feedback, setFeedback] = useState('');
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!loadLink) return;
    let active = true;
    void loadLink().then(value => {
      if (!active) return;
      setLink(value ?? undefined);
      setStatus(value ? 'ready' : 'disabled');
    }).catch(() => { if (active) setStatus('failed'); });
    return () => { active = false; };
  }, [loadLink, attempt]);

  const share = async () => {
    if (!link) return;
    try {
      const message = t('Connect with me on Wantiss: {link}').replace('{link}', link);
      if (Platform.OS === 'web') await navigator.share({ text: message });
      else await Share.share({ title: t('My Wantiss ID'), message });
    } catch (error) {
      if (!(error instanceof Error && error.name === 'AbortError')) setFeedback(t('Could not share the link. Try copying it instead.'));
    }
  };
  const copy = async () => {
    if (!link) return;
    try {
      const copied = await Clipboard.setStringAsync(link);
      setFeedback(t(copied ? 'Profile link copied.' : 'Could not copy the link.'));
    } catch {
      setFeedback(t('Could not copy the link.'));
    }
  };
  const canShare = Platform.OS !== 'web' || (typeof navigator !== 'undefined' && typeof navigator.share === 'function');
  const hint = status === 'loading' ? 'Preparing your profile link…' :
    status === 'failed' ? 'Could not load your profile link.' :
    status === 'disabled' ? (loadLink ? 'Turn on Personal QR code in Privacy & Permissions to share your profile.' : 'Sign in to share your profile.') :
    'This link opens your profile in the Wantiss app.';

  return <CreatorSheet c={c} title={t('Share profile')} close={close} dismissLabel={t('Dismiss sheet')}>
    <Text accessibilityLiveRegion="polite" style={[styles.body, { color: c.muted }]}>{t(hint)}</Text>
    {status === 'ready' ? <View style={styles.actions}>
      <Pressable accessibilityRole="button" onPress={() => void copy()} style={[styles.action, { backgroundColor: c.raised }]}>
        <Text style={[styles.actionText, { color: c.ink }]}>{t('Copy profile link')}</Text>
      </Pressable>
      {canShare ? <Pressable accessibilityRole="button" onPress={() => void share()} style={[styles.action, { backgroundColor: c.raised }]}>
        <Text style={[styles.actionText, { color: c.accent }]}>{t('Share profile link')}</Text>
      </Pressable> : null}
    </View> : null}
    {feedback ? <Text accessibilityLiveRegion="polite" style={[styles.body, { color: c.ink }]}>{feedback}</Text> : null}
    {status === 'failed' ? <Pressable accessibilityRole="button" style={styles.close}
      onPress={() => { setStatus('loading'); setAttempt(previous => previous + 1); }}>
      <Text style={{ color: c.accent }}>{t('Try again')}</Text>
    </Pressable> : null}
    <Pressable accessibilityRole="button" style={styles.close} onPress={close}>
      <Text style={{ color: c.ink }}>{t('Done')}</Text>
    </Pressable>
  </CreatorSheet>;
}

const styles = StyleSheet.create({
  content: { gap: 12, paddingHorizontal: 20, paddingTop: 20 },
  title: { fontSize: 19, fontWeight: '700' },
  body: { fontSize: 14, lineHeight: 20 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
  action: { flexGrow: 1, flexBasis: 132, minHeight: 46, borderRadius: 12, alignItems: 'center', justifyContent: 'center', padding: 10 },
  actionText: { color: '#FFF', fontSize: 14, fontWeight: '600', textAlign: 'center' },
  danger: { backgroundColor: '#B52334' },
  close: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
