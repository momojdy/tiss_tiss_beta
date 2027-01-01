import { useReducedMotion } from './korido/Rivaj';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { Image, Text, View, Modal, Pressable, ScrollView } from 'react-native';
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

export function Portrait({ player, size = 32 }: { player: Player; size?: number }) {
  const [failed, setFailed] = useState<string>();
  const { dark } = useFrenziesTheme();
  const uri = player.avatar;
  const shape = { width: size, height: size, borderRadius: size / 2 };
  if (!player.computer && uri && uri !== failed && /^https:\/\//i.test(uri)) {
    return <Image key={uri} source={{ uri }} style={shape} onError={() => setFailed(uri)} />;
  }
  const ink = dark ? '#ddf6ba' : '#204420';
  return (
    <View style={{ ...shape, alignItems: 'center', justifyContent: 'center',
      backgroundColor: dark ? '#314631' : '#e5f0dc' }}>
      {player.computer ? <MaterialCommunityIcons name="robot-outline" size={size * 0.58} color={ink} />
        : <Text numberOfLines={1} style={{ color: ink, fontFamily: fonts.medium, fontSize: size * 0.43 }}>
            {Array.from(player.name.trim())[0]?.toUpperCase()}
          </Text>}
    </View>
  );
}

export function MatchAmounts({ stake, balance }: { stake: number; balance: number }) {
  const { tr, number } = useFrenziesCopy();
  const { colors } = useFrenziesTheme();
  return (
    <View style={{ flexDirection: 'row', width: '100%', paddingHorizontal: 10, paddingVertical: 6 }}>
      {['Your stake', 'Winner gets', 'Practice credits'].map((label, i) => (
        <View key={label} style={{ flex: 1, alignItems: 'center', gap: 2 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.textSecondary,
            fontFamily: fonts.regular, fontSize: 11 }}>{tr(label)}</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: colors.textPrimary,
            fontFamily: fonts.medium, fontSize: 15, fontVariant: ['tabular-nums'] }}>
            {number([stake, stake * 2, balance][i] / 100, 2)}
          </Text>
        </View>
      ))}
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
      <Text style={{ fontFamily: fonts.regular, fontSize: 13, textAlign: 'center', color: colors.textSecondary }}>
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
export function MatchOutcome({ game, balance, detail, again, back, replay, locked, children }: {
  game: ResultGame & { bot: boolean };
  balance: number;
  detail?: string;
  again: () => void;
  back: () => void;
  replay?: () => void;
  locked?: boolean;
  children?: React.ReactNode;
}) {
  const { tr } = useFrenziesCopy();
  const { colors, dark } = useFrenziesTheme();
  const reduced = useReducedMotion();
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setVisible(true), reduced ? 0 : 650);
    return () => clearTimeout(timer);
  }, [reduced]);
  if (!visible) return null;
  const returned = game.phase === 'cancelled' || !game.winner;
  const won = game.winner === game.side;
  const title = tr(returned ? 'Stakes returned' : won ? 'You win' : 'You lost');
  const soft = dark ? '#29362d' : '#f0f3ef';
  const action = (label: string, press: () => void, primary = false) => (
    <Pressable accessibilityRole="button" disabled={!!locked && primary} onPress={press}
      style={{ width: '100%', backgroundColor: primary ? '#c9f24b' : soft, borderRadius: 16,
        minHeight: 46, padding: 10, alignItems: 'center', justifyContent: 'center' }}>
      <Text style={{ color: primary ? '#173a12' : colors.textPrimary, fontFamily: fonts.medium, fontSize: 14 }}>{tr(label)}</Text>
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
            color: colors.textPrimary, textTransform: 'uppercase' }}>{title}</Text>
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
