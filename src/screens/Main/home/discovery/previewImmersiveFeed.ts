import type {PreviewProduct} from './previewTypes';
import {PREVIEW_PRODUCTS, getPreviewBaseProductId, getPreviewProduct, getPreviewSellerOffers} from './previewCatalog';

export type PreviewImmersiveMode = 'showcase' | 'offers';
export type PreviewImmersiveKind = 'seller' | 'showcase' | 'similar' | 'explore';
export type PreviewImmersiveEntry = Readonly<{
  key: string;
  product: PreviewProduct;
  kind: PreviewImmersiveKind;
  sellerPosition?: number;
  sellerCount?: number;
}>;

const RECOMMENDATION_BATCH_SIZE = 12;

/**
 * The visible preview intentionally shows the start of the NEXT product,
 * matching the original full-bleed Taobao image-led browse sequence.
 * The content is a compact merchandise dock; it does not own a second scroll.
 */
export function getPreviewPanoramaLayout(viewportHeight: number): {
  entryHeight: number; mediaHeight: number; detailHeight: number; peekHeight: number;
} {
  const viewport = Math.max(220, Math.floor(Number.isFinite(viewportHeight) ? viewportHeight : 760));
  const entryHeight = Math.round(viewport * 0.88);
  const detailHeight = Math.min(174, Math.max(100, Math.round(viewport * 0.17)));
  const mediaHeight = entryHeight - detailHeight - 8;
  return {entryHeight, mediaHeight, detailHeight, peekHeight: viewport - entryHeight};
}

/**
 * Local-only, appendable discovery data. The first rows preserve the original
 * product/seller identity; later suggestions are explicitly labelled and
 * reuse fixtures as needed. Not a verified product-matching or ranking API.
 */
export function getPreviewImmersiveEntries(
  initialProductId: string,
  mode: PreviewImmersiveMode,
  batches = 1,
): PreviewImmersiveEntry[] {
  const origin = getPreviewProduct(initialProductId) ?? PREVIEW_PRODUCTS[0];
  const originalId = getPreviewBaseProductId(origin.id);
  const initial = mode === 'offers' ? getPreviewSellerOffers(origin.id) : PREVIEW_PRODUCTS;
  const sellerCount = mode === 'offers' ? initial.length : undefined;
  const head: PreviewImmersiveEntry[] = initial.map((product, index) => ({
    key: `initial:${product.id}`,
    product,
    kind: mode === 'offers' ? 'seller' : 'showcase',
    sellerPosition: sellerCount ? index + 1 : undefined,
    sellerCount,
  }));
  const sameCategory = PREVIEW_PRODUCTS.filter(product => product.category === origin.category && product.id !== originalId);
  const broader = PREVIEW_PRODUCTS.filter(product => product.category !== origin.category && product.id !== originalId);
  const recommended = mode === 'offers' ? [...sameCategory, ...broader] : PREVIEW_PRODUCTS;
  const pool = recommended.length ? recommended : PREVIEW_PRODUCTS;
  const validBatches = Number.isFinite(batches) ? Math.max(1, Math.floor(batches)) : 1;
  const tail = Array.from({length: validBatches * RECOMMENDATION_BATCH_SIZE}, (_, position): PreviewImmersiveEntry => {
    const product = pool[position % pool.length];
    const same = mode === 'offers' && product.category === origin.category;
    return {
      key: `next:${position}:${product.id}`,
      product,
      kind: same ? 'similar' : 'explore',
    };
  });
  return [...head, ...tail];
}
