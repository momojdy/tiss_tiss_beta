import { supabase } from '../lib/supabase';
export async function lifetimePoints() {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase
    .from('frenzies_player_stats')
    .select('lifetime_points')
    .eq('user_id', user.id)
    .maybeSingle();
  return data?.lifetime_points ?? 0;
}
export type Draw = {
  attempt: number;
  count: number;
  mine: number | null;
  other?: number;
  mineValue?: number;
  otherValue?: number;
};
export type Game = {
  strikes?: number[];
  draw?: Draw | null;
  id: string;
  phase: 'playing' | 'finished' | 'waiting';
  bot: boolean;
  stake: number;
  pos: number[];
  stock: number[];
  walls: number[];
  turn: number;
  side: number;
  ply: number;
  options: number[];
  repeatLoss?: number[];
  deadline: string;
  server: string;
  winner: number | null;
  reason: 'goal' | 'repeat' | 'timeout' | 'resign' | 'blocked' | null;
};
export type Snapshot = { version: number; balance: number; issue?: string; game?: Game };
export type Start = 'pair' | 'computer';
export type Command = Start | 'order' | 'pick' | 'move' | 'sync' | 'ack' | 'refill' | 'cancel' | 'resign';

export async function practiceCommand(
  cmd: Command,
  prev: Snapshot | undefined,
  val: number | undefined,
  signal: AbortSignal,
) {
  const { data, error } = await supabase
    .rpc('korido_demo', {
      cmd: cmd === 'computer' || cmd === 'pair' ? 'draw_' + cmd : cmd,
      token: prev?.version ?? null,
      match_id: prev?.game?.id ?? null,
      revision: prev?.game?.draw ? -1 - prev.game.draw.attempt : prev?.game?.ply ?? null,
      val: val ?? null,
    })
    .abortSignal(signal);
  if (error || !data) throw error;
  const next = data as Snapshot;
  return next;
}
