import { useFrenziesCopy } from '../../features/frenzies/useFrenziesCopy';
import { useFrenziesTheme } from '../../features/frenzies/flow/useTheme';
import { FrenziesText as Text } from '../../components/frenzies/FrenziesText';
import React from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '../../components/frenzies/FrenziesLineIcon';
import FrenziesHeader, { FrenziesPage } from '../../components/frenzies/FrenziesHeader';
import { colors, frenziesPalette } from '../../theme/frenziesTheme';
import { fonts } from '../../theme/frenziesFonts';

export type Challenge = { id: string; name: string; game: string; createdAt: string; expiresIn: string };
export const DEMO_CHALLENGES: Challenge[] = [
  { id: 'maya-rps', name: 'Maya', game: 'Rock Paper Scissors', createdAt: 'Today, 2:00 PM', expiresIn: '23h 18m left' },
  { id: 'jay-korido', name: 'Jay', game: 'Koridò', createdAt: 'Today, 1:42 PM', expiresIn: '23h left' },
];

const tx = (size: number, family: string, color: string = colors.textPrimary) => ({ fontFamily: family, fontSize: size, lineHeight: size * 1.21, color, includeFontPadding: false });

function ChallengeRow({ item, onAccept, onDecline }: { item: Challenge; onAccept: () => void; onDecline: () => void }) {
  const { tr } = useFrenziesCopy();
  const { colors: theme, dark } = useFrenziesTheme();
  const s = dark ? darkStyles : lightStyles;
  return <View style={s.row}>
    <View style={s.avatar}><Text style={tx(12, fonts.bold, theme.textSecondary)}>{item.name.slice(0, 1)}</Text></View>
    <View style={{ flex: 1, marginLeft: 11 }}>
      <Text style={tx(14, fonts.bold, theme.textPrimary)}>{tr('{name} challenged you', { name: item.name })}</Text>
      <Text style={[tx(11, fonts.regular, theme.textSecondary), { marginTop: 3 }]}>{tr(item.game)}</Text>
      <Text style={[tx(10, fonts.regular, theme.warmText), { marginTop: 5 }]}>{tr(item.expiresIn)}</Text>
    </View>
    <View style={s.actions}>
      <Pressable onPress={onDecline} style={s.decline}><Text style={tx(10.5, fonts.bold, theme.textSecondary)}>{tr('Decline')}</Text></Pressable>
      <Pressable onPress={onAccept} style={s.accept}><Text style={tx(10.5, fonts.bold, colors.white)}>{tr('Accept')}</Text></Pressable>
    </View>
  </View>;
}

export default function FrenziesChallengeInboxScreen({ onBack, onAccept, onDecline, challenges = [] }: { challenges?: Challenge[]; onBack?: () => void; onAccept?: (challenge: Challenge) => void; onDecline?: (challenge: Challenge) => void }) {
  const { tr } = useFrenziesCopy();
  const { colors: theme, dark } = useFrenziesTheme();
  const s = dark ? darkStyles : lightStyles;
  return <View style={s.safe}>
    <FrenziesPage
      header={<FrenziesHeader title={tr('Challenges')} onBack={onBack} showPoints={false} />}
      contentStyle={s.content}
    >
      <View style={s.hero}>
        <Text style={tx(24, fonts.bold, theme.textPrimary)}>{challenges.length ? tr('Challenges waiting.') : tr('No challenges to show.')}</Text>
        <Text style={[tx(13, fonts.regular, theme.textSecondary), { marginTop: 6, lineHeight: 19 }]}>{tr('You can accept or decline each challenge. Clearing a phone notification never removes a pending challenge.')}</Text>
      </View>
      <View style={s.card}>{challenges.map((item, i) => <React.Fragment key={item.id}><ChallengeRow item={item} onAccept={() => onAccept?.(item)} onDecline={() => onDecline?.(item)} />{i < challenges.length - 1 && <View style={s.divider} />}</React.Fragment>)}</View>
      <View style={s.note}><MaterialIcons name="schedule" size={17} color={theme.warmText} /><Text style={[tx(11, fonts.regular, theme.noteText), { flex: 1, marginLeft: 8, lineHeight: 16 }]}>{tr('Online challenges are not available yet.')}</Text></View>
    </FrenziesPage>
  </View>;
}

const lightStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg }, content: { paddingHorizontal: 18, paddingBottom: 40 }, hero: { paddingTop: 15 },
  card: { marginTop: 18, borderRadius: 20, backgroundColor: 'rgba(255,255,255,0.78)', borderWidth: 0.5, borderColor: 'rgba(238,107,46,0.22)', overflow: 'hidden' },
  row: { minHeight: 112, padding: 13, flexDirection: 'row', alignItems: 'center' }, avatar: { width: 42, height: 42, borderRadius: 21, backgroundColor: '#E7E9ED', alignItems: 'center', justifyContent: 'center' },
  actions: { marginLeft: 8, gap: 7 }, decline: { height: 30, paddingHorizontal: 10, borderRadius: 9, backgroundColor: '#EEF0F3', alignItems: 'center', justifyContent: 'center' },
  accept: { height: 30, paddingHorizontal: 12, borderRadius: 9, backgroundColor: colors.gameCard.playBg, alignItems: 'center', justifyContent: 'center' },
  divider: { height: 1, backgroundColor: 'rgba(238,107,46,0.12)', marginLeft: 66 }, note: { marginTop: 16, padding: 13, borderRadius: 16, backgroundColor: 'rgba(238,107,46,0.08)', flexDirection: 'row', alignItems: 'center' },
});

const night = frenziesPalette(true);
const darkStyles = {
  ...lightStyles,
  safe: { ...lightStyles.safe, backgroundColor: night.pageBg },
  card: { ...lightStyles.card, backgroundColor: night.flow.surface },
  decline: { ...lightStyles.decline, backgroundColor: night.rankings.avatarBg },
  avatar: { ...lightStyles.avatar, backgroundColor: night.rankings.avatarBg },
  divider: { ...lightStyles.divider, backgroundColor: night.rankings.rowBorder },
};
