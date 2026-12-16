import {useCallback, useEffect, useRef, useState} from 'react';
import {supabase} from '../../../../lib/supabase';
import {readSavedAddresses, readWishlistAddressPreference, savedAddressPresentation, type SavedAddress} from '../../../../lib/savedAddresses';
import type {DemoDelivery} from './previewProductDisclosureModel';

type Snapshot = Pick<DemoDelivery,'addresses'|'defaultId'> & {ownerId: string; loading: boolean; failed: boolean};

export function useAccountDelivery(ownerId: string | null | undefined) {
  const [book, setBook] = useState<Snapshot | null>(null);
  const [selection, setSelection] = useState<{ownerId:string; id:string|null} | null>(null);
  const generation = useRef(0);
  const refresh = useCallback(async () => {
    if (!ownerId) return;
    const request = ++generation.current;
    setBook(previous => ({ownerId, addresses: previous?.ownerId === ownerId ? previous.addresses : [],
      defaultId: previous?.ownerId === ownerId ? previous.defaultId : null, loading: true, failed: false}));
    try {
      const {data: {user}, error: authError} = await supabase.auth.getUser();
      if (request !== generation.current) return;
      if (authError || user?.id !== ownerId) throw new Error('Saved addresses unavailable');
      const [{data,error},wishlist]=await Promise.all([readSavedAddresses(ownerId),readWishlistAddressPreference(ownerId)]);
      if (request !== generation.current) return;
      if (error) throw error;
      const rows = (data ?? []) as SavedAddress[];
      const goodiesDefault = String(user.user_metadata?.goodies_default_address_id ?? '');
      const wishlistId=wishlist.error?undefined:wishlist.data?.wishlist_delivery_address_id;
      setBook({ownerId, addresses: rows.map(row => savedAddressPresentation(row, goodiesDefault,wishlistId)),
        defaultId: rows.find(row => row.is_default)?.id ?? null, loading: false, failed: false});
    } catch {
      if (request === generation.current) {
        setBook(previous => previous?.ownerId === ownerId ? {...previous, loading: false, failed: true} : null);
      }
    }
  }, [ownerId]);

  useEffect(() => {
    if (!ownerId) {setBook(null); setSelection(null); return;}
    void refresh();
    const {data:{subscription}} = supabase.auth.onAuthStateChange((event, session) => {
      if (event !== 'INITIAL_SESSION' && session?.user.id !== ownerId) {
        ++generation.current;
        setBook(null);
        setSelection(null);
      }
    });
    return () => {++generation.current; subscription.unsubscribe();};
  }, [ownerId, refresh]);

  const select = useCallback((id:string|null) => {
    if (ownerId) setSelection({ownerId, id});
  }, [ownerId]);

  if (ownerId === undefined) return {delivery:null, select};
  const current = book && book.ownerId === ownerId ? book : null;
  const addresses = current?.addresses ?? [];
  const selected = selection?.ownerId === ownerId ? selection?.id : null;
  const delivery: DemoDelivery = {addresses, defaultId: current?.defaultId ?? null,
    selectedId: addresses.some(row => row.id === selected) ? selected ?? null : current?.defaultId ?? addresses[0]?.id ?? null,
    method:'delivery', pickupPointId:null,
    account:{ownerId:ownerId ?? '', loading:current?.loading ?? !!ownerId, failed:current?.failed ?? !ownerId, refresh}};
  return {delivery, select};
}
