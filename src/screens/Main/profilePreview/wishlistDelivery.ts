import {isDeliveryContactComplete,readSavedAddresses,readWishlistAddressPreference,type SavedAddress} from '../../../lib/savedAddresses';
import { supabase } from '../../../lib/supabase';

export type WishlistAddress = {
  id: string; recipient_name: string | null; street_address: string | null; city: string | null;
  apartment?: string | null; department?: string | null; postal_code?: string | null;
  country: string | null; phone_number: string | null; is_default: boolean;
  pinned_at?: string | null;
};
export type WishlistDelivery = { addresses: WishlistAddress[]; selectedId?: string };

export function isWishlistAddressComplete(address: WishlistAddress) {
  return isDeliveryContactComplete(address);
}

async function verifyAddressOwner(owner: string) {
  const { data, error } = await supabase.auth.getUser();
  if (error || data.user?.id !== owner) throw new Error('Sign in to manage your wishlist address.');
}

export async function readWishlistDelivery(owner: string): Promise<WishlistDelivery> {
  await verifyAddressOwner(owner);
  const [saved, preference] = await Promise.all([
    readSavedAddresses(owner),
    readWishlistAddressPreference(owner),
  ]);
  await verifyAddressOwner(owner);
  if (saved.error || preference.error || !Array.isArray(saved.data)
    || !saved.data.every(row => row?.user_id === owner && typeof row.id === 'string' && row.id)) {
    throw new Error('Could not load your delivery addresses.');
  }
  const addresses = saved.data as SavedAddress[];
  const usable = addresses.filter(isWishlistAddressComplete);
  const selectedId = usable.find(address => address.id === preference.data?.wishlist_delivery_address_id)?.id
    ?? usable.find(address => address.is_default)?.id;
  return { addresses, selectedId };
}

export async function selectWishlistDelivery(owner: string, addressId: string) {
  await verifyAddressOwner(owner);
  try {
    await supabase.from('user_profile_visibility').upsert(
      { user_id: owner, wishlist_delivery_address_id: addressId }, { onConflict: 'user_id', defaultToNull: false },
    );
  } catch {
    // The write may have reached the server before its response was lost.
  }
  await verifyAddressOwner(owner);
  const preference = await readWishlistAddressPreference(owner);
  await verifyAddressOwner(owner);
  if (preference.error || preference.data?.wishlist_delivery_address_id !== addressId) {
    throw new Error('Could not save this wishlist address.');
  }
}
