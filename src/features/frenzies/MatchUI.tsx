import React, { createContext, useContext, useEffect, useState } from 'react';
import { Image, Text, View } from 'react-native';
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
