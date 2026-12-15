import { useEffect, useState } from 'react';
import { supabase } from '../../../lib/supabase';

export const achievementRoute = 'achievements';
export const achievementTarget = 887;
export type Achievement = { slot: number; title: string; criteria: string; earned_at: string | null };
type Progress = { target: number; earned: number; catalog: Achievement[] | null };

export function useMemberAchievements(owner: string | undefined, includeCatalog: boolean, active: boolean) {
  const [last, setLast] = useState<{ owner: string; progress: Progress }>();
  const [failed, setFailed] = useState<{ owner: string; includeCatalog: boolean }>();
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    if (!owner || !active) return;
    const controller = new AbortController();
    const { signal } = controller;
    void (async () => {
      try {
        const { data: auth, error: authError } = await supabase.auth.getUser();
        if (signal.aborted) return;
        if (authError || auth.user?.id !== owner) throw new Error('Member session unavailable');
        const { data, error } = await supabase.rpc('wantiss_my_achievements', { p_include_catalog: includeCatalog })
          .abortSignal(signal);
        if (error || !data) throw new Error('Achievements unavailable');
        if (!signal.aborted) {
          const progress = data as Progress;
          setLast(previous => ({
            owner,
            progress: {
              ...progress,
              catalog: progress.catalog ?? (previous?.owner === owner ? previous.progress.catalog : null),
            },
          }));
          setFailed(undefined);
        }
      } catch {
        if (!signal.aborted) setFailed({ owner, includeCatalog });
      }
    })();
    return () => controller.abort();
  }, [owner, includeCatalog, active, revision]);

  return {
    progress: last?.owner === owner ? last?.progress : undefined,
    unavailable: !!failed && failed.owner === owner && failed.includeCatalog === includeCatalog,
    retry: () => {
      setFailed(undefined);
      setRevision(previous => previous + 1);
    },
  };
}
