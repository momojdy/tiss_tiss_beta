import type { SignatureChoice } from '../shared/member/work-artwork';
import { defaultWorkReaction, isWorkReaction } from '../shared/member/work-reactions';
import { supabase } from './supabase';
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ProfileActivityBackend, ProfileWork, ServerProfileActivity, WorkSelection, WorkActivityKind } from './profileActivityStore';

const MISSING_RPC = 'PGRST202';
const mediaBucket = 'wantiss-works';
const cleanupTasks = new Map<string, Promise<boolean>>();
export const workPhotoLimit = 6 * 1024 * 1024;
export type WorkMedia = { uri: string; contentType: 'image/jpeg' | 'image/png' | 'image/webp'; extension: 'jpg' | 'png' | 'webp' };

function queueWorkPhotoCleanup(owner: string, additional: readonly string[] = []) {
  const key = '@wantiss/work-photo-cleanup/v1/' + owner;
  const clean = async () => {
    let stored: unknown;
    try { stored = JSON.parse((await AsyncStorage.getItem(key)) ?? '[]'); } catch { stored = []; }
    const paths = [...new Set([...additional, ...(Array.isArray(stored) ? stored : [])])]
      .filter((path): path is string => typeof path === 'string' && path.startsWith(owner + '/'));
    if (!paths.length) return true;
    try {
      await AsyncStorage.setItem(key, JSON.stringify(paths));
      const { error } = await supabase.storage.from(mediaBucket).remove(paths);
      if (error) return false;
      await AsyncStorage.removeItem(key);
      return true;
    } catch {
      return false;
    }
  };
  const result = (cleanupTasks.get(owner) ?? Promise.resolve(true)).then(clean);
  cleanupTasks.set(owner, result);
  void result.finally(() => { if (cleanupTasks.get(owner) === result) cleanupTasks.delete(owner); });
  return result;
}

function activityKind(kind: unknown): kind is WorkActivityKind {
  return kind === 'liked' || kind === 'collected' || kind === 'reacted';
}

export async function readPublishedWorkImages(paths: string[]) {
  if (!paths.length) return new Map<string, string>();
  const { data } = await supabase.storage.from(mediaBucket).createSignedUrls([...new Set(paths)], 300);
  return new Map((data ?? []).flatMap(link => link.path && link.signedUrl && !link.error
    ? [[link.path, link.signedUrl] as const] : []));
}

async function signImages(works: ProfileWork[]) {
  const paths = works.flatMap(row => row.media_path ? [row.media_path] : []);
  if (!paths.length) return works;
  const urls = await readPublishedWorkImages(paths);
  return works.map(row => ({ ...row, image_url: row.media_path ? urls.get(row.media_path) : undefined }));
}

export const profileActivityBackend: ProfileActivityBackend = {
  async read(owner, previous): Promise<ServerProfileActivity | null> {
    const { data, error } = await supabase.rpc('wantiss_get_profile_activity', {
      p_owner: owner, p_old_likes: previous.liked, p_old_collections: previous.collected,
    });
    if (error?.code === MISSING_RPC) return null;
    if (error) throw error;
    if (!Array.isArray(data?.works) || !Array.isArray(data?.selections)) throw new Error('Invalid profile activity response');
    void queueWorkPhotoCleanup(owner);
    const liked: string[] = [], collected: string[] = [], workSelections: WorkSelection[] = [];
    for (const item of data.selections) {
      if (typeof item?.id !== 'string' || !activityKind(item.kind)) continue;
      if (item.source === 'following' && item.kind === 'liked') liked.push(item.id);
      if (item.source === 'arts_lits' && item.kind === 'collected') collected.push(item.id);
      if (item.source === 'work') {
        const selection: WorkSelection = { id: item.id, kind: item.kind };
        if (item.kind === 'reacted' && isWorkReaction(item.reaction)) selection.reaction = item.reaction;
        workSelections.push(selection);
      }
    }
    return { liked, collected, workSelections, works: await signImages(data.works) };
  },
  async set(owner, source, id, kind, selected) {
    const { data, error } = await supabase.rpc('wantiss_set_profile_selection', {
      p_owner: owner, p_source: source, p_key: id, p_kind: kind, p_selected: selected,
    });
    if (error) throw error;
    if (data !== selected) throw new Error('Profile activity was not confirmed');
  },
  async setWorkReaction(owner, id, reaction) {
    const { data, error } = await supabase.rpc('wantiss_set_work_reaction', {
      p_owner: owner, p_work: id, p_reaction: reaction,
    });
    if (error?.code === MISSING_RPC && (reaction === null || reaction === defaultWorkReaction)) {
      return profileActivityBackend.set(owner, 'work', id, 'reacted', reaction !== null);
    }
    if (error) throw error;
    if (data !== reaction) throw new Error('Work reaction was not confirmed');
  },
};

