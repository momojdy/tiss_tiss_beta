import React, { useEffect, useState } from 'react';
import { Animated, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { fonts } from '../../../../theme/frenziesFonts';
import { useFrenziesTheme } from '../../flow/useTheme';
import { useReducedMotion } from '../../korido/Rivaj';
import { matchText, MatchOutcome, Portrait, useMatchPlayers } from '../../MatchUI';
import { useFrenziesCopy } from '../../useFrenziesCopy';
import type { Match } from '../useArena';
import { TileArt, Waves } from './Art';

const row = { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 } as const;
const empty = Array<number>(25).fill(0);
type Props = {
  game: Match;
  balance: number;
  locked: boolean;
  pick: (n: number) => void;
  back: () => void;
  again: () => void;
};

// Only completed turns are supplied by the server. Reconstruct for review only.
function snapshot(history: NonNullable<Match['history']>, round: number) {
  const cells = [...empty];
  for (const [a, b] of history.slice(0, Math.min(12, round))) {
    if (a) cells[a - 1] = a === b ? 3 : 1;
    if (b) cells[b - 1] = a === b ? 3 : 2;
  }
  return cells;
}

export default function Titato({ game: g, balance, locked, pick, again, back }: Props) {
  const narrow = useWindowDimensions().width < 360;
  const { dark } = useFrenziesTheme();
  const { tr } = useFrenziesCopy();
  const players = useMatchPlayers()!;
  const [size, resize] = useState(0);
  const [local, select] = useState<{ rev: number; value: number }>();
  const [review, seek] = useState<number>();
  const [pop] = useState(() => new Animated.Value(1));
  const reduced = useReducedMotion();
  const history = g.history ?? [];
  const done = g.phase === 'finished' || g.phase === 'cancelled';
  const active = g.phase === 'pick';
  const canPick = active && g.mine == null && !locked && g.seconds > 0;
  const selected = active ? (g.mine ?? (local?.rev === g.rev ? local.value : null)) : null;
  const turn = review ?? g.round;
  const last = turn === 13;
  const frame = history[turn - 1];
  const score = frame?.[2] ?? g.score;
  const cells = review ? snapshot(history, review) : (g.tiles ?? empty);
  const color = dark ? '#fffaff' : '#2b1045';
  const label = { color, fontFamily: fonts.medium, fontSize: 15 } as const;
  const round = last
    ? tr('Last Line')
    : turn > 8
      ? tr('Overtime {n}/4', { n: turn - 8 })
      : tr('Round {n} of 8', { n: turn });
  const reviewing = review != null;
  const reveal = frame != null;
  useEffect(() => {
    if (!reveal || reduced) {
      pop.setValue(1);
      return;
    }
    pop.setValue(0.68);
    const anim = Animated.spring(pop, { toValue: 1, friction: 5, tension: 135, useNativeDriver: true });
    anim.start();
    return () => anim.stop();
  }, [pop, reduced, reveal, turn]);

  function player(seat: number) {
    const person = seat === g.side ? players.self : players.other;
    return (
      <View style={{ ...row, gap: narrow ? 3 : 6, flex: 1, flexDirection: seat === 1 ? 'row' : 'row-reverse' }}>
        <Text style={{ fontFamily: fonts.semibold, fontSize: narrow ? 19 : 26, color: seat === 1 ? '#ff5c22' : '#ac52ff' }}>
          {seat === 1 ? '✕' : '○'}
        </Text>
        <Portrait player={person} />
        <Text adjustsFontSizeToFit style={[label, matchText.name, { flexShrink: 1, fontSize: narrow ? 13 : 14 }]} numberOfLines={1}>
          {person.name}
        </Text>
      </View>
    );
  }

  const waiting = active && g.mine != null;
  const disabled = done ? locked : !canPick || !selected;
  const symbol = (n: number) => (n === 1 ? '━' : '┃');
  const step = (by: number) => {
    const next = (review ?? history.length) + by;
    seek(Math.min(history.length, Math.max(1, next)));
  };
  return (
    <View style={{ flex: 1, alignItems: 'center', paddingBottom: 10 }}>
      <Waves dark={dark} />
      <View style={{ ...row, gap: narrow ? 3 : 8, width: '96%', paddingTop: 8 }}>
        {player(1)}
        <Text style={{ ...label, ...matchText.score }}>
          {score[0]} – {score[1]}
        </Text>
        {player(2)}
      </View>
      <View style={{ ...row, minHeight: 38 }}>
        {reviewing && history.length > 1 && (
          <Pressable hitSlop={8} accessibilityRole="button" onPress={() => step(-1)}>
            <Text style={{ ...label, fontSize: 23 }}>‹</Text>
          </Pressable>
        )}
        <Text style={label}>{round}</Text>
        {reviewing && history.length > 1 && (
          <Pressable hitSlop={8} accessibilityRole="button" onPress={() => step(1)}>
            <Text style={{ ...label, fontSize: 23 }}>›</Text>
          </Pressable>
        )}
      </View>
      <View
        style={{ flex: 1, width: '85%', maxWidth: 480, alignItems: 'center', justifyContent: 'center' }}
        onLayout={({ nativeEvent: { layout } }) =>
          resize(Math.floor(Math.min(layout.width, layout.height - 4)))
        }
      >
        {last ? (
          <View style={{ gap: 18, alignItems: 'center' }}>
            <Text style={{ ...label, textAlign: 'center' }}>
              {tr('Same lines win for X. Different lines win for O.')}
            </Text>
            <View style={row}>
              {[1, 2].map((n) => {
                const line = (n === 1 ? frame?.[0] : frame?.[1]) ?? n;
                return (
                  <Pressable
                    key={n}
                    accessibilityRole="button"
                    disabled={!canPick}
                    onPress={() => select({ rev: g.rev, value: n })}
                    style={{
                      width: '46%',
                      alignItems: 'center',
                      paddingVertical: 18,
                      borderRadius: 18,
                      backgroundColor: selected === n ? '#cefc46' : dark ? '#492978' : '#ffe0bd',
                    }}
                  >
                    <Text style={{ fontSize: 30, color: selected === n ? '#163604' : color }}>
                      {symbol(line)}
                    </Text>
                    <Text style={{ ...label, color: selected === n ? '#163604' : color }}>
                      {frame ? (n === 1 ? 'X' : 'O') : tr(n === 1 ? 'Horizontal' : 'Vertical')}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </View>
        ) : (
          size > 0 && (
            <View style={{ width: size, height: size }}>
              {cells.map((cell, i) => {
                const n = i + 1;
                const latest = frame && (frame[0] === n || frame[1] === n);
                const mark = cell || (selected === n ? 4 : 0);
                const edge = size * 0.186;
                return (
                  <Pressable
                    key={n}
                    accessibilityRole="button"
                    accessibilityState={{ selected: selected === n }}
                    accessibilityLabel={
                      tr('Tile {n}', { n }) + ' ' + ['', 'X', 'O', tr('Golden Start'), '✓'][mark]
                    }
                    disabled={!canPick || !!cell}
                    onPress={() => select({ rev: g.rev, value: n })}
                    style={{
                      position: 'absolute',
                      left: (i % 5) * size * 0.202,
                      top: Math.floor(i / 5) * size * 0.202,
                      width: size * 0.202,
                      height: size * 0.202,
                      justifyContent: 'center',
                      alignItems: 'center',
                    }}
                  >
                    <Animated.View
                      style={{
                        width: edge,
                        height: edge,
                        borderRadius: edge * 0.18,
                        overflow: 'hidden',
                        boxShadow: dark ? '0px 3px 5px #0c032c' : '0px 3px 5px #ef975a88',
                        transform: [{ scale: latest ? pop : 1 }],
                      }}
                    >
                      <TileArt mark={mark} dark={dark} />
                    </Animated.View>
                  </Pressable>
                );
              })}
            </View>
          )
        )}
      </View>
      {done && !reviewing && (
        <MatchOutcome
          game={g}
          balance={balance}
          again={again}
          back={back}
          locked={locked}
          replay={history.length ? () => seek(1) : undefined}
          detail={g.reason === 'timeout' || g.reason === 'leave' ? tr('Forfeit') : round}
        >
          <Text style={{ ...label, color: dark ? '#ffffff' : '#281940' }}>
            {last && frame
              ? 'X ' + symbol(frame[0]!) + '   O ' + symbol(frame[1]!)
              : 'X ' + score[0] + ' – ' + score[1] + ' O'}
          </Text>
        </MatchOutcome>
      )}
      {!done && !last && (
        <View style={{ ...row, paddingVertical: 12, width: '88%' }}>
          <View style={{ height: 36, width: 36, borderRadius: 7, overflow: 'hidden' }}>
            <TileArt dark={dark} mark={3} />
          </View>
          <View style={{ flexShrink: 1 }}>
            <Text style={label}>{tr('Golden Start')}</Text>
            <Text style={{ ...label, fontSize: 12, fontFamily: fonts.regular }}>
              {tr('Both players can build from gold.')}
            </Text>
          </View>
        </View>
      )}
      {(!done || reviewing) && (
        <Pressable
          accessibilityRole="button"
          disabled={disabled}
          onPress={() => (done ? seek(undefined) : selected && pick(selected))}
          style={{
            ...row,
            width: '88%',
            maxWidth: 490,
            minHeight: 48,
            borderRadius: 23,
            backgroundColor: disabled ? '#def993' : '#c9fa43',
          }}
        >
          <Text style={{ fontFamily: fonts.medium, fontSize: 15, color: '#261139' }}>
            {done
              ? tr('Exit replay')
              : waiting
                ? tr('Waiting for opponent')
                : active
                  ? tr('Confirm move')
                  : round}
          </Text>
        </Pressable>
      )}
    </View>
  );
}
