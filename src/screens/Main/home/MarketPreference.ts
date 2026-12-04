import type { SupabaseClient } from '@supabase/supabase-js';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const FAILURE = 'Shopping country request could not be confirmed';

/** Bound transport and suppress late results, including transports that ignore abort. */
function request<T>(signal: AbortSignal, work: (signal: AbortSignal) => PromiseLike<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const controller = new AbortController();
    let finished = false;
    const finish = (ok: boolean, value?: T) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      signal.removeEventListener('abort', cancel);
      if (!ok) { controller.abort(); reject(new Error(FAILURE)); }
      else resolve(value as T);
    };
    const cancel = () => finish(false);
    const timer = setTimeout(cancel, 10000);
    signal.addEventListener('abort', cancel, { once: true });
    if (signal.aborted) { cancel(); return; }
    void Promise.resolve().then(() => {
      if (finished) return;
      return work(controller.signal).then(value => finish(true, value), () => finish(false));
    }).catch(() => finish(false));
  });
}

/** Explicit account filter plus RLS; never infer absence from a failed read. */
export function readPreferredMarket(client: SupabaseClient, userId: string, signal: AbortSignal): Promise<string | undefined> {
  if (!UUID.test(userId)) return Promise.reject(new Error(FAILURE));
  return request(signal, async boundedSignal => {
    const { data, error } = await client.from('wantiss_shopping_preferences')
      .select('market_id').eq('user_id', userId).abortSignal(boundedSignal).maybeSingle();
    if (error) throw new Error(FAILURE);
    if (data === null) return undefined;
    if (!data || typeof data.market_id !== 'string' || !UUID.test(data.market_id)) throw new Error(FAILURE);
    return data.market_id;
  });
}

/** Only explicit confirmation calls this. Server RLS revalidates owner and listed market. */
export function savePreferredMarket(client: SupabaseClient, userId: string, marketId: string, signal: AbortSignal): Promise<void> {
  if (!UUID.test(userId) || !UUID.test(marketId)) return Promise.reject(new Error(FAILURE));
  return request(signal, async boundedSignal => {
    const { data, error } = await client.from('wantiss_shopping_preferences')
      .upsert({ user_id: userId, market_id: marketId }, { onConflict: 'user_id' })
      .select('market_id').abortSignal(boundedSignal).single();
    if (error || data?.market_id !== marketId) throw new Error(FAILURE);
  });
}
