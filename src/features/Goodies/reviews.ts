import {useCallback, useEffect, useRef, useState} from 'react';
import {supabase} from '../../lib/supabase';
import {S, STB, emit} from './store';
import {label} from './content';
import {discussionProfile} from '../../screens/Main/profilePreview/content-discussion';
import type {ConnectionPerson} from '../../screens/Main/profilePreview/connections';

const reviewListeners = new Set<(storeId: string) => void>();
export async function notifyStoreReviewsChanged(storeId: string) {
  reviewListeners.forEach(listener => listener(storeId));
  const store = STB[storeId], account = S.accountId;
  if (!store?.businessId) return;
  try {
    const {data, error} = await supabase.rpc('goodies_store_review_summaries', {p_business_ids: [store.businessId]});
    if (error || !Array.isArray(data)) throw error || new Error('Invalid rating response');
    if (S.accountId !== account || STB[storeId] !== store) return;
    const summary = data.find((row: any) => row.business_id === store.businessId);
    const rating = summary ? Number(summary.rating) : 0, count = summary ? Number(summary.review_count) : 0;
    if (!Number.isFinite(rating) || rating < 0 || rating > 5 || !Number.isSafeInteger(count) || count < 0) throw new Error('Invalid rating response');
    store.r = rating;store.rv = count;
    store.ratingsAvailable = true;
  } catch {if (S.accountId === account && STB[storeId] === store) store.ratingsAvailable = false;}
  if (S.accountId === account && STB[storeId] === store) emit();
}

export async function readReviewProfiles(storeId: string, orderIds: string[]) {
  const profiles = new Map<string, ConnectionPerson>();
  if (!orderIds.length) return profiles;
  const { data, error } = await supabase.rpc('wantiss_goodies_review_profiles', {p_store: storeId, p_orders: orderIds});
  if (!error && Array.isArray(data)) for (const row of data) {
    if (typeof row.order_id === 'string' && typeof row.author_id === 'string') {
      profiles.set(row.order_id, discussionProfile(row));
    }
  }
  return profiles;
}

type ReviewPage = {key: string; rows: any[]; loading: boolean; error: boolean; hasMore: boolean};
export function useStoreReviews(storeId: string) {
  const accountId = S.accountId;
  const requestKey = JSON.stringify([accountId || '', storeId]);
  const [page, setPage] = useState<ReviewPage>({key: '', rows: [], loading: true, error: false, hasMore: false});
  const offset = useRef(0), generation = useRef(0), inFlight = useRef(false), refreshPending = useRef(false);
  const load = useCallback(async function loadPage(more = false): Promise<void> {
    if (inFlight.current) {if (!more) refreshPending.current = true;return;}
    const epoch = generation.current, account = accountId;
    inFlight.current = true;
    setPage(old => ({...(old.key === requestKey ? old : {key: requestKey, rows: [], hasMore: false}), loading: true, error: false}));
    try {
      const {data, error: failure} = await supabase.rpc('goodies_store_reviews', {p_store_id: storeId, p_offset: more ? offset.current : 0, p_limit: 20});
      if (failure || !Array.isArray(data)) throw failure || new Error('Invalid review response');
      if (generation.current !== epoch || S.accountId !== account) return;
      const orderIds = data.flatMap(row => typeof row.order_id === 'string' ? [row.order_id] : []);
      const profiles = await readReviewProfiles(storeId, orderIds).catch(() => new Map<string, ConnectionPerson>());
      if (generation.current !== epoch || S.accountId !== account) return;
      const next = data.map(row => ({...row, profile: profiles.get(row.order_id)}));
      offset.current = (more ? offset.current : 0) + data.length;
      setPage(old => ({key: requestKey, rows: more && old.key === requestKey ? [...old.rows, ...next] : next, loading: false, error: false, hasMore: data.length === 20}));
    } catch {
      if (generation.current === epoch && S.accountId === account) setPage(old => ({...old, error: true}));
    } finally {
      if (generation.current === epoch && S.accountId === account) {
        inFlight.current = false;
        setPage(old => ({...old, loading: false}));
        if (refreshPending.current) {refreshPending.current = false;void loadPage();}
      }
    }
  }, [storeId, accountId, requestKey]);
  useEffect(() => {
    const epoch = ++generation.current;
    inFlight.current = false;refreshPending.current = false;offset.current = 0;
    void load();
    const listener = (changedStore: string) => {if (changedStore === storeId) void load();};
    reviewListeners.add(listener);
    return () => {reviewListeners.delete(listener);generation.current = epoch + 1;};
  }, [load, storeId]);
  const current = page.key === requestKey;
  return {rows: current ? page.rows.map((r: any) => ({orderId: r.order_id, n: r.is_mine ? label('lbl.reviewYou', 'You') : label('lbl.reviewCustomer', 'Customer'), r: r.rating, t: r.comment, d: new Date(r.created_at).toLocaleDateString(S.lang), you: r.is_mine, profile: r.profile as ConnectionPerson | undefined})) : [], loading: !current || page.loading, error: current && page.error, hasMore: current && page.hasMore, reload: () => load(), more: () => load(true)};
}
