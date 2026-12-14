import { useState } from 'react';
import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import { photos, Pill, type Palette } from './profilePrimitives';

export function WishVisibilityButton({ c, title, shared, disabled, onChange }: {
  c: Palette; title: string; shared: boolean; disabled?: boolean; onChange: (value: boolean) => void;
}) {
  const { t } = useWantissLanguage();
  const label = t(shared ? 'Hide' : 'Show');
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${title}`} disabled={disabled}
    onPress={() => onChange(!shared)} style={[styles.button, { backgroundColor: c.raised }, disabled && styles.disabled]}>
    <Text style={{ color: c.accent, fontSize: 13 }}>{label}</Text>
  </Pressable>;
}

const discoverySamples = [
  { title: 'Desk lamp', owner: 'Sample member A', photo: photos[5] },
  { title: 'Indoor plant', owner: 'Sample member B', photo: photos[2] },
] as const;

export function WishReviewCards({ c, kind }: { c: Palette; kind: 'wishlist' | 'granted' | 'discovery' }) {
  const { t } = useWantissLanguage();
  const [shared, setShared] = useState(false);
  const [preview, setPreview] = useState<string>();
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.line }];
  if (kind === 'discovery') return <View style={styles.list} testID="sample-discover-wishes">
    {discoverySamples.map(item => <View key={item.title} style={card}>
      <Image source={item.photo} style={styles.photo} />
      <View style={styles.details}>
        <Text style={{ color: c.ink }}>{t(item.title)}</Text>
        <Text style={{ color: c.muted, fontSize: 12 }}>{t(item.owner)} · {t('Sample')}</Text>
      </View>
      <Pill c={c} label={t('Preview gift')} onPress={() => setPreview(item.title)} />
    </View>)}
    {preview ? <View style={card} accessibilityLiveRegion="polite">
      <View style={styles.details}>
        <Text style={{ color: c.ink }}>{t(preview)}</Text>
        <Text style={{ color: c.muted, fontSize: 12 }}>{t('Sample gift preview')}</Text>
      </View>
      <Pill c={c} label={t('Close preview')} onPress={() => setPreview(undefined)} />
    </View> : null}
  </View>;

  const title = t(kind === 'wishlist' ? 'Desk lamp' : 'Coffee gift');
  return <View style={card} testID={`sample-${kind}-wish`}>
    <Image source={kind === 'wishlist' ? photos[5] : photos[10]} style={styles.photo} />
    <View style={styles.details}>
      <Text style={{ color: c.ink }}>{title}</Text>
      <Text style={{ color: c.muted, fontSize: 12 }}>{t('Sample')} · {t(shared ? 'Shown' : 'Hidden')}</Text>
    </View>
    <WishVisibilityButton c={c} title={title} shared={shared} onChange={setShared} />
  </View>;
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, padding: 10 },
  details: { flex: 1, minWidth: 0, gap: 4 },
  photo: { width: 44, height: 44, borderRadius: 7 },
  button: { minHeight: 44, paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' },
  disabled: { opacity: 0.45 },
});
