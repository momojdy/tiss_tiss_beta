import { useEffect } from 'react';
import { AppState } from 'react-native';
import { supabase } from '../../../lib/supabase';

export const workViewDuration = 1000;

export async function recordWorkView(work: string) {
  if (AppState.currentState === 'active') {
    await supabase.rpc('wantiss_record_work_view', { p_work: work });
  }
}

export function useWorkView(work?: string) {
  useEffect(() => {
    if (!work) return;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let recorded = false;
    const schedule = (state: string) => {
      clearTimeout(timer);
      if (state !== 'active' || recorded) return;
      timer = setTimeout(() => {
        recorded = true;
        void recordWorkView(work).catch(() => undefined);
      }, workViewDuration);
    };

    schedule(AppState.currentState);
    const subscription = AppState.addEventListener('change', schedule);
    return () => {
      clearTimeout(timer);
      subscription.remove();
    };
  }, [work]);
}