export async function readPublishedWorks(person: string, imageLimit?: number): Promise<ProfileWork[] | null> {
  const { data, error } = await supabase.rpc('wantiss_read_profile_works', { p_person: person });
  if (error?.code === MISSING_RPC) return null;
  if (error) throw error;
  const works: ProfileWork[] = data ?? [];
  if (imageLimit === undefined || works.length <= imageLimit) return signImages(works);
  return [...await signImages(works.slice(0, imageLimit)), ...works.slice(imageLimit)];
}

export async function readPublishedWorkImage(path: string): Promise<string | undefined> {
  const { data, error } = await supabase.storage.from(mediaBucket).createSignedUrl(path, 300);
  if (error) throw error;
  return data?.signedUrl;
}


async function uploadWorkArtwork(path: string, bytes: ArrayBuffer, contentType: WorkMedia['contentType']) {
  if (!bytes.byteLength || bytes.byteLength > workPhotoLimit) throw new Error('Choose a photo smaller than 6 MB.');
  const { error } = await supabase.storage.from(mediaBucket).upload(path, bytes, { contentType, upsert: false });
  // A dropped upload response may leave the file from this same request on the server.
  const duplicate = error && (error.status === 409 || error.statusCode === '409' ||
    ('code' in error && (error.code === 'ResourceAlreadyExists' || error.code === 'Duplicate')));
  if (error && !duplicate) throw error;
}

export async function saveProfileWorkArtwork(input: {
  owner: string; id: string; requestId: string; original?: ProfileWork;
  caption: string; privateWork: boolean; rememberPrivacy?: boolean; signed: boolean; ink: string | null; choice: SignatureChoice; bytes?: ArrayBuffer;
}) {
  const { owner, id, requestId, original, caption, privateWork, rememberPrivacy, signed, ink, choice, bytes } = input;
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || auth.user?.id !== owner) throw new Error('Sign in again to save this Work.');
  const path = bytes ? owner + '/' + requestId + '.jpg' : original?.media_path ?? null;
  if (bytes && path) await uploadWorkArtwork(path, bytes, 'image/jpeg');

  const { data, error } = await supabase.rpc(rememberPrivacy ? 'wantiss_save_work_with_privacy' : 'wantiss_save_work_artwork', {
    p_owner: owner, p_id: id, p_request: requestId, p_expected: original?.edit_version ?? null,
    p_edit: !!original, p_caption: caption, p_media_path: path, p_private: privateWork,
    p_sign: signed, p_signature_choice: choice, p_signature_color: ink,
  });
  if (error || !data?.id) throw error ?? new Error('Could not save this Work. Try again.');
  if (original?.media_path && original.media_path !== path) void queueWorkPhotoCleanup(owner, [original.media_path]);
}

export function discardUnpublishedWorkArtwork(owner: string, requestId: string) {
  return queueWorkPhotoCleanup(owner, [owner + '/' + requestId + '.jpg']);
}

export async function publishProfileWork(owner: string, id: string, caption: string, privateWork: boolean,
  sign: boolean, media?: WorkMedia, bytes?: ArrayBuffer) {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || auth.user?.id !== owner) throw new Error('Sign in again to save this Work.');
  const path = media ? owner + '/' + id + '.' + media.extension : null;
  if (media && path && bytes) await uploadWorkArtwork(path, bytes, media.contentType);
  else if (media) throw new Error('Choose a photo smaller than 6 MB.');
  const { data, error } = await supabase.rpc('wantiss_publish_profile_work', {
    p_owner: owner, p_id: id, p_caption: caption, p_media_path: path, p_private: privateWork, p_sign: sign,
  });
  if (error) throw error;
  if (data?.id !== id) throw new Error('The Work was not confirmed');
}

export function discardUnpublishedWorkPhoto(owner: string, id: string, media: WorkMedia) {
  return queueWorkPhotoCleanup(owner, [owner + '/' + id + '.' + media.extension]);
}

