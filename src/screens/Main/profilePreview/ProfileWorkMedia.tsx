import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ComponentProps } from 'react';
import { LinearGradient } from 'expo-linear-gradient';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Header, type Palette } from './profilePrimitives';

export type WorkSourceChoice = {
  title: string; icon: ComponentProps<typeof MaterialCommunityIcons>['name']; onPress: () => void;
};

export function WorkSourceChoices({ c, t, options, studio = false }: {
  c: Palette; t: (source: string) => string; options: WorkSourceChoice[]; studio?: boolean;
}) {
  return <View style={[styles.options, studio && styles.studioOptions]}>
    {options.map(({ title, icon, onPress }) => <Pressable key={title} accessibilityRole="button" accessibilityLabel={t(title)}
      onPress={onPress} style={({ pressed }) => [
        styles.option, studio && styles.studioOption,
        { backgroundColor: c.surface, borderColor: pressed ? c.accent : c.line, opacity: pressed ? 0.9 : 1 },
      ]}>
      <LinearGradient pointerEvents="none" colors={[c.raised, c.surface, c.bg]}
        start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
      <LinearGradient pointerEvents="none" colors={[c.surface, c.raised]} style={[
        styles.glyph, studio && styles.studioGlyph, { borderColor: c.line },
      ]}>
        <MaterialCommunityIcons name={icon} size={studio ? 42 : 24} color={c.accent} />
      </LinearGradient>
      <Text style={[styles.label, studio && styles.studioLabel, { color: c.ink }]}>{t(title)}</Text>
    </Pressable>)}
  </View>;
}

export function ProfileWorkMedia({ c, t, back, pick, canvas, write, drafts, error }: {
  c: Palette; t: (source: string) => string; back: () => void;
  pick: () => void; canvas: () => void; write: () => void; drafts?: () => void; error?: string;
}) {
  const { bottom } = useSafeAreaInsets();
  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Header c={c} title={t('Unleash creativity')} back={back} />
    <ScrollView contentContainerStyle={{ paddingBottom: bottom + 24 }} showsVerticalScrollIndicator={false}>
      <WorkSourceChoices studio c={c} t={t} options={[
        { title: 'Photo', icon: 'image-outline', onPress: pick },
        { title: 'Blank canvas', icon: 'draw', onPress: canvas },
        { title: 'Text post', icon: 'text-box-outline', onPress: write },
      ]} />
      {drafts?<Pressable accessibilityRole="button" onPress={drafts} style={styles.drafts}>
        <Text style={{color:c.accent,fontWeight:'600'}}>{t('Drafts')}</Text>
      </Pressable>:null}
      {error ? <Text accessibilityRole="alert" style={{ color: c.ink, padding: 16 }}>{t(error)}</Text> : null}
    </ScrollView>
  </View>;
}

const styles = StyleSheet.create({
  drafts:{alignSelf:'center',paddingHorizontal:20,paddingVertical:14,marginTop:6},
  options: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  studioOptions: {
    flexWrap: 'wrap', alignSelf: 'center', width: '100%', maxWidth: 454,
    paddingHorizontal: 18, paddingTop: 20, gap: 12,
  },
  option: {
    flex: 1, minWidth: 72, maxWidth: 156, minHeight: 98, padding: 7, position: 'relative',
    alignItems: 'center', justifyContent: 'center', gap: 8, borderRadius: 16,
    borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden',
  },
  studioOption: {
    flex: 0, width: '47.5%', maxWidth: 204, minHeight: 148, aspectRatio: 0.95,
    gap: 14, padding: 12, borderRadius: 24,
  },
  glyph: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', borderWidth: StyleSheet.hairlineWidth },
  studioGlyph: { width: 73, height: 73, borderRadius: 22 },
  label: { fontSize: 13, fontWeight: '600', textAlign: 'center' },
  studioLabel: { fontSize: 16, fontWeight: '600' },
});
