import { useEffect } from 'react';
import { usePracticeSession } from '../usePracticeSession';
import { practiceCommand, type Snapshot, type Command } from '../../../services/golPractice';
export type { Round, Start, Game } from '../../../services/golPractice';
export function useMatch() {
  const { state, seconds, busy, send, offline, problem, watch } = usePracticeSession<Snapshot, Command, number>(practiceCommand, 'sync');
  const game = state?.game;
  const playing = game?.phase === 'playing';
  const poll = problem !== 'unavailable' && (offline || (watch && (seconds === 0 || !game?.bot)));
  useEffect(() => {
    if (!poll) return;
    const t = setInterval(
      () => {
        void send('sync');
      },
      offline ? 3000 : playing && game?.mine != null ? 500 : 1200,
    );
    return () => clearInterval(t);
  }, [poll, offline, playing, game?.mine, send]);
  return { state, game, seconds, busy, send, offline, problem };
}
