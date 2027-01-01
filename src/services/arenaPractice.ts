import { supabase } from '../lib/supabase';
import type { Draw } from './koridoPractice';

export type Crossing = {
  sd: boolean;
  from: number[][];
  to: number[][];
  moves: number[];
  hit: boolean[];
  hits: number[];
  lead: number[];
  used: number[];
};
export type KwosState = {
  stage: 'place' | 'move' | 'parity';
  sd: boolean;
  paths: number[][];
  own: number[];
  hits: number[];
  lead: number[];
  used: number[];
  event: Crossing | null;
  next?: string;
  log: ({ sd: boolean; layout: number[][] } & Partial<Crossing>)[] | null;
};
export type Kind = 'titato' | 'kwos' | 'bout' | 'lls' | 'oddEven' | 'rps';
export type Board = ([number, number] | null)[];
export type Match = {
  tiles?: number[] | null;
  strikes?: number[];
  kw?: KwosState;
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
  history: [number | null, number | null, number[]][] | null;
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

type MatchProfile = { name?: string | null; avatar?: string | null };
export type MatchPeople = { self?: MatchProfile; other?: MatchProfile };

export async function matchPeople(matchId: string, signal: AbortSignal): Promise<MatchPeople | null> {
  const { data, error } = await supabase.rpc('frenzies_match_people', { match_id: matchId })
    .abortSignal(signal);
  return error ? null : data as MatchPeople | null;
}

// The leaderboard excludes accounts that have not completed a competitive game.
export async function ownPracticeProfile(): Promise<MatchProfile | null> {
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return null;
  const { data } = await supabase.from('profiles')
    .select('profile_nickname,avatar_url').eq('id', user.id).maybeSingle();
  return data ? { name: data.profile_nickname?.trim(), avatar: data.avatar_url } : null;
}
