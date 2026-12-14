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

export function WishReviewCards({ c, kind }: { c: Palette; kind: 'granted' | 'discovery' }) {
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

  const title = t('Coffee gift');
  return <View style={card} testID={`sample-${kind}-wish`}>
    <Image source={photos[10]} style={styles.photo} />
    <View style={styles.details}>
      <Text style={{ color: c.ink }}>{title}</Text>
      <Text style={{ color: c.muted, fontSize: 12 }}>{t('Sample')} · {t(shared ? 'Shown' : 'Hidden')}</Text>
    </View>
    <WishVisibilityButton c={c} title={title} shared={shared} onChange={setShared} />
  </View>;
}

export function WishlistReviewCards({ c }: { c: Palette }) {
  const { t } = useWantissLanguage();
  return <View style={styles.list} testID="sample-wishlist-wishes">
    <Text style={[styles.sampleHeading, { color: c.ink }]}>{t('Sample wishes')}</Text>
    <View style={styles.grid}>
      <WishlistReviewCard c={c} title={t('Desk lamp')} photo={photos[5]} initiallyAdded />
      <WishlistReviewCard c={c} title={t('Indoor plant')} photo={photos[2]} />
    </View>
  </View>;
}

function WishlistReviewCard({ c, title, photo, initiallyAdded = false }: {
  c: Palette; title: string; photo: (typeof photos)[number]; initiallyAdded?: boolean;
}) {
  const { t } = useWantissLanguage();
  const [added, setAdded] = useState(initiallyAdded);
  const [shared, setShared] = useState(false);
  return <View style={[styles.product, { backgroundColor: c.surface, borderColor: c.line }]}>
    <Image source={photo} style={styles.productImage} />
    <View style={styles.productDetails}>
      <Text style={{ color: c.ink }}>{title}</Text>
      {added ? <>
        <Text accessibilityLiveRegion="polite" style={{ color: c.muted, fontSize: 12 }}>{t(shared ? 'Shown' : 'Hidden')}</Text>
        <WishVisibilityButton c={c} title={title} shared={shared} onChange={setShared} />
      </> :
        <Pressable accessibilityRole="button" accessibilityLabel={`${t('Add to wishlist')}: ${title}`}
          onPress={() => setAdded(true)} style={[styles.button, { backgroundColor: c.raised }]}>
          <Text style={{ color: c.accent, fontSize: 13 }}>{t('Add to wishlist')}</Text>
        </Pressable>}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  list: { gap: 8 },
  sampleHeading: { fontSize: 15, fontWeight: '500' },
  grid: { flexDirection: 'row', gap: 10 },
  product: { flex: 1, minWidth: 0, borderRadius: 10, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  productImage: { width: '100%', height: 102 },
  productDetails: { padding: 10, gap: 6, alignItems: 'flex-start' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, padding: 10 },
  details: { flex: 1, minWidth: 0, gap: 4 },
  photo: { width: 44, height: 44, borderRadius: 7 },
  button: { minHeight: 44, paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' },
  disabled: { opacity: 0.45 },
});
