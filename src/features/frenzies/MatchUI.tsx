import TurnClock from './TurnClock';
import { useReducedMotion } from './korido/Rivaj';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Image, Text, View, Modal, Pressable, ScrollView, useWindowDimensions } from 'react-native';
import { MaterialCommunityIcons } from '../../components/frenzies/FrenziesLineIcon';
import { matchPeople, type MatchPeople } from '../../services/arenaPractice';
import { fonts } from '../../theme/frenziesFonts';
import { useFrenziesCopy } from './useFrenziesCopy';
import { useFrenziesTheme } from './flow/useTheme';

type Player = { name: string; avatar?: string | null; computer?: boolean };

export function usePlayers(game?: { id: string; phase: string; bot: boolean } | null) {
  const { tr } = useFrenziesCopy();
  // A waiting match can gain an opponent without changing its id.
  const id = game?.phase === 'waiting' ? undefined : game?.id;
  const [snapshot, setSnapshot] = useState<{ id: string; people: MatchPeople }>();
  useEffect(() => {
    if (!id) return;
    const controller = new AbortController();
    async function load(id: string) {
      const people = await matchPeople(id, controller.signal);
      if (!controller.signal.aborted && people) setSnapshot({ id, people });
    }
    // A failed photo request must never interrupt a timed move.
    void load(id).catch(() => {});
    return () => controller.abort();
  }, [id]);
  const people = snapshot && snapshot.id === id ? snapshot.people : undefined;
  return {
    self: { name: people?.self?.name || tr('You'), avatar: people?.self?.avatar },
    other: game?.bot ? { name: tr('Computer'), computer: true }
      : { name: people?.other?.name || tr('Opponent'), avatar: people?.other?.avatar },
  };
}

const Players = createContext<{ self: Player; other: Player } | null>(null);
export const PlayerProvider = Players.Provider;
export const useMatchPlayers = () => useContext(Players);

export const matchText = {
  name: {fontFamily: fonts.medium, fontSize: 14},
  score: {fontFamily: fonts.semibold, fontSize: 20},
  hint: {fontFamily: fonts.regular, fontSize: 13},
  action: {fontFamily: fonts.medium, fontSize: 15},
} as const;

export function Portrait({ player, size }: { player: Player; size?: number }) {
  const {width} = useWindowDimensions();
  const diameter = size ?? (width < 360 ? 28 : 32);
  const [failed, setFailed] = useState<string>();
  const { dark } = useFrenziesTheme();
  const uri = player.avatar;
  const shape = { width: diameter, height: diameter, borderRadius: diameter / 2 };
  if (!player.computer && uri && uri !== failed && /^https:\/\//i.test(uri)) {
    return <Image key={uri} source={{ uri }} style={shape} onError={() => setFailed(uri)} />;
  }
  const ink = dark ? '#ddf6ba' : '#204420';
  return (
    <View style={{ ...shape, alignItems: 'center', justifyContent: 'center',
      backgroundColor: dark ? '#314631' : '#e5f0dc' }}>
      {player.computer ? <MaterialCommunityIcons name="robot-outline" size={diameter * 0.58} color={ink} />
        : <Text numberOfLines={1} style={{ color: ink, fontFamily: fonts.medium, fontSize: diameter * 0.43 }}>
            {Array.from(player.name.trim())[0]?.toUpperCase()}
          </Text>}
    </View>
  );
}

type DecisionClock = { seconds: number; active: boolean; testID?: string };

// Keep the three amounts in place through reveals. Null reserves the clock
// space, while an omitted clock retains the original three-column layout.
export function MatchAmounts({ stake, balance, clock }: {
  stake: number; balance: number; clock?: DecisionClock | null;
}) {
  const { width } = useWindowDimensions();
  const timed = clock !== undefined;
  const narrow = width < 360;
  const { tr, number } = useFrenziesCopy();
  const { colors } = useFrenziesTheme();
  const labels = ['Your stake', 'Winner gets', 'Practice credits'].map(key => tr(key));
  if (timed) {
    if (labels[1].length > 12) labels[1] = tr('Payout');
    if (narrow || labels[2].length > 16) labels[2] = tr('Credits');
  }
  return (
    <View testID="match-amounts" style={{ flexDirection: 'row', width: '100%', alignItems: 'center',
      paddingLeft: timed ? 4 : 10, paddingRight: timed ? (narrow ? 10 : 16) : 10, paddingVertical: 6 }}>
      {labels.map((label, i) => (
        <View key={label} style={{ flex: timed && i === 2 ? 1.24 : 1, minWidth: 0, alignItems: 'center', gap: 2 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.textSecondary,
            fontFamily: fonts.regular, fontSize: timed && !narrow ? 12 : 11, maxWidth: '100%' }}>{label}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.textPrimary,
            fontFamily: fonts.medium, fontSize: timed && !narrow ? 16 : 15, fontVariant: ['tabular-nums'] }}>
            {number([stake, stake * 2, balance][i] / 100, 2)}
          </Text>
        </View>
      ))}
      {timed && <View style={{ width: narrow ? 66 : 76, marginLeft: 4, justifyContent: 'center' }}>
        {clock && <TurnClock {...clock} compact={narrow}/>}
      </View>}
    </View>
  );
}

