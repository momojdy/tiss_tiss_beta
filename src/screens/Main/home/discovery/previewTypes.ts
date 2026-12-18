import type { ImageSourcePropType } from 'react-native';
import type { HomeChannelId } from '../../../../lib/homeChannelSelection';

/** Shared shopping presentation data. Fixture IDs stay out of commerce APIs. */
export type PreviewProduct = Readonly<{
  id: string;
  title: string;
  category: string;
  subtitle: string;
  description: string;
  price: number;
  originalPrice?: number;
  currency: 'PHP' | 'USD' | 'HTG' | 'DOP' | 'CAD';
  catalogue?: true;
  images: readonly ImageSourcePropType[];
  detailImages?: readonly ImageSourcePropType[];
  imageRatio: number;
  color: string;
  sellerId: string;
  sellerName: string;
  sourceLabel: string;
  rating: number;
  reviewCount: number;
  soldLabel: string;
  delivery: string;
  tags: readonly string[];
  specs: readonly { label: string; value: string }[];
  options: readonly { id: string; label: string; values: readonly string[] }[];
  live?: { id: string; title: string; host: string; poster: ImageSourcePropType };
  isNew?: boolean;
  isLocal?: boolean;
}>;

export type PreviewAppliedOffer = 'none' | 'voucher' | 'multi';
export type PreviewSelection = { options: Record<string, string>; quantity: number; mediaIndex: number };
export type PreviewCartLine = { key: string; productId: string; options: Record<string, string>; quantity: number; pricing?: 'recording'; availability?: 'available' | 'lowStock' | 'delisted' | 'variantUnavailable' | 'merchantClosed' };
export type PreviewSort = 'recommended' | 'priceLow' | 'priceHigh' | 'rating';
export type PreviewFeedFilters = Partial<Record<HomeChannelId, { category: string; sort: PreviewSort }>>;
export type PreviewAddress = { name: string; phone: string; line: string; city: string };
export type PreviewRoute =
  | {key:string;type:'homeArrivals'}
  | { key: string; type: 'product'; productId: string; selection?: PreviewSelection; initialFocus?: 'group' }
  | { key: string; type: 'discovery'; productId: string; mode?: 'showcase' | 'offers' }
  | { key: string; type: 'catalog'; title: string; category?: string; query?: string; fromCart?: boolean; sellerId?: string; shopPane?: 'home' | 'catalog' }
  | { key: string; type: 'search'; query: string; fromCart?: boolean }
  | { key: string; type: 'cart' }
  | { key: string; type: 'purchase'; productId: string; selection: PreviewSelection; intent?: 'cart' | 'buy'; draftKey?: string; appliedOffer?: PreviewAppliedOffer }
  | { key: string; type: 'checkout'; lines: PreviewCartLine[]; couponIds?: string[] }
  | { key: string; type: 'shopImpression'; sellerId: string }
  | { key: string; type: 'chat'; productId: string; context?: 'product' | 'shop' }
  | { key: string; type: 'live'; productId: string }
  | { key: string; type: 'story'; storyId: string }
  | { key: string; type: 'wishlists'; initialPane?: 'saved' };

export type PreviewProductActions = {
  onBack: () => void;
  onSearch: (query: string) => void;
  onProduct: (id: string) => void;
  onShop: (sellerId: string) => void;
  onShopProducts: (sellerId: string) => void;
  onShopImpression?: (sellerId: string) => void;
  onGroupProduct: (id:string) => void;
  onCompareOffers: (productId: string) => void;
  onMessage: (productId: string) => void;
  onExitHome: () => void;
  onLive: (id: string) => void;
  onToggleFavorite: (id: string) => void;
  onCart: () => void;
  onSaved?: () => void;
  onConfigureCart?: (productId: string, selection: PreviewSelection) => void;
  onAddToCart: (productId: string, selection: PreviewSelection) => void;
  onBuy: (productId: string, selection: PreviewSelection, appliedOffer?: PreviewAppliedOffer) => void;
};

export const PREVIEW_ACCENT = '#BF008E';

/** Only image/appearance choices belong in the compact left gallery rail.
 * Sizes remain selectable in the normal options sheet and garment size help.
 * Inspect both ID and display label (fixtures often use generic IDs like choice).
 */
export function getPreviewVisualRailOption(product: Pick<PreviewProduct, 'options'>): PreviewProduct['options'][number] | undefined {
  const namesSize = (name: string) => name.toLowerCase().split(/[^a-z]+/).some(word => word === 'size' || word === 'sizes');
  const eligible = product.options.filter(option =>
    option.values.length > 1 && !namesSize(option.id) && !namesSize(option.label));
  return eligible.find(option => /^(color|colour|combo|combination|finish|pattern|design|pack|set|style|edition|format)$/i.test(option.label.trim())) ?? eligible[0];
}

export function formatPreviewPrice(value: number): string {
  return `₱${value.toLocaleString('en-PH', { minimumFractionDigits: value % 1 ? 2 : 0, maximumFractionDigits: 2 })}`;
}

export function formatShoppingPrice(product:Pick<PreviewProduct,'catalogue'|'currency'|'price'>, value=product.price):string {
  return product.catalogue ? product.currency+' '+value.toFixed(2) : formatPreviewPrice(value);
}

/**
 * Home-feed merchandising mock only. Voucher amounts are illustrative and
 * MUST NOT enter checkout calculations or be presented as redeemable offers.
 */
export function getPreviewHomeOffer(product: PreviewProduct): {kind: 'deal' | 'voucher'; label: string} {
  if (product.originalPrice !== undefined && product.originalPrice > product.price) {
    return {kind: 'deal', label: `Save ${formatPreviewPrice(product.originalPrice - product.price)}`};
  }
  const demoVoucherValue = product.price >= 1000 ? 100 : product.price >= 300 ? 50 : 20;
  return {kind: 'voucher', label: `Voucher ${formatPreviewPrice(demoVoucherValue)} estimate`};
}

export function initialPreviewSelection(product: PreviewProduct): PreviewSelection {
  return { options: Object.fromEntries(product.options.map(option => [option.id, option.values[0]])), quantity: 1, mediaIndex: 0 };
}
