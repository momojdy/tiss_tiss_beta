import { useManagedAccountCopy } from "../../../lib/useManagedAccountCopy";
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import {SavedAddressRow} from '../../../shared/addresses/SavedAddressRow';
import { Pill, type Palette } from './profilePrimitives';
import { isWishlistAddressComplete, type WishlistDelivery } from './wishlistDelivery';

export function WishlistAddressSettings({ c, delivery, failed, saving, saveFailed, retry, onAdd, onChange }: {
  c: Palette; delivery?: WishlistDelivery; failed: boolean; saving: boolean; saveFailed: boolean;
  retry: () => void; onAdd: () => void; onChange: (id: string) => void;
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.social.wishlistaddresssettings");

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
              name:address.recipient_name||accountCopy("copy_saved_address", "Saved address"),contact:address.phone_number||'',pinned:!!address.pinned_at,
              features:selected?['general','wishlist']:['general'],
            }} colors={{...c,blush:c.pink}} defaultAddress={address.is_default} selected={selected}
              disabled={saving||!complete} onSelect={()=>onChange(address.id)}/>
              {!complete&&<Text style={{color:c.muted}}>{accountCopy("copy_afaafde1b1f2", "Complete this address in your address book before using it.")}</Text>}
            </View>;
          })}
        </View>
      )}
    {saveFailed ? <Text accessibilityRole="alert" style={{ color: c.ink }}>{accountCopy("copy_save_address_failed", "Could not save this wishlist address.")}</Text> : null}
    {!saving ? <Pill label={accountCopy("copy_5e5716158247", "Add new address")} c={c} onPress={onAdd} /> : null}
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  title: { fontSize: 16, fontWeight: '500' },
});
