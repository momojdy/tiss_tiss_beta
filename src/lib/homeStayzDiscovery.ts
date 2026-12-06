import { parseChannelError } from './homeChannelContract';
import { readGoodiesContext, type DiscoveryRpc } from './homeGoodiesDiscovery';
import { parseListingEntry, type ListingEntry, type ListingPrice } from './homeListingContract';

const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const revision = /^[0-9a-f]{64}$/;

const coverPrefix = 'https://ycbirmgppwavorwudlrv.supabase.co/storage/v1/object/public/listing-photos/';

export function stayzCoverUrl(entry: ListingEntry): string | undefined {
  const cover = entry.listing.media[0];
  if (!cover || cover.type !== 'image' || cover.access !== 'public' || !cover.thumbnailUrl?.startsWith(coverPrefix)
    || cover.previewUrl || cover.posterUrl || !/^[A-Za-z0-9_-]{1,128}$/.test(cover.version)) return undefined;
  const [business, property, directory, file, ...extra] = cover.thumbnailUrl.slice(coverPrefix.length).split('/');
  if (!uuid.test(business) || property !== entry.listing.ref.sourceId || directory !== 'photos'
    || !file || !/^[A-Za-z0-9_.-]+[.](jpg|jpeg|png|webp)$/.test(file) || extra.length) return undefined;
  return cover.thumbnailUrl + '?wantiss_v=' + encodeURIComponent(cover.version);
}

export function stayzNightlyPrice(price: ListingPrice | undefined): string | undefined {
  const amount = price?.amount;
  if (!price || price.kind !== 'exact' || price.unit !== 'night' || !price.indicative
    || price.conversion || !amount || amount.currency !== 'USD' || amount.exponent !== 2
    || !/^[1-9][0-9]{0,29}$/.test(amount.minor)) return undefined;
  const digits = amount.minor.padStart(3, '0');
  return 'USD ' + digits.slice(0, -2) + '.' + digits.slice(-2);
}

type Surface = 'discover' | 'search';
export type StayzListingPage = {
  entries: ListingEntry[];
  next: string | null;
  until: number;
  contextRevision: string;
};
type Request = { marketId: string; surface: Surface; query?: string; after?: string };
type Route = { id: string; sourceRevision: string; contextRevision: string };

export async function readStayzDiscovery(
  rpc: DiscoveryRpc, request: Request, signal: AbortSignal, route?: Route,
): Promise<StayzListingPage> {
  const context = await readGoodiesContext(rpc, request.marketId, signal);
  if (route && context.contextRevision !== route.contextRevision) throw new Error('CONTEXT_CHANGED');
  const start = performance.now();
  const { data, error } = await rpc('wantiss_stayz_discovery_v1', {
    p_market: request.marketId, p_context: context.contextRevision, p_surface: request.surface,
    p_query: route ? null : request.query ?? null, p_after: route ? null : request.after ?? null,
    p_listing: route?.id ?? null, p_source_revision: route?.sourceRevision ?? null,
  }, signal);
  if (signal.aborted || error) throw new Error('UNAVAILABLE');
  const failed = parseChannelError(data);
  if (failed) throw new Error(failed.code);
  const raw = data as Record<string, unknown> | null;
  if (!raw || raw.v !== 1 || raw.contextRevision !== context.contextRevision
    || typeof raw.serverTime !== 'string' || typeof raw.validUntil !== 'string'
    || !Array.isArray(raw.entries) || raw.entries.length > 20
    || raw.next !== null && (typeof raw.next !== 'string' || !uuid.test(raw.next) || (request.after && raw.next <= request.after))) {
    throw new Error('INVALID_RESPONSE');
  }
  const duration = Date.parse(raw.validUntil) - Date.parse(raw.serverTime);
  if (!Number.isFinite(duration) || duration <= 0 || duration > 5000 || performance.now() >= start + duration) {
    throw new Error('EXPIRED');
  }
  const entries: ListingEntry[] = [];
  for (const value of raw.entries) {
    const e = parseListingEntry(value, { marketId: request.marketId, serverTime: raw.serverTime });
    if (!e || e.listing.ref.feature !== 'stayz' || e.listing.ref.kind !== 'property'
      || !uuid.test(e.listing.ref.sourceId) || !revision.test(e.listing.sourceRevision)
      || e.listing.marketIds.length !== 1 || e.listing.availability !== 'scheduleRequired'
      || e.listing.validUntil !== raw.validUntil || e.listing.media.length > 1
      || (e.listing.media.length === 1 && !stayzCoverUrl(e))
      || (e.listing.price && !stayzNightlyPrice(e.listing.price))
      || entries.some(item => item.entryId === e.entryId)) {
      throw new Error('INVALID_RESPONSE');
    }
    entries.push(e);
  }
  if (route && (entries.length !== 1 || entries[0].listing.ref.sourceId !== route.id
    || entries[0].listing.sourceRevision !== route.sourceRevision || raw.next !== null)) {
    throw new Error('UNAVAILABLE');
  }
  return { entries, next: raw.next as string | null, until: start + duration, contextRevision: context.contextRevision };
}
