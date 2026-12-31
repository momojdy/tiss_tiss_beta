import { supabase } from '../lib/supabase';
export type Action = 'pair' | 'computer' | 'sync' | 'lock' | 'next' | 'leave' | 'ack';
export type Game = {
  id: string;
  side: 1 | 2;
  round: number;
  bot: boolean;
  seconds: number;
  phase: 'waiting' | 'pick' | 'show' | 'finished' | 'cancelled';
  winner: 1 | 2 | null;
  reason: 'leave' | 'timeout' | null;
  score: [number, number];
  mine: number | null;
  other: number | null;
  ready: boolean;
};
export type Snapshot = { version: number; game?: Game };

export async function practiceAction(
  cmd: Action,
  token: number | undefined,
  matchId: string | undefined,
  round: number | undefined,
  card: number | undefined,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .rpc('odd_even_practice', {
      cmd,
      token: token ?? null,
      match_id: matchId ?? null,
      round_no: round ?? null,
      card: card ?? null,
    })
    .abortSignal(signal);
  if (error || !data || signal.aborted) throw error;
  return data as Snapshot;
}
