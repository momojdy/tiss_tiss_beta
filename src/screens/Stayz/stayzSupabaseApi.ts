import { SupabaseClient } from '@supabase/supabase-js';
import { decode } from 'base64-arraybuffer';
import { Booking, BookingInput, BookingResult, ChatMessage, Listing, Notice, Review, Thread } from './stayzTypes';
import { StayzApi } from './stayzApi';
import { parseStayzLabels, STAYZ_CONTENT_KEY } from './stayzContentSchema';

const fail = (e: { message: string } | null) => {
  if (e) throw new Error(e.message === 'auth' ? 'auth' : 'Stayz could not complete this request. Please try again.');
};

export const mapListing = (row: any): Listing => {
  const a = row.attributes ?? {};
  const num = (v: any) => (v === null || v === undefined || v === '' ? undefined : Number(v));
  return {
    id: row.id,
    businessId: row.business_id,
    title: row.title,
    type: a.ptype,
    description: row.description ?? '',
    address: a.address ?? '',
    city: a.city ?? '',
    country: a.country ?? '',
    lat: Number(a.lat ?? NaN),
    lng: Number(a.lng ?? NaN),
    timeZone: a.timeZone ?? 'America/Port-au-Prince',
    taxPercent: Number(a.taxPercent ?? 0),
    cleaningFlat: a.cleaningFlat == null ? undefined : Number(a.cleaningFlat),
    cleaningPercent: Number(a.cleaningPercent ?? 0),
    extendedWeekly: Number(a.extendedWeekly ?? 0),
    photos: row.photos ?? [],
    photoCats: a.photoCats ?? [],
    modes: (a.modes ?? ['Overnight']).map((m: string) => m.toLowerCase().replace(' ', '')),
    guests: Number(a.guests ?? 1),
    bedrooms: Number(a.bedrooms ?? 1),
    baths: Number(a.baths ?? 1),
    amenities: a.amenities ?? [],
    rooms: (a.rooms ?? []).map((r: any, i: number) => ({ ...r, id: r.id ?? String(i), name: r.name, qty: Number(r.qty ?? 1), sleeps: Number(r.sleeps ?? 2), price: Number(r.price ?? a.price ?? 0), photos: r.photos ?? [] })),
    hourly: (a.hourly ?? []).map((h: any) => ({ hours: Number(h.hours), price: Number(h.price) })),
    hrFrom: a.hrFrom ?? '08:00',
    hrUntil: a.hrUntil ?? '22:00',
    dayUse: (a.dayUse ?? []).map((d: any) => ({ from: d.from, until: d.until, price: Number(d.price) })),
    price: Number(a.price ?? row.price ?? 0),
    weekend: num(a.weekend),
    weekly: num(a.weekly),
    monthly: num(a.monthly),
    minNights: Number(a.minNights ?? 1),
    maxNights: num(a.maxNights),
    breakfast: num(a.breakfast),
    deposit: num(a.deposit),
    cxAllowed: a.cxAllowed !== false,
    cxFree: Number(a.cxFree ?? 48),
    cxLate: Number(a.cxLate ?? 0),
    cxNote: a.cxNote,
    extOn: a.extOn === true,
    extPrice: num(a.extPrice),
    checkin: a.checkin ?? '15:00',
    checkout: a.checkout ?? '11:00',
    rules: typeof a.rules === 'string' ? a.rules : Object.entries(a.rules ?? {}).filter(([, value]) => value !== false && value != null).map(([key, value]) => value === true ? key : `${key}: ${String(value)}`).join('\n'),
    instant: a.instant === true,
    verified: row.verified === true,
    stays: Number(row.stays ?? 0),
    rating: Number(row.rating ?? 0),
    reviewCount: Number(row.review_count ?? 0),
    promo: row.promo ?? undefined,
  };
};

