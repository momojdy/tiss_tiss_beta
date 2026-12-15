import { useState, type ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import type { ProfileActivityKind } from '../../../lib/profileActivityStore';
import { reactionAfterPick, workReactionOptions, type WorkReaction } from '../../../shared/member/work-reactions';
import type { Palette } from './profilePrimitives';

const actions = [
  { kind: 'liked', icon: 'heart-outline', active: 'heart', add: 'Like', remove: 'Unlike publication' },
  { kind: 'collected', icon: 'bookmark-outline', active: 'bookmark', add: 'Collect', remove: 'Remove from collection' },
] as const satisfies ReadonlyArray<{
  kind: ProfileActivityKind;
  icon: ComponentProps<typeof MaterialCommunityIcons>['name'];
  active: ComponentProps<typeof MaterialCommunityIcons>['name'];
  add: string;
  remove: string;
}>;

export type WorkActivityActions = {
  selected: (id: string, kind: ProfileActivityKind) => boolean;
  toggle: (id: string, kind: ProfileActivityKind, selected: boolean) => void;
  reaction: (id: string) => WorkReaction | null;
  react: (id: string, reaction: WorkReaction | null) => void;
};

export function WorkActions({ id, c, t, activity }: {
  id: string; c: Palette; t: (source: string) => string; activity: WorkActivityActions;
}) {
  const [open, setOpen] = useState(false);
  const reaction = activity.reaction(id);
  const current = workReactionOptions.find(option => option.key === reaction);

  return <View style={styles.bar} onAccessibilityEscape={() => setOpen(false)}>
    {open ? (
      <View accessibilityLabel={t('Choose a reaction')} testID="work-reaction-picker"
        style={[styles.picker, { backgroundColor: c.raised, borderColor: c.line }]}>
        {workReactionOptions.map(option => {
          const selected = option.key === reaction;
          return <Pressable key={option.key} accessibilityRole="button"
            accessibilityLabel={selected ? t('Remove reaction') + ', ' + t(option.label) : t(option.label)}
            accessibilityState={{ selected }}
            onPress={() => {
              setOpen(false);
              activity.react(id, reactionAfterPick(reaction, option.key));
            }}
            style={({ pressed }) => [styles.option, {
              backgroundColor: selected ? c.pink : pressed ? c.surface : 'transparent',
            }]}>
            <Text style={styles.emoji}>{option.emoji}</Text>
          </Pressable>;
        })}
      </View>
    ) : null}
    <View style={styles.row}>
      {actions.map(({ kind, icon, active, add, remove }) => {
        const selected = activity.selected(id, kind);
        return <Pressable key={kind} accessibilityRole="button" accessibilityLabel={t(selected ? remove : add)}
          accessibilityState={{ selected }} onPress={() => { setOpen(false); activity.toggle(id, kind, !selected); }}
          style={({ pressed }) => [styles.action, { backgroundColor: pressed ? c.raised : 'transparent' }]}>
          <MaterialCommunityIcons name={selected ? active : icon} size={23} color={selected ? c.accent : c.ink} />
        </Pressable>;
      })}
      <Pressable accessibilityRole="button" accessibilityLabel={current ? t('Change reaction') + ', ' + t(current.label) : t('React')}
        accessibilityHint={t('Choose a reaction')} accessibilityState={{ selected: !!current, expanded: open }}
        onPress={() => setOpen(value => !value)} onLongPress={() => setOpen(true)} delayLongPress={350}
        testID="work-react-button"
        style={({ pressed }) => [styles.action, { backgroundColor: pressed || open ? c.raised : 'transparent' }]}>
        {current ? <Text style={styles.emoji}>{current.emoji}</Text> :
          <MaterialCommunityIcons name="emoticon-happy-outline" size={23} color={open ? c.accent : c.ink} />}
      </Pressable>
    </View>
  </View>;
}

const styles = StyleSheet.create({
  bar: { alignItems: 'flex-end' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 1 },
  action: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  picker: {
    flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', padding: 4, marginTop: 5,
    borderRadius: 24, borderWidth: StyleSheet.hairlineWidth,
  },
  option: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  emoji: { fontSize: 24, lineHeight: 30 },
});
