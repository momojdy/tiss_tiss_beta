import { useState, useRef, useCallback, useEffect } from 'react';
import { AppState } from 'react-native';
import { practiceAction, type Snapshot, type Command, type Kind } from '../../../services/arenaPractice';
export type { Kind, Match, Board } from '../../../services/arenaPractice';
export function useArena(kind: Kind) {
  const [state, set] = useState<Snapshot>(),
    [offline, fail] = useState(false),
    [busy, lock] = useState(false);
  const pending = useRef<{ ctrl: AbortController; cmd: Command } | null>(null);
  const g = state?.game,
    version = state?.version,
    id = g?.id,
    rev = g?.rev;
  const send = useCallback(
    async (cmd: Command, val?: number | number[]) => {
      if (pending.current) {
        if (cmd === 'sync' || pending.current.cmd !== 'sync') return;
        pending.current.ctrl.abort();
      }
      const ctrl = new AbortController();
      pending.current = { ctrl, cmd };
      const timer = setTimeout(() => ctrl.abort(), 8000);
      if (cmd !== 'sync') lock(true);
      try {
        const next = await practiceAction(kind, cmd, version, id, rev, val, ctrl.signal);
        if (ctrl.signal.aborted) return;
        set(next);
        fail(false);
        return next;
      } catch {
        if (pending.current?.ctrl === ctrl) fail(true);
      } finally {
        clearTimeout(timer);
        if (pending.current?.ctrl === ctrl) {
          pending.current = null;
          lock(false);
        }
      }
    },
    [kind, version, id, rev],
  );
  const active = !!g && !['finished', 'cancelled'].includes(g.phase);
  useEffect(() => {
    const timer = setTimeout(() => void send('sync'), 0);
    const sub = AppState.addEventListener('change', (v) => {
      if (v === 'active') void send('sync');
    });
    const poll =
      active || offline
        ? setInterval(
            () => {
              if (AppState.currentState !== 'background') void send('sync');
            },
            offline ? 2500 : 600,
          )
        : undefined;
    return () => {
      clearTimeout(timer);
      clearInterval(poll);
      sub.remove();
    };
  }, [send, active, offline]);
  useEffect(
    () => () => {
      pending.current?.ctrl.abort();
      pending.current = null;
    },
    [],
  );
  return { state, send, busy, offline };
}
