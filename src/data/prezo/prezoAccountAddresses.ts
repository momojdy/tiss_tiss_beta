import {readSavedAddresses, readWishlistAddressPreference, savedAddressPresentation, type SavedAddress} from '../../lib/savedAddresses';
import {supabase} from '../../lib/supabase';
import type {PrezoAddress} from '../../types/prezo';

export async function readPrezoAccountAddresses(owner: string): Promise<PrezoAddress[]> {
  const {data:{user},error:authError}=await supabase.auth.getUser();
  if(authError||user?.id!==owner)throw new Error('Sign in to view your saved addresses.');
  const [{data,error},wishlist]=await Promise.all([readSavedAddresses(owner),readWishlistAddressPreference(owner)]);
  if(error)throw new Error('Could not load your saved addresses.');
  return ((data??[]) as SavedAddress[]).map(row=>{
    const {id,name,line,region,contact,features,pinned}=savedAddressPresentation(row,user.user_metadata?.goodies_default_address_id,wishlist.error?undefined:wishlist.data?.wishlist_delivery_address_id);
    return {id,label:name,line,region,contact,features,pinned,source:'wantiss',isDefault:row.is_default};
  });
}
