import { supabase } from '../../../lib/supabase';

export type GiftDirection = 'received' | 'granted';
export type GiftActivityItem = { row_key: string; product_title: string | null; delivered_at: string | null; shared: boolean };
export type ProfileWish = { row_key: string; title: string; image_url: string | null; shared: boolean };

export const PROFILE_WISH_PAGE_SIZE = 30;

export async function readProfileGifts(person: string, direction: GiftDirection, offset: number) {
  const { data, error } = await supabase.rpc('wantiss_profile_gift_activity', {
    p_person: person, p_direction: direction, p_offset: offset,
  });
  if (error) throw error;
  return (data ?? []) as GiftActivityItem[];
}

export async function setProfileGiftShared(id: string, shared: boolean) {
  const { data, error } = await supabase.rpc('wantiss_set_wish_gift_sharing', { p_gift: id, p_shared: shared });
  if (error || data !== true) throw new Error('Could not change who sees this gift.');
}

export async function readProfileWishlist(person: string, offset: number) {
  const { data, error } = await supabase.rpc('wantiss_profile_wishlist', { p_person: person, p_offset: offset });
  if (error) throw error;
  return (data ?? []) as ProfileWish[];
}

export async function setProfileWishShared(id: string, shared: boolean) {
  const { data, error } = await supabase.rpc('wantiss_set_wishlist_wish_sharing', { p_favorite: id, p_shared: shared });
  if (error || data !== true) throw new Error('Could not change who sees this wish.');
}
