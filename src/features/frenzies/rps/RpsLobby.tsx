import Lagoon from '../ricochet/Lagoon';
import React, { useState } from 'react';
import { Image, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import FrenziesHeader, { FrenziesPage } from '../../../components/frenzies/FrenziesHeader';
import { FrenziesText as Text } from '../../../components/frenzies/FrenziesText';
import { MaterialCommunityIcons as Icon, MaterialIcons } from '../../../components/frenzies/FrenziesLineIcon';
import { fonts } from '../../../theme/frenziesFonts';
import { assets } from '../../../theme/frenziesAssets';
import { useFrenziesTheme } from '../flow/useTheme';
import { useFrenziesCopy } from '../useFrenziesCopy';

export type LobbyActions = {
  credits: number;
  onPlay: (simulated: boolean) => void;
  onPlayers: () => void;
  onAdd: () => void;
};

type Props = LobbyActions & {
  arena?: {title:string;duration:string;art:React.ReactNode};
  pending?: boolean;
  creditsUnavailable?: boolean;
  golArt?: React.ReactNode;
  oddEvenArt?: React.ReactNode;
  ricochet?:boolean;
  korido?: boolean;
  points: number | null;
  onBack?: () => void;
  onLive?: () => void;
  onTournament?: () => void;
};

export default function RpsLobby({ arena,pending, creditsUnavailable, golArt, oddEvenArt, ricochet, korido, points, credits, onBack, onPlay, onPlayers, onAdd, onLive, onTournament }: Props) {
  const { tr, number } = useFrenziesCopy();
  const { colors, dark } = useFrenziesTheme();
  const { top, bottom } = useSafeAreaInsets();
  const { height, width } = useWindowDimensions();
  const [mode, setMode] = useState<'practice' | 'live' | 'tournament'>('practice');
  const room = height - Math.max(50, top + 4) - 50 - Math.max(12, bottom);
  const compact = room < 580;
  const hero = Math.min(width * .84, 330, Math.max(125, room - (compact ? 300 : 374)));
  const accent = dark ? '#C5EF64' : colors.flow.action;
  const ink = dark ? '#173A12' : '#FFFFFF';
  const surface = dark ? '#1B261F' : colors.flow.surface;
  const title = { color: colors.textPrimary, fontFamily: fonts.medium, fontSize: 14 };
  const detail = { color: colors.textSecondary, fontFamily: fonts.regular, fontSize: 12 };
  const modes = [
    { key: 'practice', label: tr('Practice'), icon: 'gamepad-variant-outline', tint: accent, skew: '11deg' },
    { key: 'live', label: tr('Duel'), icon: 'sword-cross', tint: dark ? '#F6B68C' : '#914628', skew: '0deg' },
    { key: 'tournament', label: tr('Tournament'), icon: 'trophy-outline', tint: dark ? '#EFC873' : '#885918', skew: '-11deg' },
  ] as const;
  const tournament = mode === 'tournament';
  const hint = mode === 'practice' ? oddEvenArt && !arena ? tr('Free practice. No stake or payout.') : tr('Practice credits have no cash value.') :
    tournament ? tr('Tournament entry is paid and the tournament starts when scheduled.') : tr('Real-money play uses your Wantiss Wallet.');
  const row = (computer: boolean) => (
    <Pressable disabled={pending} testID={computer ? 'practice-computer' : 'practice-players'} accessibilityRole="button"
      onPress={computer ? () => onPlay(false) : onPlayers}
      style={({ pressed }) => [s.row, { minHeight: compact ? 54 : 69, opacity: pressed || pending ? .65 : 1 }]}>
      <View style={[s.round, { backgroundColor: surface }]}>
        {computer ? <Icon name="robot-outline" size={21} color={accent} /> : <MaterialIcons name="person" size={21} color={accent} />}
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={title}>{computer ? tr('Play against computer') : tr('Find a player')}</Text>
        <Text style={detail}>{oddEvenArt && !arena ? tr(computer ? 'First to 3' : 'Online practice') : computer ? tr('Choose your stake and play') : (arena || golArt || korido || ricochet) ? tr('Match the same stake') : tr('Online matches are not available yet.')}</Text>
      </View>
      <MaterialIcons name="chevron-right" size={18} color={colors.textSecondary} />
    </Pressable>
  );
  return <View style={{ flex: 1, backgroundColor: colors.pageBg }}>
    <FrenziesPage header={<FrenziesHeader variant="game" title={arena ? arena.title : golArt ? 'Gòl Gòl' : oddEvenArt ? 'Odd-even' : ricochet ? 'Ricochet' : korido ? 'Koridò' : tr('Rock Paper Scissors')} points={points} onBack={onBack} />}
      contentStyle={{ flexGrow: 1, paddingBottom: Math.max(12, bottom) }}>
      <View style={{ height: hero }}>
        {arena?.art ?? golArt ?? (oddEvenArt ? <View style={[StyleSheet.absoluteFill, { overflow: "hidden" }]}>{oddEvenArt}</View> : ricochet ? <View style={StyleSheet.absoluteFill}><Lagoon /></View> : <Image source={korido ? assets.korido : assets.rps} style={StyleSheet.absoluteFill} resizeMode={korido ? "contain" : "cover"} />)}
        <LinearGradient colors={[colors.pageBg + '00', colors.pageBg]} style={s.fade} />
        <View style={s.badges}>
          <View style={s.badge}><Text style={s.badgeText}>{tr('PvP')}</Text></View>
          <View style={s.badge}><Icon name="timer-outline" color="#FFFFFF" size={13} /><Text style={s.badgeText}>{arena ? arena.duration : golArt ? tr('1min') : oddEvenArt ? tr('30s') : korido ? tr('7min') : tr('2min')}</Text></View>
        </View>
      </View>
      <View accessibilityLabel={tr('Choose a mode')} style={[s.tabs, { marginTop: compact ? -26 : -37 }]}>
        {modes.map(item => {
          const active = item.key === mode;
          return <Pressable accessibilityRole="tab" accessibilityState={{ selected: active }} key={item.key}
            testID={'mode-' + item.key} onPress={() => setMode(item.key)}
            style={({ pressed }) => [s.tab, { minHeight: compact ? 65 : 84, opacity: pressed ? .8 : 1 }]}>
            <View pointerEvents="none" style={[s.plate, { backgroundColor: active ? accent : (dark ? '#202D24' : '#FFFFFF'),
              transform: [{ skewX: item.skew }] }]} />
            <View style={{ zIndex: 1 }}><Icon name={item.icon} color={active ? ink : item.tint} size={compact ? 22 : 25} /></View>
            <Text style={[title, { color: active ? ink : colors.textPrimary, fontSize: width < 360 ? 11 : 12, textAlign: 'center' }]}>{item.label}</Text>
          </Pressable>;
        })}
      </View>
      <View style={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 18, paddingBottom: compact ? 0 : 14, paddingTop: compact ? 12 : 20 }}>
        {mode === 'practice' ? <>
          {oddEvenArt && !arena ? <View style={[s.balance, { backgroundColor: surface }]}>
            <Text style={[detail, {flex: 1}]}>{tr('Pick 1–4. The sum decides the round.')}</Text>
          </View> : <View style={[s.balance, { backgroundColor: surface }]}>
            <Text style={[detail, { flex: 1 }]}>{tr('Available virtual credits')}</Text>
            <Text style={[title, { color: accent }]}>{creditsUnavailable ? '—' : number(credits, 2)}</Text>
            {!creditsUnavailable && credits < 1000 && <Pressable accessibilityRole="button" accessibilityLabel={tr('Add practice credits')} onPress={onAdd}
              hitSlop={9} style={s.plus}><Text style={[title, { color: accent }]}>{'+'}</Text></Pressable>}
          </View>}
          <View style={[s.row, { marginTop: compact ? 5 : 12, minHeight: 38 }]}>
            <Text style={[title, { flex: 1, fontSize: 16 }]}>{tr('Choose your opponent')}</Text>
            {!arena && !golArt && !oddEvenArt && !korido && !ricochet && <Pressable accessibilityRole="button" onPress={() => onPlay(true)} hitSlop={6} style={{ paddingVertical: 9 }}>
              <Text style={[detail, { color: accent }]}>{tr('Simulate')}</Text>
            </Pressable>}
          </View>
          {row(true)}
          <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.flow.border }} />
          {row(false)}
        </> : <>
          <Text style={[title, { fontSize: 17 }]}>{tournament ? tr('Tournament') : tr('Live Challenge')}</Text>
          <View style={s.cost}><Text style={detail}>{tr('Format')}</Text><Text style={title}>{tournament ? tr('32 players · 5 rounds') : tr('1 vs 1')}</Text></View>
          <View style={s.cost}><Text style={[detail, { flex: 1 }]}>{tournament ? tr('Single elimination') : tr('Minimum stake applies · 10% platform fee')}</Text>
            {tournament && <Text style={title}>{tr('10% fee')}</Text>}</View>
          <Pressable accessibilityRole="button" onPress={tournament ? onTournament : onLive} style={[s.action, { backgroundColor: accent }]}>
            <Text style={[title, { color: ink }]}>{tournament ? tr('View Tournaments') : tr('Find a Challenge')}</Text>
          </Pressable>
        </>}
        <View style={[s.row, { justifyContent: 'center', marginTop: compact ? 7 : 14 }]}>
          <Icon name="shield-check-outline" size={15} color={accent} />
          <Text style={[detail, { fontSize: 11, flexShrink: 1, textAlign: 'center' }]}>{hint}</Text>
        </View>
      </View>
    </FrenziesPage>
  </View>;
}

const s = StyleSheet.create({
  fade: { position: 'absolute', left: 0, right: 0, bottom: 0, height: '49%' },
  badges: { flexDirection: 'row', margin: 14, gap: 6 },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 4, backgroundColor: '#371D10A8', paddingHorizontal: 9, paddingVertical: 5, borderRadius: 15 },
  badgeText: { color: '#FFFFFF', fontSize: 11, fontFamily: fonts.medium },
  tabs: { flexDirection: 'row', gap: 17, paddingHorizontal: 25 },
  tab: { flex: 1, gap: 8, paddingVertical: 8, alignItems: 'center', justifyContent: 'center' },
  plate: { ...StyleSheet.absoluteFill, borderRadius: 16, boxShadow: '0 5px 13px rgba(10, 22, 13, 0.11)' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  round: { width: 39, height: 39, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  balance: { flexDirection: 'row', alignItems: 'center', paddingLeft: 13, paddingRight: 6, minHeight: 41, borderRadius: 14, gap: 8 },
  plus: { width: 30, alignItems: 'center', justifyContent: 'center', height: 30 },
  cost: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 13, gap: 10 },
  action: { alignItems: 'center', padding: 14, borderRadius: 16, marginTop: 8 },
});
