import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Text, View } from 'react-native';
import { genderSymbol, type GenderChoice } from './memberIdentity';

export function GenderBadge({ label, choice, color = '#78506C', showLabel = false }: {
  label?: string | null; choice?: GenderChoice | null; color?: string; showLabel?: boolean;
}) {
  if (!label) return null;
  const icon = genderSymbol(label, choice);
  const trans = icon === 'transMan' || icon === 'transWoman';
  return (
    <View accessible accessibilityLabel={label} style={{ flexDirection: 'row', alignItems: 'center', gap: 3 }}>
      <MaterialCommunityIcons name={trans ? 'gender-transgender' : icon} size={18} color={color} />
      {trans ? <MaterialCommunityIcons name={icon === 'transMan' ? 'gender-male' : 'gender-female'} size={13} color={color} /> : null}
      {showLabel ? <Text style={{ color, fontSize: 13 }}>{label}</Text> : null}
    </View>
  );
}
