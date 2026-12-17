import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ComponentProps } from 'react';
import { useWalletTheme, walletForeground } from '../../shared/appearance/walletStyles';
import { WalletNavIcon } from './WalletNavIcon';

export type WalletMethodIcon = ComponentProps<typeof WalletNavIcon>['name'];

export function WalletMethodList({ methods }: { methods: {
  id: string;
  title: string;
  subtitle?: string;
  icon: WalletMethodIcon;
  onPress: () => void;
}[] }) {
  const { styles, dark } = useWalletTheme(lightStyles);
  return <View style={styles.list}>
    {methods.map((method, index) => (
      <Pressable key={method.id} accessibilityRole="button" onPress={method.onPress}
        style={({ pressed }) => [styles.item, index > 0 && styles.divider, pressed && styles.pressed]}>
        <View style={styles.icon}>
          <WalletNavIcon name={method.icon} size={25} color={walletForeground('#3F6B37', dark)} />
        </View>
        <View style={styles.copy}>
          <Text style={styles.title}>{method.title}</Text>
          {method.subtitle ? <Text style={styles.subtitle}>{method.subtitle}</Text> : null}
        </View>
        <WalletNavIcon name="chevron-right" size={17} color={walletForeground('#5F6B5A', dark)} />
      </Pressable>
    ))}
  </View>;
}

const lightStyles = StyleSheet.create({
  list: { backgroundColor: '#FFFFFF', borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: '#E4EAE1', overflow: 'hidden' },
  item: { minHeight: 80, flexDirection: 'row', alignItems: 'center', paddingVertical: 13, paddingHorizontal: 14, gap: 13 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: '#E4EAE1' },
  pressed: { backgroundColor: '#E6EDE1' },
  icon: { width: 46, height: 46, borderRadius: 14, backgroundColor: '#DCE8D2', alignItems: 'center', justifyContent: 'center' },
  copy: { flex: 1, gap: 3 },
  title: { color: '#1A2517', fontSize: 16, fontWeight: '500' },
  subtitle: { color: '#5F6B5A', fontSize: 13, lineHeight: 18 },
});
