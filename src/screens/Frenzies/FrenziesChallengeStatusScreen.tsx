import { useFrenziesCopy } from '../../features/frenzies/useFrenziesCopy';
import { useFrenziesTheme } from '../../features/frenzies/flow/useTheme';
import { FrenziesText as Text } from '../../components/frenzies/FrenziesText';
import React, { useEffect, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { MaterialIcons } from '../../components/frenzies/FrenziesLineIcon';
import FrenziesHeader, { FrenziesPage } from '../../components/frenzies/FrenziesHeader';
import { colors, frenziesPalette } from '../../theme/frenziesTheme';
import { fonts } from '../../theme/frenziesFonts';
const tx = (size: number, family: string, color: string = colors.textPrimary) => ({ fontFamily: family, fontSize: size, lineHeight: size * 1.21, color, includeFontPadding: false });
export default function FrenziesChallengeStatusScreen({ onBack, ready = false, opponent, game = 'Rock Paper Scissors' }: { onBack?: () => void; ready?: boolean; opponent?: string; game?: string }) {
  const { tr } = useFrenziesCopy();
  const { colors: theme, dark } = useFrenziesTheme();
  const s = dark ? darkStyles : lightStyles;
  const name = opponent ?? tr('your opponent');
  const [seconds, setSeconds] = useState(600);
  useEffect(() => { if (!ready) return; const timer = setInterval(() => setSeconds(v => Math.max(0, v - 1)), 1000); return () => clearInterval(timer); }, [ready]);
  const minutes = Math.floor(seconds / 60); const secs = String(seconds % 60).padStart(2, '0');
  return <View style={s.safe}>
    <FrenziesPage
      header={<FrenziesHeader title={ready ? tr('Match Ready') : tr('Challenge Accepted')} onBack={onBack} showPoints={false} />}
      contentStyle={[s.content, { flex: undefined, flexGrow: 1 }]}
    >
      <View style={s.glass}>
        <View style={s.icon}><MaterialIcons name={ready ? 'sports-esports' : 'schedule'} size={28} color="#EE6B2E" /></View>
        <Text style={tx(23, fonts.bold, theme.textPrimary)}>{ready ? (opponent ? tr('{opponent} is available', { opponent }) : tr('Your opponent is available')) : tr('Waiting for {opponent}', { opponent: name })}</Text>
        <Text style={[tx(13, fonts.regular, theme.textSecondary), { marginTop: 7, lineHeight: 19 }]}>{ready ? tr('Your {game} challenge is ready. You have 10 minutes to respond.', { game: tr(game) }) : tr('Your challenge is accepted. We will let you know when {opponent} is available.', { opponent: name })}</Text>
        {ready && <View style={s.timer}><Text style={tx(30, fonts.bold, '#EE6B2E')}>{minutes + ':' + secs}</Text><Text style={[tx(10.5, fonts.medium, theme.textSecondary), { marginTop: 2 }]}>{tr('time remaining')}</Text></View>}
        <Pressable style={s.primary} onPress={onBack}><Text style={tx(13, fonts.bold, colors.white)}>{ready ? tr('Open match') : tr('Back to Frenzies')}</Text></Pressable>
      </View>
    </FrenziesPage>
  </View>;
}
const lightStyles = StyleSheet.create({ safe: { flex: 1, backgroundColor: colors.pageBg }, content: { flex: 1, paddingHorizontal: 18, paddingTop: 15 }, glass: { padding: 20, borderRadius: 24, backgroundColor: 'rgba(238,107,46,0.12)', borderWidth: StyleSheet.hairlineWidth, borderColor: 'rgba(238,107,46,0.28)' }, icon: { width: 52, height: 52, borderRadius: 18, backgroundColor: 'rgba(238,107,46,0.14)', alignItems: 'center', justifyContent: 'center', marginBottom: 16 }, timer: { marginTop: 22, alignItems: 'center', paddingVertical: 14, borderRadius: 16, backgroundColor: 'rgba(255,255,255,0.58)' }, primary: { marginTop: 18, height: 44, borderRadius: 12, backgroundColor: colors.gameCard.playBg, alignItems: 'center', justifyContent: 'center' } });

const night = frenziesPalette(true);
const darkStyles = {
  ...lightStyles,
  safe: { ...lightStyles.safe, backgroundColor: night.pageBg },
  timer: { ...lightStyles.timer, backgroundColor: night.flow.surface },
};
