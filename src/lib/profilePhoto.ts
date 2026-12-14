import { File } from 'expo-file-system';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { Platform } from 'react-native';
import { supabase } from './supabase';

const BUCKET = 'wallet-avatars';
const MAX_SIZE = 5 * 1024 * 1024;

function ownedPhotoPath(url: string | null, userId: string): string | null {
  if (!url) return null;
  const bucket = supabase.storage.from(BUCKET);
  const prefix = bucket.getPublicUrl(userId + '/').data.publicUrl;
  if (!url.startsWith(prefix)) return null;

  const name = url.slice(prefix.length).split(/[?#]/, 1)[0];
  return /^(?:avatar\.[a-z0-9]+|member-\d+-[a-z0-9]+\.jpg)$/i.test(name)
    ? userId + '/' + name
    : null;
}

async function preparePhoto(uri: string, width: number, height: number) {
  const context = ImageManipulator.manipulate(uri);
  if (Math.max(width, height) > 800) {
    context.resize(width >= height ? { width: 800 } : { height: 800 });
  }
  const image = await context.renderAsync();
  const { uri: photoUri } = await image.saveAsync({ compress: 0.85, format: SaveFormat.JPEG });
  const bytes = Platform.OS === 'web'
    ? await (await fetch(photoUri)).arrayBuffer()
    : await new File(photoUri).arrayBuffer();
  if (!bytes.byteLength || bytes.byteLength > MAX_SIZE) {
    throw new Error('Choose an image that can be saved in under 5 MB.');
  }
  return bytes;
}

type PickedPhoto = { uri: string; width: number; height: number };

export async function changeProfilePhoto(
  userId: string,
  expectedUrl: string | null,
  picked: PickedPhoto | null,
): Promise<{ avatarUrl: string | null; cleanupPending: boolean }> {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || auth.user?.id !== userId) throw new Error('Sign in again to change your photo.');

  const { data: profile, error: profileError } = await supabase.from('profiles')
    .select('avatar_url').eq('id', userId).maybeSingle();
  if (profileError || !profile) throw new Error('Your profile could not be loaded. Try again.');
  const previous = profile.avatar_url;
  if ((previous?.trim() || null) !== expectedUrl) {
    throw new Error('Your profile photo changed. Close this menu and try again.');
  }

  const bucket = supabase.storage.from(BUCKET);
  let uploadedPath: string | null = null;
  let avatarUrl: string | null = null;
  if (picked) {
    const bytes = await preparePhoto(picked.uri, picked.width, picked.height);
    uploadedPath = userId + '/member-' + Date.now() + '-' + Math.random().toString(36).slice(2) + '.jpg';
    const { error } = await bucket.upload(uploadedPath, bytes, { contentType: 'image/jpeg', upsert: false });
    if (error) throw new Error('The photo could not be uploaded. Try again.');
    avatarUrl = bucket.getPublicUrl(uploadedPath).data.publicUrl;
  }

  const update = supabase.from('profiles').update({ avatar_url: avatarUrl }).eq('id', userId);
  const { data, error } = await (previous === null
    ? update.is('avatar_url', null)
    : update.eq('avatar_url', previous)).select('avatar_url').maybeSingle();

  if (error) {
    // A lost response can occur after the write committed. Never delete a possibly active upload.
    const { data: current } = await supabase.from('profiles')
      .select('avatar_url').eq('id', userId).maybeSingle();
    if (!current || current.avatar_url !== avatarUrl) {
      throw new Error('The photo change could not be confirmed. Try again.');
    }
  } else if (!data) {
    if (uploadedPath) await bucket.remove([uploadedPath]);
    throw new Error('Your profile photo changed. Close this menu and try again.');
  }

  const oldPath = ownedPhotoPath(previous, userId);
  if (!oldPath) return { avatarUrl, cleanupPending: false };
  try {
    const { error: cleanupError } = await bucket.remove([oldPath]);
    return { avatarUrl, cleanupPending: !!cleanupError };
  } catch {
    return { avatarUrl, cleanupPending: true };
  }
}
