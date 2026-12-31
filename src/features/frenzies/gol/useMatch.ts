import { AppState } from 'react-native';
import { useCallback, useEffect, useRef, useState } from 'react';
import { practiceCommand, type Snapshot, type Command } from '../../../services/golPractice';
export type { Round, Start, Game } from '../../../services/golPractice';
export function useMatch() {
  const latest = useRef<Snapshot | undefined>(undefined);
  const [state, set] = useState<Snapshot>();
  const [problem, fail] = useState<'connection' | 'unavailable' | null>(null);
  const offline = problem !== null;
  const [busy, lock] = useState(false);
  const [seconds, tick] = useState(30);
  const end = useRef(0);
  const pending = useRef<{ cmd: Command; controller: AbortController } | null>(null);
  const send = useCallback(async (cmd: Command, val?: number) => {
    // A background refresh must never swallow a time-sensitive tap.
    if (pending.current) {
      if (cmd === 'sync' || pending.current.cmd !== 'sync') return;
      pending.current.controller.abort();
    }
    if (cmd !== 'sync') lock(true);
    const prev = latest.current;
    const start = Date.now();
    const controller = new AbortController();
    pending.current = { cmd, controller };
    const timer = setTimeout(() => controller.abort(), 9000);
    try {
      const next = await practiceCommand(cmd, prev, val, controller.signal);
      if (controller.signal.aborted) return;
      const g = next.game;
      if (g) {
        end.current = (start + Date.now()) / 2 + Date.parse(g.deadline) - Date.parse(g.server);
        tick(Math.max(0, Math.ceil((end.current - Date.now()) / 1000)));
      }
      latest.current = next;
      set(next);
      fail(null);
      return next;
    } catch (error) {
      if (pending.current?.controller === controller) {
        const code = (error as { code?: string } | null)?.code;
        fail(code === 'PGRST202' || code === '42883' ? 'unavailable' : 'connection');
      }
    } finally {
      clearTimeout(timer);
      if (pending.current?.controller === controller) {
        pending.current = null;
        lock(false);
      }
    }
  }, []);
  const game = state?.game;
  const watch = game && (game.phase === 'waiting' || game.phase === 'playing');
  useEffect(() => {
    const initial = setTimeout(() => void send('sync'), 0);
    const sub = AppState.addEventListener('change', (s) => {
      if (s === 'active') void send('sync');
    });
    return () => {
      clearTimeout(initial);
      sub.remove();
    };
  }, [send]);
  useEffect(() => {
    if (!watch) return;
    const t = setInterval(
      () => tick(Math.max(0, Math.ceil((end.current - Date.now()) / 1000))),
      200,
    );
    return () => clearInterval(t);
  }, [watch]);
  useEffect(() => {
    if (!watch || seconds !== 0) return;
    const timer = setTimeout(() => void send('sync'), 0);
    return () => clearTimeout(timer);
  }, [seconds, watch, send]);
  const playing = game?.phase === 'playing';
  const poll = problem !== 'unavailable' && (offline || (watch && (seconds === 0 || !game.bot)));
  useEffect(() => {
    if (!poll) return;
    const t = setInterval(
      () => {
        if (AppState.currentState !== 'background') void send('sync');
      },
      offline ? 3000 : playing && game?.mine != null ? 500 : 1200,
    );
    return () => clearInterval(t);
  }, [poll, offline, playing, game?.mine, send]);
  return { state, game, seconds, busy, send, offline, problem };
}
