import { MatchOutcome, Portrait, useMatchPlayers } from '../../MatchUI';
import TurnClock from '../../TurnClock';
import React, { useState, useEffect } from 'react';
import { View, Text, Pressable, ImageBackground, useWindowDimensions, StyleSheet } from 'react-native';
import type { Match, KwosState, Crossing } from '../../../../services/arenaPractice';
import { fonts } from '../../../../theme/frenziesFonts';
import { useFrenziesCopy } from '../../useFrenziesCopy';
import { useFrenziesTheme } from '../../flow/useTheme';
import Field, { mirror } from './Field';

const all = Array.from({ length: 36 }, (_, i) => i);
function choices(state: KwosState, seat: number) {
  const path = state.paths[seat],
    last = path[path.length - 1];
  if (last === -1) return all.filter((i) => mirror(i, seat) >= 30);
  const p = mirror(last, seat);
  return all.filter((i) => {
    const x = mirror(i, seat),
      dy = Math.floor(p / 6) - Math.floor(x / 6);
    return x !== p && Math.abs((x % 6) - (p % 6)) <= 1 && (dy === 1 || (dy === 0 && state.used[seat] < 3));
  });
}
const row = { flexDirection: 'row', alignItems: 'center', gap: 7 } as const;
const lime = '#c9f24b';
type Props = {
  game: Match;
  balance: number;
  field: KwosState;
  locked: boolean;
  pick: (value: number | number[]) => void;
  back: () => void;
  again: () => void;
};
export default function Kwos({ game: g, field: f, balance, locked, pick, again, back }: Props) {
  const { tr } = useFrenziesCopy(),
    { dark } = useFrenziesTheme();
  const [selected, select] = useState(-1),
    [layout, setLayout] = useState<number[]>([]),
    [review, show] = useState(-1);
  // Clear drafts before painting a new turn without unmounting the measured field.
  const [revision, setRevision] = useState(g.rev);
  if (revision !== g.rev) {
    setRevision(g.rev);
    select(-1);
    if (f.stage !== 'place' || !g.strikes?.[g.side - 1]) setLayout([]);
    show(-1);
  }
  const compact = useWindowDimensions().height < 710;
  const seat = g.side - 1,
    other = 1 - seat,
    log = f.log ?? [],
    entry = log[review];
  const done = g.phase === 'finished' || g.phase === 'cancelled',
    showing = g.phase === 'show';
  const playing = !!entry,
    sd = entry?.sd ?? f.sd;
  const placing = playing ? !entry.moves : f.stage === 'place';
  const parity = !playing && f.stage === 'parity';
  const resolved = done && ['cross', 'lead', 'hits'].includes(g.reason ?? '');
  const event = playing ? (entry.moves ? (entry as Crossing) : null) : showing || resolved ? f.event : null;
  const animating = !!event;
  const [settledRevision, settle] = useState<number>();
  const settled = !animating || settledRevision === g.rev;
  useEffect(() => {
    if (!animating) return;
    const timer = setTimeout(() => settle(g.rev), 1600);
    return () => clearTimeout(timer);
  }, [animating, g.rev]);
  const submitted = g.mine !== null,
    can = !locked && !submitted && g.phase === 'pick' && g.seconds > 0;
  const quota = sd ? 2 : 1,
    home = layout.filter((i) => mirror(i, seat) >= 18).length,
    away = layout.length - home;
  const add = (i: number) => {
    if (!placing) {
      select(i);
      return;
    }
    if (layout.includes(i)) setLayout(layout.filter((x) => x !== i));
    else if (mirror(i, seat) >= 18 ? home < quota : away < quota + 3) setLayout([...layout, i]);
  };
  const text = (size = 14, color = dark ? '#fffaf4' : '#192d25') =>
    ({ color, fontSize: size, fontFamily: fonts.medium, textAlign: 'center' }) as const;
  const action = (label: string, fn: () => void, disabled = false, secondary = false) => (
    <Pressable
      disabled={disabled}
      accessibilityRole="button"
      onPress={fn}
      style={{
        flex: 1,
        paddingHorizontal: 6,
        height: 42,
        justifyContent: 'center',
        borderRadius: 23,
        backgroundColor: secondary ? '#eaf0db' : dark ? lime : '#173a12',
        opacity: disabled ? 0.5 : 1,
      }}
    >
      <Text numberOfLines={1} adjustsFontSizeToFit style={text(14, secondary || dark ? '#163218' : 'white')}>
        {label}
      </Text>
    </Pressable>
  );
  const header = playing
    ? tr('Watch replay')
    : placing
      ? tr('Place your bombs')
      : parity
        ? tr('Odd-even')
        : sd
          ? tr('Sudden Death')
          : tr('Classic');
  const hits = entry?.hits ?? f.hits,
    lead = entry?.lead ?? f.lead;
  const stats = (i: number) =>
    placing ? '' : tr('Hits: {n}', { n: hits[i] }) + (sd ? ' · ' + tr('Lead: {n}', { n: lead[i] }) : '');
  const detail =
    g.reason === 'timeout'
      ? tr('Time expired')
      : g.reason === 'leave'
        ? tr('Forfeit')
        : g.reason === 'hits'
          ? tr('Fewer explosions')
          : g.reason === 'lead'
            ? tr('More lead points')
            : g.reason === 'parity'
              ? tr('Odd-even')
              : tr('Cross the minefield');
  const hint = playing
    ? tr('Teal dot: yours · Red bomb: rival')
    : done && settled
      ? detail
      : showing || resolved
        ? settled && f.next === 'place'
          ? tr('Sudden Death')
          : settled && f.next === 'parity'
            ? tr('Odd-even')
            : event?.hit[seat]
              ? sd || event.from[seat].length <= 3
                ? tr('Back to the start')
                : tr('Back two moves')
              : event && event.moves[seat] === event.from[seat][event.from[seat].length - 1]
                ? tr('You stay put')
                : g.strikes?.[other]
                  ? tr('Opponent missed a turn.')
                  : tr('Both players move')
        : submitted
          ? tr('Move locked')
          : placing
            ? tr('Their half {a} · Your half {b}', { a: away + '/' + (quota + 3), b: home + '/' + quota })
            : parity
              ? tr('Pick 1–4. The sum decides the round.')
              : tr('Sideways left: {n}', { n: 3 - f.used[seat] });
  const players = useMatchPlayers()!;
  const portrait = (i: number) => (
    <View
      style={[
        row,
        {
          backgroundColor: dark ? '#07342bf5' : '#fffbedf5',
          paddingHorizontal: 10,
          borderRadius: 22,
          alignSelf: 'flex-start',
          maxWidth: '98%',
        },
      ]}
    >
      <Portrait player={i === seat ? players.self : players.other} size={compact ? 26 : 32} />
      <Text numberOfLines={1} style={[text(14), { flexShrink: 1 }]}>{i === seat ? players.self.name : players.other.name}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[text(12, dark ? '#fff5d1' : '#3b5144'), { maxWidth: '52%' }]}>
        {stats(i)}
      </Text>
    </View>
  );
  return (
    <View style={{ flex: 1, paddingTop: 6 }}>
      <ImageBackground
        source={require('./jungle.jpg')}
        imageStyle={{ width: '100%', height: '100%' }}
        style={{ flex: 1, overflow: 'hidden', paddingVertical: compact ? 3 : 9 }}
        resizeMode="cover"
      >
        {dark && <View pointerEvents="none" style={[StyleSheet.absoluteFill, { backgroundColor: '#03193298' }]} />}
        {sd && <View style={[StyleSheet.absoluteFill, { backgroundColor: '#491a4670' }]} />}
        <View style={[row, { paddingHorizontal: 10, justifyContent: 'space-between' }]}>
          <View style={{ flex: 1 }}>{portrait(other)}</View>
          {playing || done || showing ? (
            <Text style={[text(15, '#152b1b'), { backgroundColor: lime, borderRadius: 20,
              paddingVertical: 5, paddingHorizontal: 11, overflow: 'hidden' }]}>
              {playing ? review + 1 + '/' + log.length : '—'}
            </Text>
          ) : (
            <TurnClock seconds={g.seconds} active={!submitted} />
          )}
        </View>
        <Text
          numberOfLines={1}
          adjustsFontSizeToFit
          style={[
            text(13, 'white'),
            {
              alignSelf: 'center',
              maxWidth: '96%',
              marginTop: compact ? 1 : 6,
              paddingHorizontal: 12,
              paddingVertical: 4,
              borderRadius: 15,
              overflow: 'hidden',
              backgroundColor: sd ? '#902f20' : '#08382fe8',
            },
          ]}
        >
          {header}
          {placing && !playing ? ' · ' + (sd ? tr('All bombs hurt you') : tr('Classic')) : ''}
        </Text>
        {parity ? (
          <View style={{ flex: 1, justifyContent: 'center', padding: 18, gap: 16 }}>
            <Text
              style={[
                text(17, 'white'),
                { backgroundColor: '#07342bec', padding: 10, borderRadius: 12, overflow: 'hidden' },
              ]}
            >
              {seat === 0 ? tr('You win on odd') : tr('You win on even')}
            </Text>
            {g.reason === 'parity' ? (
              <Text style={[text(20, 'white'), { backgroundColor: '#07342bec', padding: 12 }]}>
                {players.self.name} {g.mine} + {players.other.name} {g.other} ={' '}
                {(g.mine ?? 0) + (g.other ?? 0)}
              </Text>
            ) : (
              <View style={row}>
                {[1, 2, 3, 4].map((v) => (
                  <Pressable
                    key={v}
                    disabled={!can}
                    onPress={() => select(v)}
                    style={{
                      flex: 1,
                      height: 80,
                      borderRadius: 15,
                      justifyContent: 'center',
                      backgroundColor: (g.mine ?? selected) === v ? lime : '#fff4dc',
                    }}
                  >
                    <Text style={text(28, '#143525')}>{v}</Text>
                  </Pressable>
                ))}
              </View>
            )}
          </View>
        ) : (
          <Field
            frame={g.rev + ':' + review}
            label={tr('Tile')}
            seat={seat}
            paths={f.paths}
            event={event}
            own={entry?.layout[seat] ?? (placing ? (submitted ? f.own : layout) : f.own)}
            other={entry?.layout[other]}
            targets={can ? (placing ? all : choices(f, seat)) : []}
            choice={can ? selected : -1}
            tap={can ? add : undefined}
            placing={placing}
          />
        )}
        <View style={{ paddingHorizontal: 10 }}>{portrait(seat)}</View>
      </ImageBackground>
      {done && !playing && settled ? (
        <MatchOutcome game={g} balance={balance} detail={detail} back={back} again={again}
          locked={locked} replay={log.length ? () => show(0) : undefined}>
          {g.reason === 'parity' && g.mine != null && g.other != null && (
            <Text style={text(15)}>
              {players.self.name} {g.mine} + {players.other.name} {g.other} = {g.mine + g.other}
              {' · '}{tr((g.mine + g.other) % 2 ? 'ODD WINS' : 'EVEN WINS')}
            </Text>
          )}
          {!placing && [seat,other].map(i => (
            <Text key={i} style={text(13)}>{i === seat ? players.self.name : players.other.name} · {stats(i)}</Text>
          ))}
        </MatchOutcome>
      ) : (
      <View style={{ paddingHorizontal: 14, paddingVertical: compact ? 4 : 9, gap: compact ? 3 : 7 }}>
        <Text numberOfLines={2} adjustsFontSizeToFit style={text(14)}>
          {hint}
        </Text>
        <View style={row}>
          {playing ? (
            <>
              {action('‹ ' + tr('Back'), () => show(review - 1), false, true)}
              {action(tr('Exit replay'), () => show(-1))}
              {action(tr('Next') + ' ›', () => show(review + 1), review === log.length - 1, true)}
            </>
          ) : (
            action(
              submitted || showing || resolved
                ? tr('Move locked')
                : placing
                  ? tr('Confirm placement')
                  : parity
                    ? tr('Confirm')
                    : tr('Confirm move'),
              () => pick(placing ? layout : selected),
              !can || (placing ? layout.length !== quota * 2 + 3 : selected < 0),
            )
          )}
        </View>
      </View>
      )}
    </View>
  );
}
