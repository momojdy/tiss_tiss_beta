import { useEffect } from 'react';
import { usePracticeSession } from '../usePracticeSession';
import {
  practiceCommand,
  type Snapshot,
  type Command,
  type Payload,
} from '../../../services/ricochetPractice';
export type { Game, Start } from '../../../services/ricochetPractice';
export function useMatch() {
  const { state, end, seconds, busy, send, offline, problem, watch } = usePracticeSession<Snapshot, Command, Payload>(practiceCommand, 'sync');
  const game = state?.game;
  const rapid = game?.phase === 'aim' && (game.gold || game.locked);
  const poll = problem !== 'unavailable' && (offline || watch);
  const interval = offline
    ? 2800
    : seconds === 0
      ? 240
      : rapid
        ? 450
        : game?.phase === 'waiting'
          ? 1200
          : 900;
  useEffect(() => {
    if (!poll) return;
    const t = setInterval(() => {
      void send('sync');
    }, interval);
    return () => clearInterval(t);
  }, [poll, interval, send]);
  return { state, game, end, seconds, busy, send, offline, problem };
}
