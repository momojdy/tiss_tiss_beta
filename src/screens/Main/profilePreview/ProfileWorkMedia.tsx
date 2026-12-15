import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ComponentProps } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Header, type Palette } from './profilePrimitives';

export type WorkSourceChoice = {
  title: string; icon: ComponentProps<typeof MaterialCommunityIcons>['name']; onPress: () => void;
};

export function WorkSourceChoices({ c, t, options }: {
  c: Palette; t: (source: string) => string; options: WorkSourceChoice[];
}) {
  return <View style={styles.options}>
    {options.map(({ title, icon, onPress }) => <Pressable key={title} accessibilityRole="button" accessibilityLabel={t(title)}
      onPress={onPress} style={({ pressed }) => [styles.option, { backgroundColor: pressed ? c.pink : c.surface, borderColor: c.line }]}>
      <View style={[styles.glyph, { backgroundColor: c.pink }]} pointerEvents="none">
        <MaterialCommunityIcons name={icon} size={29} color={c.accent} />
      </View>
      <Text style={[styles.label, { color: c.ink }]}>{t(title)}</Text>
    </Pressable>)}
  </View>;
}

export function ProfileWorkMedia({ c, t, back, pick, canvas, write, error }: {
  c: Palette; t: (source: string) => string; back: () => void;
  pick: () => void; canvas: () => void; write: () => void; error?: string;
}) {
  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Header c={c} title={t('Create a work')} back={back} />
    <WorkSourceChoices c={c} t={t} options={[
      { title: 'Photo', icon: 'image-outline', onPress: pick },
      { title: 'Blank canvas', icon: 'draw', onPress: canvas },
      { title: 'Text post', icon: 'text-box-outline', onPress: write },
    ]} />
    {error ? <Text accessibilityRole="alert" style={{ color: c.ink, padding: 14 }}>{t(error)}</Text> : null}
  </View>;
}

const styles = StyleSheet.create({
  options: { flexDirection: 'row', gap: 8, justifyContent: 'center', margin: 12 },
  option: { flex: 1, minWidth: 72, maxWidth: 151, minHeight: 105, paddingVertical: 10, paddingHorizontal: 3,
    alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  glyph: { width: 51, height: 51, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  label: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
});
