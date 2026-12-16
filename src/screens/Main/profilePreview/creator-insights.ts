import { supabase } from '../../../lib/supabase';
import type { DateRange } from './creator-date-range';

export const creatorNoticeKinds = ['creator_work_liked', 'creator_work_collected', 'creator_work_comment', 'creator_work_comment_liked'] as const;
export type CreatorNoticeKind = typeof creatorNoticeKinds[number];
type Translate = (text: string) => string;

export function isCreatorNotice(kind: unknown): kind is CreatorNoticeKind {
  return creatorNoticeKinds.some(value => value === kind);
}

export function creatorNoticeLabel(kind: CreatorNoticeKind, t: Translate, count: unknown, locale: string) {
  switch (kind) {
    case 'creator_work_liked': return t('Someone liked your work.');
    case 'creator_work_comment': return t('Someone commented on your work.');
    case 'creator_work_comment_liked': return t('Someone liked your comment.');
    case 'creator_work_collected': {
      const number = typeof count === 'number' ? count : Number(count);
      return Number.isSafeInteger(number) && number > 0
        ? t('Times your work was collected: {count}').replace('{count}', number.toLocaleString(locale))
        : t('Someone collected your work.');
    }
  }
}

export function workNoticeId(value: unknown) {
  return typeof value === 'string' && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value) ? value : undefined;
}

const readListeners = new Set<() => void>();
export function notifyWorkNoticeRead() { readListeners.forEach(listener => listener()); }
export function watchWorkNoticeRead(listener: () => void) {
  readListeners.add(listener);
  return () => { readListeners.delete(listener); };
}

export async function readDefaultWorkPrivacy(signal: AbortSignal) {
  const { data, error } = await supabase.rpc('wantiss_default_work_privacy').abortSignal(signal);
  if (error || typeof data !== 'boolean') throw error ?? new Error('Creator privacy unavailable');
  return data;
}

export type WorkMetrics = { likes: number; collections: number; reactions: number; comments: number };
export type WorkInsight = WorkMetrics & { id: string; caption: string; media_path: string | null; created_at?: string };
export type WorkAudience = {
  tracking_day: string;
  views: number | null;
  unique_viewers: number | null;
  engagement_rate: number | null;
  days: { day: string; views: number; unique_viewers: number }[];
};
export type CreatorInsights = {
  days: ({ day: string; through?: string; total: number } & Partial<WorkMetrics>)[];
  works: WorkInsight[];
  preview: { id: string; caption: string; media_path: string | null; signature?: string | null } | null;
  owner_view: boolean;
  audience?: WorkAudience;
};

export async function readCreatorInsights(id: string | undefined, signal: AbortSignal): Promise<CreatorInsights> {
  const { data, error } = await supabase.rpc('wantiss_creator_insights', { p_work: id ?? null }).abortSignal(signal);
  if (error || !Array.isArray(data?.days) || !Array.isArray(data?.works)) throw error ?? new Error('Analytics unavailable');
  return data;
}

export async function readCreatorInsightsRange(id: string | undefined, range: DateRange, signal: AbortSignal) {
  const { data, error } = await supabase.rpc('wantiss_creator_insights_range', {
    p_work: id ?? null, p_start: range.start, p_end: range.end,
  }).abortSignal(signal);
  if (error?.code === 'PGRST202') {
    return { data: await readCreatorInsights(id, signal), periodSupported: false };
  }
  if (error || !Array.isArray(data?.days) || !Array.isArray(data?.works)) {
    throw error ?? new Error('Analytics unavailable');
  }
  return { data: data as CreatorInsights, periodSupported: true };
}
