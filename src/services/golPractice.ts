import { supabase } from '../lib/supabase';
export type Round = { shot: number | null; defense: number | null; point: number; striker: number };
export type Game = {
  strikes?: number[];
  id: string;
  side: number;
  turn: number;
  phase: 'playing' | 'finished' | 'waiting' | 'cancelled';
  bot: boolean;
  winner: number | null;
  reason: string | null;
  stake: number;
  scores: number[];
  mine: number | null;
  history: Round[];
  ply: number;
  server: string;
  deadline: string;
  retry: boolean;
  people?: Record<number, { name?: string; avatar?: string }>;
};
export type Snapshot = { version: number; balance: number; game?: Game; issue?: string };
export type Start = 'computer' | 'pair';
export type Command = Start | 'sync' | 'pick' | 'refill' | 'ack' | 'resign' | 'cancel';
export async function practiceCommand(
  cmd: Command,
  prev: Snapshot | undefined,
  val: number | undefined,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .rpc('gol_practice', {
      cmd,
      token: prev?.version ?? null,
      match_id: prev?.game?.id ?? null,
      revision: prev?.game?.ply ?? null,
      val: val ?? null,
    })
    .abortSignal(signal);
  if (error || !data) throw error;
  return data as Snapshot;
}
