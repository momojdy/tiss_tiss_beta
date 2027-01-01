import { supabase } from '../lib/supabase';
export type Start = 'computer' | 'pair';
export type Command =
  Start | 'sync' | 'refill' | 'ack' | 'resign' | 'cancel' | 'place' | 'shoot' | 'guard';
export type Payload = number | number[] | { angle: number; power: number; elapsed: number };
export type Shot = {
  path: [number, number, number][];
  hit: number | null;
  time: number;
  travel: number;
  bounces: number;
};
export type Game = {
  strikes?: number[];
  id: string;
  side: number;
  rev: number;
  phase: 'waiting' | 'setup' | 'memory' | 'aim' | 'reveal' | 'finished';
  bot: boolean;
  stake: number;
  gold: boolean;
  retried?: boolean;
  ready: boolean[];
  score: number[];
  last_times: number[];
  totals: number[];
  round_no: number;
  winner: number | null;
  reason: 'gold' | 'resign' | 'timeout' | 'limit' | 'speed' | 'score' | 'close' | null;
  deadline: string;
  server: string;
  locked: boolean;
  mine: number[];
  enemy: number[];
  defense: number[];
  charges: boolean[];
  shots: (Shot | null)[] | null;
};
export type Snapshot = { version: number; balance: number; game?: Game; issue?: string };
export async function practiceCommand(
  cmd: Command,
  prev: Snapshot | undefined,
  val: Payload | undefined,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .rpc('ricochet_demo', {
      cmd,
      token: prev?.version ?? null,
      match_id: prev?.game?.id ?? null,
      revision: prev?.game?.rev ?? null,
      val: val ?? null,
    })
    .abortSignal(signal);
  if (error || !data) throw error;
  return data as Snapshot;
}
