import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import { photos, type Palette } from './profilePrimitives';
import { formatWishPrice, WishDiscoveryCard, WishDiscoveryMasonry, WishPriceBreakdown, WishProductPhoto, WishSummaryActions, WishVisibilityButton } from './WishCards';
import { WishCheckout } from './WishCheckout';

const discoverySamples = [
  { title: 'Desk lamp', owner: 'Sample member A', photo: photos[5], price: 28, deliveryFee: 6, serviceFee: 1 },
  { title: 'Indoor plant', owner: 'Sample member B', photo: photos[2], price: 16, deliveryFee: 5, serviceFee: 1 },
  { title: 'Camera', owner: 'Sample member C', photo: photos[3], price: 64, deliveryFee: 8, serviceFee: 2 },
  { title: 'Book', owner: 'Sample member D', photo: photos[7], price: 12, deliveryFee: 4, serviceFee: 1 },
] as const;

export function WishReviewCards({ c, kind }: { c: Palette; kind: 'granted' | 'discovery' }) {
  const { t } = useWantissLanguage();
  const [shared, setShared] = useState(false);
  const [preview, setPreview] = useState<string>();
  const [checkout, setCheckout] = useState<(typeof discoverySamples)[number]>();
  const card = [styles.card, { backgroundColor: c.surface, borderColor: c.line }];
  if (kind === 'discovery') return <View style={styles.list} testID="sample-discover-wishes">
    {checkout ? <WishCheckout c={c} name={t(checkout.title)}
      amounts={{ subtotal: checkout.price, deliveryFee: checkout.deliveryFee, serviceFee: checkout.serviceFee,
        total: checkout.price + checkout.deliveryFee + checkout.serviceFee }} onBack={() => setCheckout(undefined)} /> : null}
    <WishDiscoveryMasonry items={discoverySamples} getKey={item => item.title} renderCard={(item, aspectRatio) => <>
      <WishDiscoveryCard c={c} source={item.photo} aspectRatio={aspectRatio} title={t(item.title)}
        detail={t(item.owner) + ' · ' + t('Sample')} price={item.price} action={t('Grant')}
        actionLabel={t('Grant') + ' ' + t(item.title)} onPress={() => setPreview(item.title)} />
      {preview === item.title ? <View style={styles.list} accessibilityLiveRegion="polite">
        <Text style={{ color: c.ink }}>{t('Sample gift summary')}</Text>
        <WishPriceBreakdown c={c} subtotal={item.price} deliveryFee={item.deliveryFee}
          serviceFee={item.serviceFee} total={item.price + item.deliveryFee + item.serviceFee} />
        <WishSummaryActions c={c} onCheckout={() => setCheckout(item)} onCancel={() => setPreview(undefined)} />
      </View> : null}
    </>} />
  </View>;

  const title = t('Coffee gift');
  return <View style={card} testID={`sample-${kind}-wish`}>
    <WishProductPhoto c={c} source={photos[10]} thumbnail>
      <WishVisibilityButton c={c} title={title} shared={shared} onChange={setShared} overlay />
    </WishProductPhoto>
    <View style={styles.details}>
      <Text style={{ color: c.ink }}>{title}</Text>
      <Text style={{ color: c.muted, fontSize: 12 }}>{t('Sample')} · {t(shared ? 'Shown' : 'Hidden')}</Text>
    </View>
  </View>;
}

export function WishlistReviewCards({ c }: { c: Palette }) {
  const { t } = useWantissLanguage();
  return <View style={styles.list} testID="sample-wishlist-wishes">
    <Text style={[styles.sampleHeading, { color: c.ink }]}>{t('Sample wishes')}</Text>
    <View style={styles.grid}>
      {discoverySamples.slice(0, 2).map((item, index) => <WishlistReviewCard key={item.title}
        c={c} title={t(item.title)} photo={item.photo} price={item.price} initiallyAdded={index === 0} />)}
    </View>
  </View>;
}

function WishlistReviewCard({ c, title, photo, price, initiallyAdded = false }: {
  c: Palette; title: string; photo: (typeof photos)[number]; price: number; initiallyAdded?: boolean;
}) {
  const { locale, t } = useWantissLanguage();
  const [added, setAdded] = useState(initiallyAdded);
  const [shared, setShared] = useState(false);
  return <View style={[styles.product, { backgroundColor: c.surface, borderColor: c.line }]}>
    <WishProductPhoto c={c} source={photo} aspectRatio={1.65}>
      {added ? <WishVisibilityButton c={c} title={title} shared={shared} onChange={setShared} overlay /> : null}
    </WishProductPhoto>
    <View style={styles.productDetails}>
      <Text style={{ color: c.ink }}>{title}</Text>
      <Text style={{ color: c.ink, fontWeight: '600' }}>{formatWishPrice(price, locale)}</Text>
      {added ? <Text accessibilityLiveRegion="polite" style={{ color: c.muted, fontSize: 12 }}>{t(shared ? 'Shown' : 'Hidden')}</Text> :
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
  productDetails: { padding: 10, gap: 6, alignItems: 'flex-start' },
  card: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, padding: 10 },
  details: { flex: 1, minWidth: 0, gap: 4 },
  button: { minHeight: 44, paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' },
});
