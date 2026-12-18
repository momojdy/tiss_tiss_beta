import type { PreviewProduct } from './previewTypes';
import {formatPreviewPrice,formatShoppingPrice} from './previewTypes';

/** Storefront-only presentation metadata. All product IDs are existing preview IDs. */
export type StoreSort = 'recommended' | 'sales' | 'newest' | 'priceLow' | 'priceHigh';
export type StoreFilter = 'all' | 'deals' | 'new' | 'popular' | 'saved' | 'recent' | 'voucher' | 'edition' | 'local';
export type StoreItem = { product: PreviewProduct; section: string; day: string; sold: number; ordinal: number };
export type StoreSection = { title: string; items: StoreItem[] };

const SECTIONS: Record<string, readonly string[]> = {
  'Home & Living': ['Furniture', 'Lighting', 'Decor', 'Decor', 'Furniture', 'Furniture'],
  Tech: ['Audio', 'Audio', 'Cameras', 'Wearables', 'Desk accessories', 'Desk accessories'],
  Style: ['Footwear', 'Bags', 'Accessories', 'Clothing', 'Accessories', 'Bags'],
  'Self-care': ['Home fragrance', 'Fragrance', 'Skin care', 'Skin care', 'Body care', 'Skin care'],
  Kitchen: ['Coffee & tea', 'Coffee & tea', 'Coffee & tea', 'Kitchen tools', 'Drinkware', 'Tableware'],
  Outdoors: ['Cycling', 'Camping', 'Fitness', 'Bags', 'Fitness', 'Camping'],
  Stationery: ['Books', 'Paper', 'Writing', 'Workspace', 'Art supplies', 'Art supplies'],
  Pantry: ['Bakery', 'Bakery', 'Fresh produce', 'Treats', 'Coffee', 'Fresh produce'],
};
const RELEASE_OFFSETS = [0, 0, 0, 0, 1, 3, 1, 2, 2, 3, 4, 5];

/** Local calendar arithmetic rather than UTC conversion (which can shift a date). */
export function storeDay(anchor: Date, daysAgo = 0): string {
  const date = new Date(anchor.getFullYear(), anchor.getMonth(), anchor.getDate() - daysAgo);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}
export function storeDays(anchor: Date, count = 7): string[] {
  return Array.from({ length: count }, (_, i) => storeDay(anchor, i));
}
export function buildStoreItems(products: readonly PreviewProduct[], sellerId: string, anchor: Date): StoreItem[] {
  if (!sellerId) return [];
  return products.filter(product => product.sellerId === sellerId).map((product, ordinal) => ({
    product, ordinal,
    section: SECTIONS[product.category]?.[ordinal % 6] ?? product.category,
    day: storeDay(anchor, RELEASE_OFFSETS[ordinal] ?? 4 + (ordinal % 3)),
    sold: Number(product.soldLabel.replace(/,/g, '').match(/^\d+/)?.[0] ?? 0),
  }));
}
export function selectStoreItems(items: readonly StoreItem[], query: string, sort: StoreSort,
  filter: StoreFilter, favorites: readonly string[] = [], recent: readonly string[] = []): StoreItem[] {
  const terms = query.toLowerCase().trim().split(/\s+/).filter(Boolean);
  const result = items.filter(item => {
    const product = item.product;
    const haystack = [product.title, product.subtitle, product.description, product.sellerName, product.category,
      item.section, ...product.tags, ...product.options.flatMap(option => option.values)].join(' ').toLowerCase();
    if (!terms.every(term => haystack.includes(term))) return false;
    if (filter === 'deals') return (product.originalPrice ?? 0) > product.price;
    if (filter === 'new') return product.isNew || item.day === items[0]?.day;
    if (filter === 'popular') return item.sold >= 500;
    if (filter === 'voucher') return product.price > 0;
    if (filter === 'edition') return product.id.endsWith('-store-edition');
    if (filter === 'local') return !!product.isLocal;
    if (filter === 'saved') return favorites.includes(product.id);
    if (filter === 'recent') return recent.includes(product.id);
    return true;
  });
  const compare = (a: StoreItem, b: StoreItem) => {
    switch (sort) {
      case 'sales': return b.sold - a.sold;
      case 'newest': return b.day.localeCompare(a.day);
      case 'priceLow': return a.product.price - b.product.price;
      case 'priceHigh': return b.product.price - a.product.price;
      default: return 0;
    }
  };
  return result.sort((a, b) => compare(a, b) || a.ordinal - b.ordinal);
}
export function groupStoreItems(items: readonly StoreItem[]): StoreSection[] {
  const grouped = new Map<string, StoreItem[]>();
  for (const item of items) {
    const group = grouped.get(item.section) ?? [];
    group.push(item);
    grouped.set(item.section, group);
  }
  return Array.from(grouped, ([title, items]) => ({ title, items }));
}
export function categoryAtOffset(sections: readonly string[], offsets: Readonly<Record<string, number>>, y: number): string {
  let current = sections[0] ?? '';
  for (const title of sections) if (offsets[title] !== undefined && offsets[title] <= y + 8) current = title;
  return current;
}
export function arrivalsOn(items: readonly StoreItem[], day: string): StoreItem[] {
  return items.filter(item => item.day === day);
}

/** Continuous manual browsing reaches the final group at the natural bottom.
 * A short list which already fits never pretends it has been scrolled.
 */
