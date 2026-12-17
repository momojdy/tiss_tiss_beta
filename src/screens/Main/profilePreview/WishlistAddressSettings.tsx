import { useManagedAccountCopy } from "../../../lib/useManagedAccountCopy";
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import {SavedAddressRow} from '../../../shared/addresses/SavedAddressRow';
import { Pill, type Palette } from './profilePrimitives';
import { isWishlistAddressComplete, selectWishlistDelivery, type WishlistDelivery } from './wishlistDelivery';

export function WishlistAddressSettings({ owner, c, delivery, failed, retry, onAdd, onChange }: {
  owner: string; c: Palette; delivery?: WishlistDelivery; failed: boolean; retry: () => void;
  onAdd: () => void; onChange: (id: string) => void;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.social.wishlistaddresssettings");

  const [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const mounted = useRef(true);
  const [error, setError] = useState('');
  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  async function save(id: string) {
    if (pending.current) return;
    pending.current = true;
    setSaving(true);
    setError('');
    try {
      await selectWishlistDelivery(owner, id);
      if (mounted.current) onChange(id);
    } catch {
      if (mounted.current) setError('Could not save this wishlist address.');
    } finally {
      pending.current = false;
      if (mounted.current) setSaving(false);
    }
  }

  return <View style={styles.section} testID="wishlist-address-settings">
    <Text style={[styles.title, { color: c.ink }]}>{accountCopy("copy_eb4c6f564086", "Delivery address")}</Text>
    <Text style={{ color: c.muted }}>{accountCopy("copy_074d279f21c3", "Used for new wishes. The person sending a gift cannot see your address.")}</Text>
    {failed ? <>
      <Text accessibilityRole="alert" style={{ color: c.ink }}>{accountCopy("copy_34e626c27319", "Could not load your saved addresses.")}</Text>
      <Pill label={accountCopy("copy_012ed72d5c4e", "Retry saved addresses")} c={c} onPress={retry} />
    </> : !delivery ? <ActivityIndicator color={c.accent} /> :
      delivery.addresses.length === 0 ? <Text style={{ color: c.muted }}>{accountCopy("copy_ee5c2ff2d9c4", "You have no saved delivery addresses yet.")}</Text> : (
        <View accessibilityRole="radiogroup" style={styles.section}>
          {delivery.addresses.map(address => {
            const complete = isWishlistAddressComplete(address);
            const selected = delivery.selectedId === address.id;
            return <View key={address.id}><SavedAddressRow address={{
              region:[...new Set([address.city,address.department,address.postal_code,address.country].filter(Boolean))].join(', '),
              line:[address.street_address,address.apartment].filter(Boolean).join(', '),
              name:address.recipient_name||'Saved address',contact:address.phone_number||'',pinned:!!address.pinned_at,
              features:selected?['general','wishlist']:['general'],
            }} colors={{...c,blush:c.pink}} defaultAddress={address.is_default} selected={selected}
              disabled={saving||!complete} onSelect={()=>void save(address.id)}/>
              {!complete&&<Text style={{color:c.muted}}>{accountCopy("copy_afaafde1b1f2", "Complete this address in your address book before using it.")}</Text>}
            </View>;
          })}
        </View>
      )}
    {error ? <Text accessibilityRole="alert" style={{ color: c.ink }}>{error}</Text> : null}
    <Pill label={accountCopy("copy_5e5716158247", "Add new address")} c={c} onPress={onAdd} />
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  title: { fontSize: 16, fontWeight: '500' },
});
