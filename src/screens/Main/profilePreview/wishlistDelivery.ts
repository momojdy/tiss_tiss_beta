import { supabase } from '../../../lib/supabase';

export type WishlistAddress = {
  id: string; recipient_name: string | null; street_address: string | null; city: string | null;
  country: string | null; phone_number: string | null; is_default: boolean;
};
export type WishlistDelivery = { addresses: WishlistAddress[]; selectedId?: string };

export function isWishlistAddressComplete(address: WishlistAddress) {
  return [address.street_address, address.city, address.country, address.phone_number].every(value => !!value?.trim());
}

async function verifyAddressOwner(owner: string) {
  const { data, error } = await supabase.auth.getUser();
  if (error || data.user?.id !== owner) throw new Error('Sign in to manage your wishlist address.');
}

export async function readWishlistDelivery(owner: string): Promise<WishlistDelivery> {
  await verifyAddressOwner(owner);
  const [saved, preference] = await Promise.all([
    supabase.from('user_addresses').select('id,recipient_name,street_address,city,country,phone_number,is_default')
      .eq('user_id', owner).order('is_default', { ascending: false }).order('created_at', { ascending: false }),
    supabase.from('user_profile_visibility').select('wishlist_delivery_address_id').eq('user_id', owner).maybeSingle(),
  ]);
  if (saved.error || preference.error) throw new Error('Could not load your delivery addresses.');
  const addresses = (saved.data ?? []) as WishlistAddress[];
  const usable = addresses.filter(isWishlistAddressComplete);
  const selectedId = usable.find(address => address.id === preference.data?.wishlist_delivery_address_id)?.id
    ?? usable.find(address => address.is_default)?.id;
  return { addresses, selectedId };
}

export async function selectWishlistDelivery(owner: string, addressId: string) {
  await verifyAddressOwner(owner);
  const { error } = await supabase.from('user_profile_visibility').upsert(
    { user_id: owner, wishlist_delivery_address_id: addressId }, { onConflict: 'user_id', defaultToNull: false },
  );
  if (error) throw new Error('Could not save this wishlist address.');
}
