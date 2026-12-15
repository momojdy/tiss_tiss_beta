import { supabase } from '../../../lib/supabase';
import { isWorkReaction, type WorkReaction } from '../../../shared/member/work-reactions';
import type { ConnectionPerson } from './connections';

export type DiscussionKind = 'work' | 'moment' | 'flyz_moment';
type Author = { author_id: string; name: string | null; avatar_url: string | null };
type CommentPreview = Author & { id: string; body: string; target: string };
export type ContentComment = Author & { id: string; body: string; created_at: string; can_delete: boolean; likes?: number; liked?: boolean };
type Cursor = Pick<ContentComment, 'id' | 'created_at'>;
type HeaderReaction = { target: string; reaction: WorkReaction; total: number };

export type CreatorHeaderData = { comments: CommentPreview[]; reactions: HeaderReaction[]; likes: number };

const pageSize = 20;

export function discussionProfile(author: Author): ConnectionPerson {
  return {
    id: author.author_id, name: author.name, avatar_url: author.avatar_url,
    bio: null, wantiss_number: null, membership_tier: null,
    friendship: 'none', following: false, follower: false,
  };
}

function hasAuthor(value: object): value is Author {
  return 'author_id' in value && typeof value.author_id === 'string' &&
    'name' in value && (value.name === null || typeof value.name === 'string') &&
    'avatar_url' in value && (value.avatar_url === null || typeof value.avatar_url === 'string');
}

export async function readContentComments(kind: DiscussionKind, target: string, cursor?: Cursor) {
  const { data, error } = await supabase.rpc('wantiss_content_comments_read', {
    p_kind: kind, p_target: target, p_before: cursor?.created_at ?? null, p_before_id: cursor?.id ?? null,
  });
  if (error || !Array.isArray(data)) throw error ?? new Error('Invalid comments response');
  const items = data.slice(0, pageSize).filter((item): item is ContentComment =>
    !!item && typeof item === 'object' && typeof item.id === 'string' && typeof item.body === 'string' &&
    typeof item.created_at === 'string' && typeof item.can_delete === 'boolean' && hasAuthor(item));
  const last = items.at(-1);
  return { items, next: data.length > pageSize && last ? { id: last.id, created_at: last.created_at } : undefined };
}

export async function postContentComment(kind: DiscussionKind, target: string, id: string, body: string) {
  const { data, error } = await supabase.rpc('wantiss_content_comment_post', {
    p_kind: kind, p_target: target, p_id: id, p_body: body,
  });
  if (error || data !== id) throw error ?? new Error('Comment was not confirmed');
}

export async function deleteContentComment(kind: DiscussionKind, target: string, id: string) {
  const { data, error } = await supabase.rpc('wantiss_content_comment_delete', {
    p_kind: kind, p_target: target, p_id: id,
  });
  if (error || data !== true) throw error ?? new Error('Comment was not deleted');
}

export async function readCreatorHeader(works: string[], signal: AbortSignal): Promise<CreatorHeaderData> {
  const { data, error } = await supabase.rpc('wantiss_creator_header', { p_works: works }).abortSignal(signal);
  if (error || !data || !Array.isArray(data.comments) || !Array.isArray(data.reactions) ||
      !Number.isSafeInteger(data.likes) || data.likes < 0) throw error ?? new Error('Invalid Creator Center response');

  const comments = data.comments.filter((item: any): item is CommentPreview =>
    !!item && typeof item === 'object' && typeof item.id === 'string' && typeof item.body === 'string' &&
    works.includes(item.target) && hasAuthor(item)).slice(0, 5);
  const reactions = data.reactions.filter((item: any): item is HeaderReaction =>
    !!item && works.includes(item.target) && isWorkReaction(item.reaction) &&
    Number.isSafeInteger(item.total) && item.total > 0);
  return { comments, reactions, likes: data.likes };
}

export async function likeWorkComment(work: string, comment: string, liked: boolean) {
  const { data, error } = await supabase.rpc('wantiss_like_work_comment', {
    p_work: work, p_comment: comment, p_liked: liked,
  });
  if (error || data !== liked) throw error ?? new Error('Comment like was not confirmed');
}
