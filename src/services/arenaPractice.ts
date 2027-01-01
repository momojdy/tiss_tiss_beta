import { supabase } from '../lib/supabase';
import type { Draw } from './koridoPractice';

export type Kind = 'bout' | 'lls' | 'oddEven' | 'rps';
export type Board = ([number, number] | null)[];
export type Match = {
  id: string;
  rev: number;
  stake: number;
  round: number;
  side: 1 | 2;
  turn: number;
  bot: boolean;
  phase: 'waiting' | 'draw' | 'order' | 'shoot' | 'flight' | 'show' | 'pick' | 'finished' | 'cancelled';
  score: [number, number];
  winner: 1 | 2 | null;
  reason: string | null;
  seconds: number;
  mine: number | null;
  other: number | null;
  draw: Draw | null;
  board: Board;
  history: [number, number, number[]][] | null;
  replay: {
    start: Board;
    frames: Board[];
    scale: number;
    after: number;
    shot: number;
    side: number;
  } | null;
};
export type Snapshot = { balance: number; version: number; game: Match | null; issue?: string };
export type Command =
  'pair' | 'computer' | 'refill' | 'sync' | 'ack' | 'leave' | 'cancel' | 'shoot' | 'order' | 'pick';

export async function practiceAction(
  kind: Kind,
  cmd: Command,
  version: number | undefined,
  id: string | undefined,
  rev: number | undefined,
  val: number | number[] | undefined,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .rpc('frenzies_practice', {
      kind_id: kind,
      cmd,
      token: version ?? null,
      match_id: id ?? null,
      revision: rev ?? null,
      val: val ?? null,
    })
    .abortSignal(signal);
  if (error || !data || signal.aborted) throw error;
  const next = data as Snapshot;
  return next;
}
