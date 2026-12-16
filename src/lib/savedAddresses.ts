import type {AddressFeature} from '../shared/addresses/addressTags';
import { supabase } from './supabase';

export type SavedAddress = {
  id: string;
  recipient_name: string;
  phone_number: string;
  country: string;
  department: string;
  city: string;
  street_address: string;
  apartment: string;
  postal_code: string;
  delivery_notes: string;
  is_default: boolean;
  is_goodies_default?: boolean;
  latitude?: number | null;
  longitude?: number | null;
  pinned_at?: string | null;
  created_at?: string;
};

export async function readSavedAddresses(ownerId: string) {
  const read = () => supabase.from('user_addresses').select('*').eq('user_id', ownerId);
  const result = await read().order('pinned_at', {ascending:false,nullsFirst:false})
    .order('is_default', {ascending:false}).order('created_at', {ascending:false}).order('id', {ascending:true});
  if (result.error?.code==='42703' && result.error.message.includes('pinned_at')) {
    return read().order('is_default', {ascending:false}).order('created_at', {ascending:false});
  }
  return result;
}

export function readWishlistAddressPreference(ownerId: string) {
  return supabase.from('user_profile_visibility').select('wishlist_delivery_address_id').eq('user_id',ownerId).maybeSingle();
}

type ContactFields = Pick<SavedAddress,'street_address'|'city'|'country'|'phone_number'>;
export function isDeliveryContactComplete(row: {[K in keyof ContactFields]: ContactFields[K] | null}) {
  return [row.street_address,row.city,row.country,row.phone_number].every(value=>!!value?.trim());
}

export function savedAddressPresentation(row: SavedAddress, goodiesDefaultId?: string, wishlistAddressId?: string) {
  const features: AddressFeature[]=['general'];
  if (row.is_goodies_default || row.id===goodiesDefaultId) features.push('goodies');
  if (row.id===wishlistAddressId && isDeliveryContactComplete(row)) features.push('wishlist');
  return {
    id: row.id,
    name: row.recipient_name,
    contact: row.phone_number,
    region: [...new Set([row.city, row.department, row.postal_code, row.country].filter(Boolean))].join(', '),
    line: [row.street_address, row.apartment].filter(Boolean).join(', '),
    pinned: !!row.pinned_at,
    features,
  };
}

type AddressFields = Omit<SavedAddress, 'id'|'is_default'|'is_goodies_default'|'pinned_at'|'created_at'>;

export async function writeSavedAddress(ownerId: string, id: string | null, fields: AddressFields) {
  const write = (values: AddressFields) => {
    const payload = {...values, updated_at: new Date().toISOString()};
    return id ? supabase.from('user_addresses').update(payload).eq('user_id',ownerId).eq('id',id).select('id').single()
      : supabase.from('user_addresses').insert({...payload,user_id:ownerId,is_default:false}).select('id').single();
  };
  const result = await write(fields);
  if (result.error && ['42703','PGRST204'].includes(result.error.code) && /latitude|longitude/i.test(result.error.message)) {
    const {latitude: _latitude, longitude: _longitude, ...plain} = fields;
    return write(plain);
  }
  return result;
}
