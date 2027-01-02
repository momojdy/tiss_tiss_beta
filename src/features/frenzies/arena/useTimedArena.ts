import { useCallback, useEffect, useMemo } from 'react';
import { practiceAction, type Command, type Snapshot, type Kind } from '../../../services/arenaPractice';
import { usePracticeSession } from '../usePracticeSession';

export function useTimedArena(kind: Kind) {
  const request = useCallback((cmd: Command, previous: Snapshot | undefined,
    value: number | number[] | undefined, signal: AbortSignal) =>
    practiceAction(kind, cmd, previous?.version, previous?.game?.id, previous?.game?.rev, value, signal), [kind]);
  const { state, seconds, send, busy, offline, problem, watch } = usePracticeSession<Snapshot, Command, number | number[]>(request, 'sync', 8000);
  useEffect(() => {
    if (problem === 'unavailable' || (!watch && !offline)) return;
    const poll = setInterval(() => void send('sync'), offline ? 2500 : 600);
    return () => clearInterval(poll);
  }, [watch, offline, problem, send]);
  const timed = useMemo(() => state?.game && watch
    ? { ...state, game: { ...state.game, seconds } }
    : state, [state, seconds, watch]);
  return { state: timed, send, busy, offline, problem };
}
