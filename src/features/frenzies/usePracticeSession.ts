import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';
import { createSession, serverEnd, type PracticeRequest, type Problem } from './practiceSession';

type Timed = { game?: { phase: string; seconds?: number; deadline?: string; server?: string } | null };

export function usePracticeSession<S extends Timed, C extends string, V>(
  request: PracticeRequest<S, C, V>, sync: C, timeout = 9000,
) {
  const [state, set] = useState<S>();
  const [problem, fail] = useState<Problem | null>(null);
  const [busy, lock] = useState(true);
  const [seconds, tick] = useState(0);
  const end = useRef(0);
  const session = useRef<ReturnType<typeof createSession<S, C, V>> | null>(null);
  const send = useCallback((cmd: C, val?: V) =>
    session.current?.send(cmd, val) ?? Promise.resolve(undefined), []);

  useEffect(() => {
    const channel = createSession(request, sync, {
      lock, fail,
      accept(next, start, received) {
        end.current = next.game ? serverEnd(start, received, next.game) : 0;
        tick(Math.max(0, Math.ceil((end.current - received) / 1000)));
        set(next);
        fail(null);
      },
    }, timeout);
    session.current = channel;
    const sub = AppState.addEventListener('change', value => channel.foreground(value === 'active'));
    channel.foreground(AppState.currentState == null || AppState.currentState === 'active');
    return () => {
      sub.remove();
      channel.close();
      session.current = null;
    };
  }, [request, sync, timeout]);

  const game = state?.game;
  const watch = !!game && game.phase !== 'finished' && game.phase !== 'cancelled';
  useEffect(() => {
    if (!watch) return;
    const timer = setInterval(() => {
      if (AppState.currentState !== 'background') {
        tick(Math.max(0, Math.ceil((end.current - performance.now()) / 1000)));
      }
    }, 200);
    return () => clearInterval(timer);
  }, [watch]);

  const expired = watch && seconds === 0;
  useEffect(() => {
    if (expired) void send(sync);
  }, [expired, send, sync]);

  return { state, game, end, seconds, busy, send, offline: !!problem, problem, watch };
}