export async function deleteProfileWorks(owner: string, ids: readonly string[]) {
  const { data, error } = await supabase.rpc('wantiss_delete_profile_works', { p_owner: owner, p_ids: ids });
  if (error) throw error;
  const paths = (data ?? []).map((row: { media_path: string | null }) => row.media_path)
    .filter((path: unknown): path is string => typeof path === 'string' && path.startsWith(owner + '/'));
  return queueWorkPhotoCleanup(owner, paths);
}

export type WorkDraft = {
  id: string;
  edit_version: string;
  caption: string;
  media_path: string | null;
  private_work: boolean;
  signed: boolean;
  signature_choice: SignatureChoice;
  signature_color: string | null;
  remember_privacy: boolean;
  updated_at: string;
  image_url?: string;
};

export async function readWorkDraftSupport(signal: AbortSignal) {
  const { data, error } = await supabase.rpc('wantiss_work_drafts_list').abortSignal(signal);
  if (error?.code === MISSING_RPC) return false;
  if (error || !Array.isArray(data)) throw error ?? new Error('Could not load Work drafts.');
  return true;
}

export async function listProfileWorkDrafts(signal: AbortSignal, owner: string): Promise<WorkDraft[]> {
  const { data: auth, error: authError } = await supabase.auth.getSession();
  const session = auth.session;
  if (signal.aborted || authError || session?.user.id !== owner) throw new Error('Work draft session unavailable.');
  const { data, error } = await supabase.rpc('wantiss_work_drafts_list')
    .setHeader('Authorization', 'Bearer ' + session.access_token)
    .abortSignal(signal);
  if (error || !Array.isArray(data)) throw error ?? new Error('Could not load Work drafts.');
  const drafts: WorkDraft[] = data;
  const paths = drafts.flatMap(draft => draft.media_path?.startsWith(owner + '/') ? [draft.media_path] : []);
  if (!paths.length) return drafts;
  const { data: signed } = await supabase.storage.from(mediaBucket).createSignedUrls(paths, 300);
  const images = new Map((signed ?? []).filter(item => item.path && !item.error).map(item => [item.path, item.signedUrl]));
  return drafts.map(draft => ({ ...draft, image_url: draft.media_path ? (images.get(draft.media_path) ?? undefined) : undefined }));
}

export async function saveUnpublishedProfileWork(input: {
  owner: string; id: string; requestId: string; draft?: WorkDraft;
  caption: string; privateWork: boolean; rememberPrivacy: boolean; signed: boolean;
  ink: string | null; choice: SignatureChoice; bytes?: ArrayBuffer; publish: boolean;
}) {
  const { owner, id, requestId, draft, caption, privateWork, rememberPrivacy, signed, ink, choice, bytes, publish } = input;
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || auth.user?.id !== owner) throw new Error('Sign in again to save this Work.');
  const path = bytes ? owner + '/' + requestId + '.jpg' : draft?.media_path ?? null;
  if (bytes && path) await uploadWorkArtwork(path, bytes, 'image/jpeg');
  const { data, error } = await supabase.rpc('wantiss_save_unpublished_work', {
    p_id: id, p_request: requestId, p_expected: draft?.edit_version ?? null, p_caption: caption,
    p_media_path: path, p_private: privateWork, p_sign: signed, p_signature_choice: choice,
    p_signature_color: ink, p_remember: rememberPrivacy, p_publish: publish,
  });
  if (error?.code === MISSING_RPC && publish && !draft) {
    await saveProfileWorkArtwork(input);
    return;
  }
  if (error || data?.id !== id) {
    if (bytes && path && error?.code && ['54000','40001','22023','42501',MISSING_RPC].includes(error.code)) {
      void queueWorkPhotoCleanup(owner, [path]);
    }
    throw error ?? new Error('Could not save this Work. Try again.');
  }
  if (draft?.media_path && draft.media_path !== path) void queueWorkPhotoCleanup(owner, [draft.media_path]);
}

export async function deleteProfileWorkDraft(owner: string, draft: WorkDraft) {
  const { data, error } = await supabase.rpc('wantiss_remove_work_draft', {
    p_id: draft.id, p_expected: draft.edit_version,
  });
  if (error) throw error;
  if (typeof data === 'string') void queueWorkPhotoCleanup(owner, [data]);
}

export async function setPublishedWorkPrivacy(id: string, privateWork: boolean) {
  const { data, error } = await supabase.rpc('wantiss_set_published_work_privacy', { p_id: id, p_private: privateWork });
  if (error || data !== privateWork) throw error ?? new Error('Could not change Work privacy.');
}
