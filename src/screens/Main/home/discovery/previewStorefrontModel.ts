import type { PreviewProduct } from './previewTypes';

/** Storefront-only presentation metadata. All product IDs are existing preview IDs. */
export type StoreSort = 'recommended' | 'sales' | 'newest' | 'priceLow' | 'priceHigh';
export type StoreFilter = 'all' | 'deals' | 'new' | 'popular' | 'saved' | 'recent';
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
const RELEASE_OFFSETS = [0, 0, 0, 0, 1, 3];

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
    section: SECTIONS[product.category]?.[ordinal] ?? product.category,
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

/** A rail tap owns selection until scrolling settles; only a free scroll can move chrome. */
export type CategoryScrollMotion = { y: number; chrome: number; selected: string };
export function categoryScrollStep(previous: CategoryScrollMotion, y: number, sections: readonly string[],
  offsets: Readonly<Record<string, number>>, target: string | null, chromeLimit: number): CategoryScrollMotion {
  const position = Math.max(0, y);
  if (target !== null) return { y: position, chrome: previous.chrome, selected: target };
  return {
    y: position,
    chrome: Math.max(0, Math.min(chromeLimit, previous.chrome + position - previous.y)),
    selected: categoryAtOffset(sections, offsets, position),
  };
}

/** One cancelable, frame-paced rail-tap animation; never queue native smooth scrolls.
 * The writer is injected so the same controller can be tested without a device.
 */
export function createCategoryTapDriver(
  schedule: (callback: (time: number) => void) => number,
  cancelFrame: (id: number) => void,
) {
  let frame: number | null = null;
  let generation = 0;
  let running = false;
  const stop = () => {
    generation++;
    if (frame !== null) cancelFrame(frame);
    frame = null;
    running = false;
  };
  const start = (from: number, to: number, write: (y: number) => void, reducedMotion = false) => {
    stop();
    const token = generation;
    const distance = Math.abs(to - from);
    if (distance <= 1 || reducedMotion) {write(to); return;}
    const duration = Math.max(200, Math.min(360, 180 + distance * 0.25));
    let first: number | null = null;
    running = true;
    const tick = (time: number) => {
      if (token !== generation) return;
      if (first === null) first = time;
      const progress = Math.min(1, Math.max(0, (time - first) / duration));
      const eased = progress * progress * (3 - 2 * progress);
      if (progress === 1) {
        frame = null;
        running = false;
        write(to);
        return;
      }
      write(from + (to - from) * eased);
      if (token === generation) frame = schedule(tick);
    };
    frame = schedule(tick);
  };
  return { start, stop, isRunning: () => running };
}

/** Last tapped valid date wins, even when React batches rapid selections. */
export function selectArrivalDay(current: string, requested: string, days: readonly string[]): string {
  return days.includes(requested) ? requested : current;
}
