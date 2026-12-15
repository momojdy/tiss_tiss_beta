import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { supabase } from '../../../lib/supabase';
import type { JourneyFinanceRow, JourneyFinanceState } from './memberJourney';

const loading = { status: 'loading' } as const;

export function useMemberJourneyFinance(owner?: string, active = false) {
  const [result, setResult] = useState<{ owner: string; finance: JourneyFinanceState }>();
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!owner || !active) return;
    const controller = new AbortController();
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') setRevision(previous => previous + 1);
    });
    void (async () => {
      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (authError || auth.user?.id !== owner) throw new Error('Member session unavailable');
        const { data, error } = await supabase.rpc('wantiss_my_journey_finance').abortSignal(controller.signal);
        if (error || !Array.isArray(data)) throw new Error('Journey totals unavailable');
        if (!controller.signal.aborted) setResult({ owner, finance: { status: 'ready', rows: data as JourneyFinanceRow[] } });
      } catch {
        if (!controller.signal.aborted) setResult({ owner, finance: { status: 'error' } });
      }
    })();
    return () => {
      controller.abort();
      subscription.remove();
    };
  }, [owner, active, revision]);

  return {
    finance: result?.owner === owner ? result?.finance ?? loading : loading,
    retryFinance: () => {
      setResult(undefined);
      setRevision(previous => previous + 1);
    },
  };
}
