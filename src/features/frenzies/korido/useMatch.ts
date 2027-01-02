import { useEffect } from 'react';
import { usePracticeSession } from '../usePracticeSession';
import { practiceCommand, type Snapshot, type Command } from '../../../services/koridoPractice';
export type { Game, Start } from '../../../services/koridoPractice';
export function useMatch() {
  const { state, seconds, busy, send, offline, problem, watch } = usePracticeSession<Snapshot, Command, number>(practiceCommand, 'sync');
  const game = state?.game;
  const drawing = !!game?.draw;
  const poll = problem !== 'unavailable' && (offline || (watch && (seconds === 0 || !game?.bot)));
  useEffect(() => {
    if (!poll) return;
    const t = setInterval(
      () => {
        void send('sync');
      },
      offline ? 3000 : drawing ? 550 : 1300,
    );
    return () => clearInterval(t);
  }, [poll, offline, drawing, send]);
  return { state, game, seconds, busy, send, offline, problem };
}