type ResultGame = { stake: number; side: number; winner: number | null; phase: string };

// Use the settled balance from the server. The signed amount is display-only.
export function MatchResultLine({ game, balance }: { game: ResultGame; balance: number }) {
  const { colors, dark } = useFrenziesTheme();
  const { tr, number } = useFrenziesCopy();
  const returned = game.phase === 'cancelled' || !game.winner;
  const sign = returned ? '' : game.winner === game.side ? '+' : '−';
  return (
    <View style={{ alignSelf: 'stretch', gap: 4 }}>
      <Text style={{ ...matchText.hint, textAlign: 'center', color: colors.textSecondary }}>
        {tr('Profit')} {sign}{number(returned ? 0 : game.stake / 100, 2)} · {tr('Practice credits')} {number(balance / 100, 2)}
      </Text>
      {balance < game.stake && (
        <Text accessibilityLiveRegion="polite" style={{ fontFamily: fonts.medium, fontSize: 13,
          textAlign: 'center', color: dark ? '#ffcb81' : '#923307' }}>
          {tr('Insufficient practice credits')}
        </Text>
      )}
    </View>
  );
}

// Mount only when the game's final animation has settled. Replay unmounts
// the dialog and returns to the same server result, without another stake.
export function MatchOutcome({ game, balance, detail, again, back, replay, locked, children, legacy = false, delay = 650 }: {
  game: ResultGame & { bot: boolean };
  balance: number;
  detail?: string;
  again: () => void;
  back: () => void;
  replay?: () => void;
  locked?: boolean;
  legacy?: boolean;
  delay?: number;
  children?: React.ReactNode;
}) {
  const { tr } = useFrenziesCopy();
  const { colors, dark } = useFrenziesTheme();
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(delay === 0);
  useEffect(() => {
    if (!delay) return;
    const timer = setTimeout(() => setVisible(true), reduced ? 0 : delay);
    return () => clearTimeout(timer);
  }, [reduced, delay]);
  if (!visible) return null;
  const returned = game.phase === 'cancelled' || !game.winner;
  const won = game.winner === game.side;
  const title = tr(returned ? 'Stakes returned' : won ? 'You win' : 'You lost');
  const soft = dark ? '#29362d' : '#f0f3ef';
  const action = (label: string, press: () => void, primary = false) => (
    <Pressable accessibilityRole="button" disabled={!!locked && primary} onPress={press}
      style={{ width: '100%', backgroundColor: primary ? '#c9f24b' : soft, borderRadius: 16,
        minHeight: 46, padding: 10, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: primary ? '#173a12' : colors.textPrimary, ...matchText.action, fontSize: legacy ? 14 : matchText.action.fontSize }}>{tr(label)}</Text>
    </Pressable>
  );
  return (
    <Modal transparent visible animationType={reduced ? 'none' : 'fade'} onRequestClose={back}>
      <ScrollView style={{ backgroundColor: '#03110880' }}
        contentContainerStyle={{ flexGrow: 1, alignItems: 'center', justifyContent: 'center', padding: 26 }}>
        <View accessibilityViewIsModal testID="match-outcome"
          style={{ width: '100%', maxWidth: 408, alignItems: 'center', gap: 10, borderRadius: 26,
            padding: 22, backgroundColor: dark ? colors.flow.surface : colors.pageBg }}>
          <View style={{ width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center',
            backgroundColor: returned ? '#f6e4b1' : won ? '#d5f394' : '#f7c6b4' }}>
            <MaterialCommunityIcons name={returned ? 'minus' : won ? 'trophy-outline' : 'close'} size={29} color="#1b251b" />
          </View>
          <Text accessibilityRole="header" style={{ fontFamily: fonts.medium, fontSize: 19, textAlign: 'center',
            color: colors.textPrimary, textTransform: legacy ? 'uppercase' : 'none' }}>{title}</Text>
          {!!detail && detail !== title && <Text style={{ fontFamily: fonts.regular, fontSize: 14,
            color: colors.textSecondary, textAlign: 'center' }}>{detail}</Text>}
          {children}
          <MatchResultLine game={game} balance={balance} />
          {action(game.bot ? 'Play again' : 'Find a player', again, true)}
          {replay && action('Watch replay', replay)}
          {action('Back to practice', back)}
        </View>
      </ScrollView>
    </Modal>
  );
}
