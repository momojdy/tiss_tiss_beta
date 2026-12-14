import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Pill, type Palette } from './profilePrimitives';
import { isWishlistAddressComplete, selectWishlistDelivery, type WishlistDelivery } from './wishlistDelivery';

export function WishlistAddressSettings({ owner, c, delivery, failed, retry, onAdd, onChange }: {
  owner: string; c: Palette; delivery?: WishlistDelivery; failed: boolean; retry: () => void;
  onAdd: () => void; onChange: (id: string) => void;
}) {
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
    <Text style={[styles.title, { color: c.ink }]}>Delivery address</Text>
    <Text style={{ color: c.muted }}>Used for new wishes. The person sending a gift cannot see your address.</Text>
    {failed ? <>
      <Text accessibilityRole="alert" style={{ color: c.ink }}>Could not load your saved addresses.</Text>
      <Pill label="Retry saved addresses" c={c} onPress={retry} />
    </> : !delivery ? <ActivityIndicator color={c.accent} /> :
      delivery.addresses.length === 0 ? <Text style={{ color: c.muted }}>You have no saved delivery addresses yet.</Text> : (
        <View accessibilityRole="radiogroup" style={styles.section}>
          {delivery.addresses.map(address => {
            const complete = isWishlistAddressComplete(address);
            const selected = delivery.selectedId === address.id;
            return <Pressable key={address.id} accessibilityRole="radio" aria-checked={selected}
              disabled={saving || !complete} onPress={() => void save(address.id)}
              style={[styles.row, { backgroundColor: c.surface, borderColor: selected ? c.accent : c.line }]}>
              <View style={styles.details}>
                <Text style={{ color: c.ink }}>{address.recipient_name || 'Saved address'}</Text>
                <Text style={{ color: c.muted }}>{[address.street_address, address.city, address.country].filter(Boolean).join(', ')}</Text>
                {!complete ? <Text style={{ color: c.muted }}>Complete this address in your address book before using it.</Text> : null}
              </View>
              <MaterialCommunityIcons name={selected ? 'radiobox-marked' : 'radiobox-blank'} size={19} color={selected ? c.accent : c.muted} />
            </Pressable>;
          })}
        </View>
      )}
    {error ? <Text accessibilityRole="alert" style={{ color: c.ink }}>{error}</Text> : null}
    <Pill label="Add new address" c={c} onPress={onAdd} />
  </View>;
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  title: { fontSize: 16, fontWeight: '500' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 12, borderRadius: 10, borderWidth: 1 },
  details: { flex: 1, gap: 4 },
});
