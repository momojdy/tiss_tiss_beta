import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { practiceAction, type Action, type Snapshot } from '../../../services/oddEvenPractice';
export type { Game } from '../../../services/oddEvenPractice';
export function useGame() {
  const [state, set] = useState<Snapshot>();
  const [busy, lock] = useState(false),
    [offline, fail] = useState(false);
  const pending = useRef<{ action: Action; controller: AbortController } | null>(null);
  const version = state?.version;
  const { id, round, phase } = state?.game ?? {};
  const send = useCallback(
    async (action: Action, card?: number) => {
      if (pending.current) {
        if (action === 'sync' || pending.current.action !== 'sync') return;
        pending.current.controller.abort();
      }
      const controller = new AbortController();
      pending.current = { action, controller };
      if (action !== 'sync') lock(true);
      const timer = setTimeout(() => controller.abort(), 6500);
      try {
        const next = await practiceAction(action, version, id, round, card, controller.signal);
        if (controller.signal.aborted) return;
        set(next);
        fail(false);
        return next;
      } catch {
        if (pending.current?.controller === controller) fail(true);
      } finally {
        clearTimeout(timer);
        if (pending.current?.controller === controller) {
          pending.current = null;
          lock(false);
        }
      }
    },
    [version, id, round],
  );
  useEffect(() => {
    const first = setTimeout(() => void send('sync'), 0);
    const listener = AppState.addEventListener('change', (s) => {
      if (s === 'active') void send('sync');
    });
    return () => {
      clearTimeout(first);
      listener.remove();
    };
  }, [send]);
  useEffect(() => {
    if (!offline && (!phase || ['finished', 'cancelled'].includes(phase))) return;
    const t = setInterval(
      () => {
        if (AppState.currentState !== 'background') void send('sync');
      },
      offline ? 2200 : phase === 'waiting' ? 900 : 500,
    );
    return () => clearInterval(t);
  }, [send, phase, offline]);
  useEffect(
    () => () => {
      pending.current?.controller.abort();
      pending.current = null;
    },
    [],
  );
  return { state, busy, offline, send };
}