export const createSupabaseApi = (db: SupabaseClient): StayzApi => {
  const rpc = async <T,>(name: string, args?: Record<string, unknown>): Promise<T> => {
    const { data, error } = await db.rpc(name, args);
    fail(error);
    return data as T;
  };

  const userId = async () => {
    const { data } = await db.auth.getUser();
    if (!data.user) throw new Error('auth');
    return data.user.id;
  };

  return {
    async loadContent() {
      const records = await rpc<{content_key:string;version:number;payload:unknown}[]>('wantiss_cms_published_content', { p_locale: 'en' });
      const latest = records.filter(row => row.content_key === STAYZ_CONTENT_KEY).sort((a,b) => b.version-a.version)[0];
      return parseStayzLabels(latest?.payload);
    },
    async searchListings(q) {
      const { data, error } = await db.from('stayz_listings_view').select('*');
      fail(error);
      const hidden = await rpc<string[]>('stayz_unavailable_listings', { p_mode: q.mode, p_start: q.start, p_end: q.end });
      return (data ?? []).map(mapListing).filter(l => l.modes.includes(q.mode) && !hidden.includes(l.id));
    },
    async getListing(id) {
      const { data, error } = await db.from('stayz_listings_view').select('*').eq('id', id).single();
      fail(error);
      return mapListing(data);
    },
    async getListings(ids) {
      if (!ids.length) return [];
      const { data, error } = await db.from('stayz_listings_view').select('*').in('id', ids);
      fail(error);
      return (data ?? []).map(mapListing);
    },
    getUnavailableDates: (id, mode = 'overnight') => rpc<string[]>('stayz_unavailable_dates', { p_listing: id, p_mode: mode }),
    getBusyHours: (id, date) => rpc<string[]>('stayz_busy_hours', { p_listing: id, p_date: date }),
    async getReviews(id) {
      const { data, error } = await db.from('stayz_reviews_view').select('*').eq('listing_id', id).order('created_at', { ascending: false });
      fail(error);
      return Promise.all((data ?? []).map(async (r: any): Promise<Review> => {
        const paths: string[] = r.photos ?? [];
        const signed = paths.length ? await db.storage.from('stayz-review-photos').createSignedUrls(paths, 3600) : null;
        fail(signed?.error ?? null);
        return { id: r.id, author: r.author, rating: Number(r.rating), text: r.body ?? '', createdAt: r.created_at, photos: (signed?.data ?? []).flatMap(p => p.signedUrl ? [p.signedUrl] : []) };
      }));
    },
    listBookings: () => rpc<Booking[]>('stayz_my_bookings'),
    getBooking: id => rpc<Booking>('stayz_booking', { p_id: id }),
    prepareQuote: input => input.roomId ? rpc('stayz_prepare_room_quote',{p_listing:input.listingId,p_mode:input.mode,p_start:input.start,p_end:input.end,p_guests:input.guests,p_room:input.roomId,p_rooms:input.roomCount??1,p_promo:input.promoCode??null}) : rpc('stayz_prepare_quote', {
      p_listing: input.listingId, p_mode: input.mode, p_start: input.start, p_end: input.end,
      p_guests: input.guests, p_room: input.roomId ?? null, p_breakfast: input.breakfast, p_promo: input.promoCode ?? null,
    }),
    async createBooking(input: BookingInput): Promise<BookingResult> {
      try {
        if (!input.quoteId || input.methodId !== 'wallet') return { ok: false, reason: 'unavailable' };
        return await rpc<BookingResult>('stayz_book_quote', { p_quote: input.quoteId, p_special: input.special });
      } catch (e) {
        return { ok: false, reason: (e as Error).message === 'auth' ? 'auth' : 'network' };
      }
    },
    cancelBooking: id => rpc<Booking>('stayz_cancel_booking', { p_id: id }),
    prepareChangeQuote: (id, start, end) => rpc('stayz_prepare_change', { p_id: id, p_start: start, p_end: end }),
    prepareExtensionQuote: (id, units) => rpc('stayz_prepare_extension', { p_id: id, p_units: units }),
    requestChange: (id, _start, _end, _diff, quoteId) => rpc<Booking>('stayz_request_change', { p_id: id, p_quote: quoteId }),
    requestExtension: (id, _units, _price, _methodId, quoteId) => rpc<Booking>('stayz_request_extension', { p_id: id, p_quote: quoteId }),
    async uploadReviewPhoto(bookingId, base64) {
      const uid = await userId();
      if (!/^[0-9a-f-]{36}$/i.test(bookingId) || base64.length > 7 * 1024 * 1024) throw new Error('Invalid review photo');
      const bytes = decode(base64);
      if (!bytes.byteLength || bytes.byteLength > 5 * 1024 * 1024) throw new Error('Photos must be under 5 MB');
      const path = `${uid}/${bookingId}/${Date.now()}-${Math.random().toString(36).slice(2)}.jpg`;
      const { error } = await db.storage.from('stayz-review-photos').upload(path, bytes, { contentType: 'image/jpeg', upsert: false });
      fail(error);
      return path;
    },
    async submitReview(bookingId, rating, text, photos = []) {
      if (photos.length > 5) throw new Error('Choose up to 5 photos');
      await rpc('stayz_submit_review', { p_booking: bookingId, p_rating: rating, p_body: text, p_photos: photos });
    },
    async listSaved() {
      const { data, error } = await db.from('stayz_saved').select('listing_id');
      fail(error);
      return (data ?? []).map((r: any) => r.listing_id as string);
    },
    async toggleSaved(id) {
      const uid = await userId();
      const { data } = await db.from('stayz_saved').select('listing_id').eq('listing_id', id).maybeSingle();
      if (data) fail((await db.from('stayz_saved').delete().eq('listing_id', id).eq('user_id', uid)).error);
      else fail((await db.from('stayz_saved').insert({ listing_id: id, user_id: uid })).error);
      const { data: all, error } = await db.from('stayz_saved').select('listing_id');
      fail(error);
      return (all ?? []).map((r: any) => r.listing_id as string);
    },
    async walletBalance() {
      return Number(await rpc<number>('stayz_wallet_balance'));
    },
    async listPaymentMethods() {
      // Stayz checkout accepts only the Wantiss wallet.
      return [{ id: 'wallet', kind: 'wallet', label: 'Wallet' }];
    },
    listThreads: () => rpc<Thread[]>('stayz_threads'),
    startThread: (listingId, title) => rpc<string>('stayz_start_thread', { p_listing: listingId, p_title: title }),
    listMessages: id => rpc<ChatMessage[]>('stayz_messages', { p_thread: id }),
    sendMessage: (id, body, clientKey) => rpc<ChatMessage>('stayz_send_message', { p_thread: id, p_body: body, p_key: clientKey ?? `${Date.now()}-${Math.random().toString(36).slice(2).padEnd(12, '0')}` }),
    listNotices: () => rpc<Notice[]>('stayz_notices'),
    listSupport: () => rpc('stayz_support_list'),
    submitSupport: (body, clientKey, bookingId, kind = 'question') => rpc('stayz_support_submit', { p_body: body, p_key: clientKey, p_booking: bookingId ?? null, p_kind: kind }),
    async markNoticesRead() {
      await rpc('stayz_mark_notices_read');
    },
  };
};