export function categoryAtScrollPosition(sections: readonly string[], offsets: Readonly<Record<string, number>>,
  y: number, viewport: number, content: number): string {
  const max = Math.max(0, content - viewport);
  const last = sections[sections.length - 1];
  if (viewport > 0 && max > 1 && y >= max - 1 && last && Number.isFinite(offsets[last])) return last;
  return categoryAtOffset(sections, offsets, Math.max(0, y));
}

/** Use the natural scroll range. Do not manufacture a viewport of blank space
 * merely to align a short final category to the very top.
 */
export function categoryTapDestination(offset: number | undefined, viewport: number, content: number): number | null {
  if (offset === undefined || !Number.isFinite(offset) || offset < 0 ||
      !Number.isFinite(viewport) || viewport <= 0 || !Number.isFinite(content) || content <= 0 || offset > content) return null;
  return Math.min(offset, Math.max(0, content - viewport));
}

/** One measured native scroll command per rail tap; no per-frame bridge writes. */
export function createCategoryRailController(write: (y: number, animated: boolean) => void) {
  let target: {title: string; destination: number | null} | null = null;
  let commandTarget: number | null = null;
  let actual = 0;
  let settled = false;
  const select = (title: string) => {target = {title, destination: null}; settled = false;};
  const flush = (offsets: Readonly<Record<string, number>>, viewport: number, content: number,
    reducedMotion = false, releaseOnArrival = false): boolean => {
    if (!target || target.destination !== null) return false;
    const destination = categoryTapDestination(offsets[target.title], viewport, content);
    if (destination === null) return false;
    const animated = !reducedMotion && Math.abs(destination - actual) > 1;
    target.destination = destination;
    commandTarget = animated ? destination : null;
    if (!animated && releaseOnArrival && Math.abs(destination - actual) <= 1) settled = true;
    write(destination, animated);
    return true;
  };
  const observe = (y: number, releaseOnArrival = false): boolean => {
    actual = Math.max(0, y);
    if (commandTarget !== null && Math.abs(actual - commandTarget) <= 1) commandTarget = null;
    if (target?.destination != null && releaseOnArrival) {
      if (Math.abs(actual - target.destination) <= 1) settled = true;
      else if (settled) {target = null; settled = false;}
    }
    return target !== null;
  };
  const interrupt = (y = actual, stopNative = false) => {
    actual = Math.max(0, y);
    const stop = stopNative && commandTarget !== null;
    target = null; commandTarget = null; settled = false;
    if (stop) write(actual, false);
  };
  return {select, flush, observe, interrupt, hasTarget: () => target !== null};
}

/** Last tapped valid date wins, even when React batches rapid selections. */
export function selectArrivalDay(current: string, requested: string, days: readonly string[]): string {
  return days.includes(requested) ? requested : current;
}

/** Presentation only; the voucher matches the existing one-item disclosure. */
export function storeMerchandising(item: StoreItem): string[] {
  const product = item.product;
  const tags: string[] = [];
  if ((product.originalPrice ?? 0) > product.price) tags.push('Save ' + formatShoppingPrice(product,(product.originalPrice ?? product.price) - product.price));
  if(product.catalogue){if(product.isNew)tags.push('New arrival');return tags;}
  if (item.sold >= 500) tags.push('Bestseller');
  if (product.isNew) tags.push('New arrival');
  if (product.isLocal) tags.push('Local delivery');
  if (product.price > 0) tags.push(formatPreviewPrice(Math.min(50, product.price)) + ' voucher');
  if (product.id.endsWith('-store-edition')) tags.push('Shop edition');
  return tags;
}
export function storeSearchHints(items: readonly StoreItem[], seller: string): string[] {
  const hints = items.filter(item => !item.product.id.endsWith('-store-edition')).map(item => item.product.title);
  return Array.from(new Set(hints.length ? hints : [seller + ' finds']));
}
/** Real measured row offsets, with shared positions for grid rows. */
export function storeCataloguePosition(ids: readonly string[], offsets: Readonly<Record<string, number>>, y: number, viewport: number, content: number): number {
  if (!ids.length) return 0;
  if (content - viewport > 1 && y >= content - viewport - 2) return ids.length;
  let first = 0, latest = -Infinity;
  for (let i=0;i<ids.length;i++) {
    const top = offsets[ids[i]];
    if (Number.isFinite(top) && top <= Math.max(0,y)+8 && top > latest + 1) {first = i; latest = top;}
  }
  return first + 1;
}
export function storeCampaignSeconds(end: number, now: number): number {
  return Math.max(0, Math.ceil((end-now)/1000));
}
export function storeCampaignLabel(seconds: number): string {
  const whole = Math.max(0, Math.floor(seconds));
  return [Math.floor(whole/3600), Math.floor(whole/60)%60, whole%60].map(value => String(value).padStart(2,'0')).join(':');
}

/** Local, stable sample-only campaign. Never changes the real preview quote. */
const demoCampaignEnds = new Map<string,number>();
export function previewCampaignEnd(product: PreviewProduct, now: number): number | null {
 if ((product.originalPrice ?? 0) <= product.price) return null;
 const existing=demoCampaignEnds.get(product.id);
 if (existing!==undefined) return existing;
 const end=now+7200000;
 demoCampaignEnds.set(product.id,end);
 return end;
}
/** Fictional, deterministic sample repeat-pick count, not buyer telemetry. */
export function previewRepeatPicks(product: PreviewProduct): number {
 return Math.max(0,Math.floor(Number(product.soldLabel.replace(/,/g,'').match(/^\d+/)?.[0]??0)/8));
}
