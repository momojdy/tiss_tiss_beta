import { useLayoutEffect, useRef, useState } from 'react';
import { supabase } from './supabase';
import { checkGoodiesShortcut, type GoodiesShortcutOutcome, type GoodiesShortcutState } from './goodiesShortcutPolicy';
import { FEATURE_ENTRY_RPC,decodeFeatureEntryRegistry,allowsFeatureEntry } from './featureEntryRegistry';

/** One cancellable attempt per authenticated Home instance; market changes are not entry decisions. */
export function useGoodiesShortcut(owner: string | undefined, scope: string | undefined, offline: boolean, onOpen?: () => void) {
  const [state, setState] = useState<GoodiesShortcutState>('idle');
  const pending = useRef<AbortController | null>(null);
  const cancel = () => { pending.current?.abort(); pending.current = null; };
  useLayoutEffect(() => { setState('idle'); return cancel; }, [owner, scope, offline]);
  const close = () => { cancel(); setState('idle'); };
  const press = async () => {
    if (pending.current) return;
    if (!owner || !scope || !onOpen) { setState('unavailable'); return; }
    if (offline) { setState('error'); return; }
    const controller = new AbortController();
    pending.current = controller;
    setState('loading');
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      const result = await Promise.race([
        checkGoodiesShortcut(owner, async () => {
          const { data, error } = await supabase.auth.getSession();
          const session = data.session;
          return error || !session ? null : { userId: session.user.id, token: session.access_token };
        }, async signal => {
          const registry=await supabase.rpc(FEATURE_ENTRY_RPC).abortSignal(signal);
          if(signal.aborted||registry.error||!allowsFeatureEntry(decodeFeatureEntryRegistry(registry.data),'goodies',false))return {data:null,error:new Error('Feature entry unavailable')};
          const { data, error } = await supabase.rpc('get_my_goodies_access_status').abortSignal(signal);
          return { data, error };
        }, controller.signal),
        new Promise<GoodiesShortcutOutcome>(resolve => {
          timer = setTimeout(() => { resolve('error'); controller.abort(); }, 8000);
        }),
      ]);
      if (pending.current !== controller) return;
      if (result === 'allowed' && !controller.signal.aborted) { setState('idle'); onOpen(); }
      else setState(result === 'restricted' && !controller.signal.aborted ? 'restricted' : 'error');
    } catch { if (pending.current === controller) setState('error'); }
    finally {
      if (timer !== undefined) clearTimeout(timer);
      if (pending.current === controller) pending.current = null;
    }
  };
  return { state, close, press };
}
