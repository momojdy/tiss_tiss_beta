import { useManagedAccountCopy } from "../../../lib/useManagedAccountCopy";
import { Fragment, type ReactNode } from 'react';
import { Image, Pressable, StyleSheet, Text, View, type ImageSourcePropType } from 'react-native';
import { useWantissLanguage } from '../../../lib/wantissLanguage';
import { Glyph, type Palette } from './profilePrimitives';

export function WishVisibilityButton({ c, title, shared, disabled, onChange, overlay = false }: {
  c: Palette; title: string; shared: boolean; disabled?: boolean; onChange: (value: boolean) => void; overlay?: boolean;
}) {
  const { t } = useWantissLanguage();
  const label = t(shared ? 'Hide' : 'Show');
  return <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${title}`} disabled={disabled}
    onPress={() => onChange(!shared)} style={[
      styles.button,
      overlay ? styles.overlayButton : { backgroundColor: c.raised },
      disabled && styles.disabled,
    ]}>
    {overlay ? <View style={styles.overlayTint}><Text style={[styles.buttonLabel, styles.overlayLabel]}>{label}</Text></View> :
      <Text style={[styles.buttonLabel, { color: c.accent }]}>{label}</Text>}
  </Pressable>;
}

export function WishProductPhoto({ c, source, aspectRatio, thumbnail = false, children }: {
  c: Palette; source?: ImageSourcePropType; aspectRatio?: number; thumbnail?: boolean; children?: ReactNode;
}) {
  return <View testID="wish-product-photo" style={[
    styles.photo, { backgroundColor: c.raised }, thumbnail ? styles.thumbnail : { aspectRatio },
  ]}>
    <Glyph name="gift" color={c.muted} size={24} />
    {source ? <Image source={source} resizeMode="cover" style={styles.image} /> : null}
    {children}
  </View>;
}

const discoveryRatios = [0.92, 1.23, 1.08, 0.78];

export function WishDiscoveryMasonry<Item>({ items, getKey, renderCard }: {
  items: readonly Item[]; getKey: (item: Item) => string; renderCard: (item: Item, aspectRatio: number) => ReactNode;
}) {
  const columns: { tiles: ReactNode[]; height: number }[] = [{ tiles: [], height: 0 }, { tiles: [], height: 0 }];
  items.forEach((item, index) => {
    const column = columns[0].height <= columns[1].height ? columns[0] : columns[1];
    const aspectRatio = discoveryRatios[index % discoveryRatios.length];
    column.tiles.push(<Fragment key={getKey(item)}>{renderCard(item, aspectRatio)}</Fragment>);
    column.height += 1 / aspectRatio + 0.7;
  });
  return <View style={styles.masonry} testID="wish-discovery-masonry">
    {columns.map((column, index) => <View key={index} style={styles.column} testID="wish-masonry-column">{column.tiles}</View>)}
  </View>;
}

export function formatWishPrice(value: number, locale: string) {
  return new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(value);
}

export function WishPriceBreakdown({ c, subtotal, deliveryFee, serviceFee, total }: {
  c: Palette; subtotal: number; deliveryFee: number; serviceFee: number; total: number;
}) {
  const { locale, t } = useWantissLanguage();
  return <View style={styles.priceBreakdown} testID="wish-price-breakdown">
    {([
      ['Gift price', subtotal],
      ['Delivery fee', deliveryFee],
      ['Service fee', serviceFee],
      ['Total', total],
    ] as const).map(([label, amount]) => <View key={label} style={[
      styles.priceRow, label === 'Total' && [styles.totalRow, { borderColor: c.line }],
    ]}>
      <Text style={[styles.priceName, { color: c.ink }, label === 'Total' && styles.totalText]}>{t(label)}</Text>
      <Text style={[{ color: c.ink }, label === 'Total' && styles.totalText]}>{formatWishPrice(amount, locale)}</Text>
    </View>)}
  </View>;
}

export function WishSummaryActions({ c, onCheckout, onCancel, disabled }: {
  c: Palette; onCheckout: () => void; onCancel: () => void; disabled?: boolean;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.social.wishcards");

  const { t } = useWantissLanguage();
  return <View style={styles.priceBreakdown}>
    <Pressable accessibilityRole="button" onPress={onCheckout} disabled={disabled}
      style={[styles.button, styles.summaryAction, { backgroundColor: c.accent }, disabled && styles.disabled]}>
      <Text style={[styles.buttonLabel, styles.primaryLabel, { color: c.bg }]}>{accountCopy("copy_99e71f48c48f", t('Checkout'))}</Text>
    </Pressable>
    <Pressable accessibilityRole="button" onPress={onCancel} disabled={disabled}
      style={[styles.button, styles.summaryAction, disabled && styles.disabled]}>
      <Text style={[styles.buttonLabel, { color: c.ink }]}>{accountCopy("copy_19766ed6ccb2", t('Cancel'))}</Text>
    </Pressable>
  </View>;
}

export function WishDiscoveryCard({ c, source, aspectRatio, title, detail, price, action, actionLabel, disabled, onPress }: {
  c: Palette; source?: ImageSourcePropType; aspectRatio: number; title: string; detail: string; price: number;
  action: string; actionLabel?: string; disabled?: boolean; onPress: () => void;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.social.wishcards");

  const { locale, t } = useWantissLanguage();
  const amount = formatWishPrice(price, locale);
  return <View testID="wish-discovery-card" style={[styles.discoveryCard, { backgroundColor: c.surface, borderColor: c.line }]}>
    <WishProductPhoto c={c} source={source} aspectRatio={aspectRatio} />
    <View style={styles.cardDetails}>
      <Text numberOfLines={2} style={{ color: c.ink, fontSize: 14, fontWeight: '500' }}>{title}</Text>
      <Text style={{ color: c.muted, fontSize: 12 }}>{detail}</Text>
      <Text testID="wish-card-price" accessibilityLabel={accountCopy("copy_b31d48af47bd", t('Gift price')) + ' ' + amount}
        style={[styles.cardPrice, { color: c.ink }]}>{amount}</Text>
      <Pressable accessibilityRole="button" accessibilityLabel={actionLabel} disabled={disabled} onPress={onPress}
        style={[styles.button, styles.discoveryAction, { backgroundColor: c.raised }, disabled && styles.disabled]}>
        <Text style={[styles.buttonLabel, { color: c.accent }]}>{action}</Text>
      </Pressable>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  button: { minHeight: 44, paddingHorizontal: 12, borderRadius: 8, justifyContent: 'center' },
  buttonLabel: { fontSize: 13 },
  overlayButton: { position: 'absolute', top: 4, right: 4, minWidth: 44, paddingHorizontal: 0, justifyContent: 'flex-start', alignItems: 'flex-end' },
  overlayTint: {
    borderRadius: 12, paddingHorizontal: 9, paddingVertical: 4, backgroundColor: 'rgba(22, 14, 20, 0.27)',
    borderColor: 'rgba(255, 255, 255, 0.56)', borderWidth: StyleSheet.hairlineWidth,
  },
  overlayLabel: { color: '#FFFFFF', textShadowColor: 'rgba(0, 0, 0, 0.9)', textShadowOffset: { width: 0, height: 1 }, textShadowRadius: 3 },
  disabled: { opacity: 0.52 },
  photo: { width: '100%', overflow: 'hidden', alignItems: 'center', justifyContent: 'center' },
  image: { width: '100%', height: '100%', position: 'absolute' },
  thumbnail: { width: 100, height: 72, borderRadius: 8 },
  masonry: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  column: { flex: 1, minWidth: 0, gap: 10 },
  discoveryCard: { borderWidth: StyleSheet.hairlineWidth, borderRadius: 10, overflow: 'hidden' },
  cardDetails: { gap: 6, padding: 10 },
  cardPrice: { fontSize: 17, fontWeight: '600', fontVariant: ['tabular-nums'] },
  priceBreakdown: { gap: 7 },
  priceRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 },
  priceName: { flexShrink: 1 },
  totalRow: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 7 },
  totalText: { fontWeight: '700' },
  discoveryAction: { alignSelf: 'flex-start' },
  summaryAction: { alignItems: 'center' },
  primaryLabel: { fontWeight: '600' },
});
