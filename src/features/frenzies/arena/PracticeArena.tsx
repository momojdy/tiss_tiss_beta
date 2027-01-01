import MissWarning, { missRule } from '../MissWarning';
import TurnClock from '../TurnClock';
import React, { useState, useEffect } from 'react';
import {
  View,
  Text as Label,
  Pressable,
  TextInput,
  BackHandler,
  StyleSheet,
  Image,
  ScrollView,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { FrenziesText as Text } from '../../../components/frenzies/FrenziesText';
import { assets } from '../../../theme/frenziesAssets';
import { fonts } from '../../../theme/frenziesFonts';
import { lifetimePoints } from '../../../services/koridoPractice';
import { useFrenziesTheme } from '../flow/useTheme';
import { useFrenziesCopy } from '../useFrenziesCopy';
import RpsLobby from '../rps/RpsLobby';
import Rps from '../../../screens/Frenzies/FrenziesRpsGameScreen';
import { practiceStake } from '../rps/practice';
import { Art } from '../oddEven/Art';
import { Court } from '../oddEven/OddEven';
import Poster from './Poster';
import Kwos from './kwos/Kwos';
import Bout from './Bout';
import { useArena, type Kind, type Match } from './useArena';

const row = { flexDirection: 'row', alignItems: 'center', gap: 8 } as const;
const center = { justifyContent: 'center', alignItems: 'center' } as const;
const names = {
  kwos: 'Kwòs',
  bout: 'Bout Tab',
  lls: 'Load Lock Ship',
  oddEven: 'Odd-even',
  rps: 'Rock Paper Scissors',
};
const rules = {
  kwos: '25s per move. Miss a move and stay put.',
  bout: 'Shoot every 15s. Both out? Shooter loses. Hold the center on shot 12.',
  lls: 'Load one lane and lock one rival lane. Ship 3 crates first.',
  rps: 'Same move? Replay once, then refund.',
  oddEven: 'Pick 1–4. The sum decides the round.',
};
const durations = { kwos: '3min', bout: '3min', lls: '4min', oddEven: '30s', rps: '2min' };
type Props = { kind: Kind; onBack: () => void; onLive: () => void; onTournament: () => void };

function Choices({
  g,
  odd,
  choose,
  busy,
}: {
  g: Match;
  odd: boolean;
  choose: (v: number) => void;
  busy: boolean;
}) {
  const { tr } = useFrenziesCopy();
  const [load, pick] = useState<number>(),
    [guard, lock] = useState<number>();
  const encode = load && guard ? (load - 1) * 3 + guard : undefined;
  const value = g.mine ?? (odd ? load : encode);
  const pickable = g.seconds > 0 && g.phase === 'pick' && g.mine === null && !busy;
  const own = g.side - 1,
    enemy = 1 - own;
  const { dark } = useFrenziesTheme();
  const backdrop = odd ? (dark ? '#290831' : '#f6edff') : (dark ? '#0b4355' : '#e1f3f8');
  const text = { fontFamily: fonts.medium, color: dark ? '#fff' : odd ? '#341345' : '#103847', textAlign: 'center', fontSize: 14 } as const;
  const buttons = (n: number, selected: number | undefined, select: (v: number) => void) => (
    <View style={row}>
      {Array.from({ length: n }, (_, i) => i + 1).map((i) => (
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: i === selected }}
          key={i}
          disabled={!pickable}
          onPress={() => select(i)}
          style={{
            flex: 1,
            borderRadius: 11,
            backgroundColor: i === selected ? '#ccf45e' : dark ? '#fff4e5' : '#fff',
            height: 46,
            ...center,
          }}
        >
          <Text style={[text, { fontSize: 18, color: '#361737' }]}>{i}</Text>
        </Pressable>
      ))}
    </View>
  );
  const cargo = (n: number) =>
    tr('Load') + ' ' + (1 + Math.floor((n - 1) / 3)) + '   ·   ' + tr('Lock') + ' ' + (1 + ((n - 1) % 3));
  return (
    <View style={{ backgroundColor: backdrop, flex: 1, padding: 12, gap: 8 }}>
      <Text style={text}>
        {tr(g.bot ? 'Computer' : 'Opponent')} {g.score[enemy]} – {g.score[own]} {tr('You')}
      </Text>
      {odd ? (
        <Court
          g={{
            ...g,
            phase: g.phase === 'pick' ? 'pick' : 'show',
            ready: false,
            reason:
              g.phase === 'pick' || (g.other && g.mine) ? null : g.reason === 'leave' ? 'leave' : 'timeout',
          }}
          value={value ?? null}
        />
      ) : (
        <View style={{ flex: 1, borderRadius: 16, overflow: 'hidden', backgroundColor: '#15657a' }}>
          <Image source={assets.lls} style={{ width: '100%', height: '100%', position: 'absolute', opacity: dark ? 0.64 : 1 }} resizeMode="cover"  />
          <View style={{ marginTop: 'auto', padding: 10, backgroundColor: dark ? '#052b3cec' : '#ffffffed', gap: 6 }}>
            <Text style={text}>
              {tr(
                (g.score[0] === 3 && g.score[1] === 3) || g.round === 8
                  ? 'One more round, same stake'
                  : 'Ship 3 crates first',
              )}
            </Text>
            <View style={{ ...row, justifyContent: 'center' }}>
              {[1, 2, 3].map((i) => (
                <View
                  key={i}
                  style={{
                    width: 44,
                    height: 24,
                    backgroundColor: i <= g.score[own] ? '#ed783c' : dark ? '#ffffff42' : '#cbdfe5',
                    borderRadius: 4,
                  }}
                />
              ))}
            </View>
          </View>
        </View>
      )}
      {odd ? (
        <>
          <Text style={text}>
            {tr(g.side === 1 ? 'You win if the sum is odd.' : 'You win if the sum is even.')}
          </Text>
          {buttons(4, value, pick)}
        </>
      ) : g.phase === 'pick' ? (
        <>
          <Text style={text}>{tr('Your loading lane')}</Text>
          {buttons(3, g.mine ? 1 + Math.floor((g.mine - 1) / 3) : load, pick)}
          <Text style={text}>{tr('Lock their lane')}</Text>
          {buttons(3, g.mine ? 1 + ((g.mine - 1) % 3) : guard, lock)}
        </>
      ) : (
        <>
          {g.mine && (
            <Text style={text}>
              {tr('You')} · {cargo(g.mine)}
            </Text>
          )}
          {g.other && (
            <Text style={text}>
              {tr(g.bot ? 'Computer' : 'Opponent')} · {cargo(g.other)}
            </Text>
          )}
        </>
      )}
      {g.phase === 'pick' ? (
        <Pressable
          accessibilityRole="button"
          disabled={!value || !pickable}
          onPress={() => value && choose(value)}
          style={{
            backgroundColor: '#c9f24b',
            borderRadius: 16,
            opacity: value ? 1 : 0.6,
            minHeight: 44,
            ...center,
          }}
        >
          <Text style={[text, { color: '#163718' }]}>{tr(g.mine ? 'Move locked' : 'Confirm')}</Text>
        </Pressable>
      ) : (
        <Text style={text}>
          {tr(g.reason === 'timeout' ? 'Time expired' : g.phase === 'show' ? 'Round score' : 'Final score')} ·{' '}
          {g.score[own]} – {g.score[enemy]}
        </Text>
      )}
    </View>
  );
}

export default function PracticeArena({ kind, onBack, onLive, onTournament }: Props) {
  const { state, offline, busy, send } = useArena(kind);
  const { tr, number } = useFrenziesCopy();
  const { colors, dark } = useFrenziesTheme();
  const [points, setPoints] = useState<number | null>(null);
  const [start, open] = useState<'computer' | 'pair'>();
  const [input, edit] = useState('1');
  const [confirm, ask] = useState(false);
  const [played, finish] = useState(''),
    [replay, watch] = useState(0);
  useEffect(() => {
    void lifetimePoints()
      .then(setPoints)
      .catch(() => {});
  }, []);
  const g = state?.game,
    stake = practiceStake(input),
    balance = state?.balance ?? 0;
  const available = !!state && !offline;
  const waiting = g?.phase === 'waiting',
    done = g?.phase === 'finished' || g?.phase === 'cancelled';
  const exit = () => {
    if (!g) onBack();
    else if (done) void send('ack');
    else if (waiting) void send('cancel');
    else ask(true);
  };
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      if (!busy) exit();
      return true;
    });
    return () => sub.remove();
  });
  const fmt = (n: number) => number(n / 100, 2);
  const text = (size = 14, ink = colors.textPrimary) =>
    ({ fontFamily: fonts.medium, color: ink, fontSize: size, textAlign: 'center' }) as const;
  const button = (label: string, press: () => void, disabled = false, secondary = false) => (
    <Pressable
      accessibilityRole="button"
      disabled={disabled || busy}
      onPress={press}
      style={{
        ...center,
        borderRadius: 16,
        backgroundColor: secondary ? colors.flow.surface : '#c9f24b',
        paddingHorizontal: 14,
        minHeight: 44,
        opacity: disabled || busy ? 0.52 : 1,
      }}
    >
      <Text style={text(14, secondary ? colors.textPrimary : '#173a12')}>{label}</Text>
    </Pressable>
  );
  const panel = (children: React.ReactNode, cancel: () => void) => (
    <Modal transparent animationType="fade" onRequestClose={cancel}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, backgroundColor: '#13082499', ...center, padding: 18 }}
      >
        <ScrollView
          keyboardShouldPersistTaps="handled"
          style={{
            width: '100%',
            maxWidth: 390,
            flexGrow: 0,
            backgroundColor: colors.pageBg,
            borderRadius: 24,
          }}
          contentContainerStyle={{ padding: 20, gap: 14 }}
        >
          {children}
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
  const title = tr(names[kind]);
  const error = offline && button(tr('Connection failed. Tap to retry.'), () => void send('sync'));
  if (!g)
    return (
      <View style={{ flex: 1 }}>
        <RpsLobby
          arena={{
            title,
            duration: tr(durations[kind]),
            art: (
              <View style={[StyleSheet.absoluteFill, kind === 'kwos' && { overflow: 'hidden' }]}>
                {kind === 'bout' ? (
                  <Poster />
                ) : kind === 'oddEven' ? (
                  <Art cover />
                ) : (
                  <Image
                    source={
                      kind === 'kwos' ? require('./kwos/cover.jpg') : kind === 'lls' ? assets.lls : assets.rps
                    }
                    style={
                      kind === 'kwos'
                        ? { position: 'absolute', width: '100%', aspectRatio: 0.75, top: '-6%' }
                        : StyleSheet.absoluteFill
                    }
                    resizeMode="cover"
                  />
                )}
              </View>
            ),
          }}
          creditsUnavailable={!available}
          credits={balance / 100}
          pending={busy || !available}
          points={points}
          onAdd={() => void send('refill')}
          onPlay={() => open('computer')}
          onPlayers={() => open('pair')}
          onBack={onBack}
          onLive={onLive}
          onTournament={onTournament}
        />
        {error}
        {start &&
          panel(
            <>
              <Text style={text(19)}>{tr('Choose your stake')}</Text>
              <Text style={text(13, colors.textSecondary)}>
                {tr(start === 'pair' ? 'Find a player' : 'Computer')} · {tr(rules[kind])} {kind !== 'rps' && tr(missRule)}
              </Text>
              <Text style={text(13)}>
                {tr('Available virtual credits')} · {fmt(balance)}
              </Text>
              <TextInput
                accessibilityLabel={tr('Your stake')}
                value={input}
                selectTextOnFocus
                keyboardType="decimal-pad"
                onChangeText={edit}
                maxLength={8}
                style={{ ...text(25), padding: 12, backgroundColor: colors.flow.surface, borderRadius: 16 }}
              />
              <View style={row}>
                {[1, 2, 5, 10].map((n) => (
                  <Pressable
                    key={n}
                    accessibilityRole="button"
                    onPress={() => edit(String(n))}
                    style={{
                      flex: 1,
                      ...center,
                      backgroundColor: n * 100 === stake ? '#c9f24b' : colors.flow.surface,
                      minHeight: 40,
                      borderRadius: 12,
                    }}
                  >
                    <Text style={text(14, n * 100 === stake ? '#173a12' : colors.textPrimary)}>{n}</Text>
                  </Pressable>
                ))}
              </View>
              <Text style={text()}>
                {tr('Winner gets')} {fmt(2 * stake)} · {tr('Profit')} +{fmt(stake)}
              </Text>
              <Text style={text(12, colors.textSecondary)}>{tr('Practice credits have no cash value.')}</Text>
              {error}
              {stake > balance &&
                balance < 100000 &&
                button(tr('Add practice credits'), () => void send('refill'))}
              {button(
                tr(
                  stake > balance
                    ? 'Insufficient practice credits'
                    : start === 'pair'
                      ? 'Find a player'
                      : 'Play',
                ),
                async () => {
                  ask(false);
                  watch(0);
                  finish('');
                  const next = await send(start, stake);
                  if (next?.game) open(undefined);
                },
                !available || !stake || stake > balance || stake > 100000,
              )}
              {button(tr('Cancel'), () => open(undefined), false, true)}
            </>,
            () => open(undefined),
          )}
      </View>
    );
  const won = g.winner === g.side;
  const again = async () => {
    const next = await send('ack');
    if (next && !next.game) {
      edit(String(g.stake / 100));
      open(g.bot ? 'computer' : 'pair');
    }
  };
  const actions = (
    <View style={{ gap: 8 }}>
      <Text style={text(13)}>
        {tr('Profit')} {won ? '+' : ''}
        {fmt(won ? g.stake : g.winner === null ? 0 : -g.stake)} · {tr('Practice credits')} {fmt(balance)}
      </Text>
      {button(tr(g.bot ? 'Play again' : 'Find a player'), again)}
    </View>
  );
  const flight = g.id + ':' + g.round + ':' + replay;
  const watching = g.replay && played !== flight;
  const concealed = done && (watching || (kind === 'rps' && g.mine && g.other));
  const inPlay = concealed ? balance - (won ? 2 * g.stake : g.winner === null ? g.stake : 0) : balance;
  const bout = kind === 'bout' || kind === 'kwos';
  const paper = dark ? '#261930' : '#fffaf4',
    ink = dark ? '#fffaf4' : '#301938';
  const Heading = bout ? Label : Text;
  const summary = (
    <View
      style={{
        ...row,
        paddingHorizontal: 10,
        paddingVertical: 9,
        backgroundColor: colors.flow.surface,
        borderRadius: 16,
        ...(bout
          ? { marginHorizontal: 12, backgroundColor: dark ? '#392643' : '#f5ebe3', borderRadius: 11 }
          : {}),
      }}
    >
      {(['Your stake', 'Winner gets', 'Practice credits'] as const).map((key, i) => (
        <View
          style={{
            flex: 1,
            borderLeftWidth: bout && i ? 1 : 0,
            borderLeftColor: dark ? '#ffffff44' : '#31133944',
          }}
          key={key}
        >
          <Heading numberOfLines={1} adjustsFontSizeToFit style={text(11, colors.textSecondary)}>
            {tr(bout && i === 2 ? 'Credits' : key)}
          </Heading>
          <Heading style={bout ? { ...text(17, ink), fontFamily: fonts.semibold } : text(15)}>
            {fmt([g.stake, g.stake * 2, inPlay][i])}
          </Heading>
        </View>
      ))}
    </View>
  );
  const leave =
    confirm &&
    !done &&
    panel(
      <>
        <Text style={text(17)}>{tr('Forfeit this match?')}</Text>
        {button(tr('Forfeit'), () => {
          ask(false);
          void send('leave');
        })}
        {button(tr('Cancel'), () => ask(false), false, true)}
      </>,
      () => ask(false),
    );
  if (kind === 'rps' && !waiting && (!done || !!(g.mine && g.other)))
    return (
      <View style={{ flex: 1 }}>
        <Rps
          key={g.id + ':' + g.round}
          onBack={exit}
          practiceCredits={inPlay / 100}
          online={{
            seconds: g.seconds,
            mine: g.mine,
            other: g.other,
            pick: (n) => void send('pick', n),
            retry: g.phase === 'show',
          }}
          simulation={{
            name: tr(g.bot ? 'Computer' : 'Opponent'),
            computer: g.bot,
            summary,
            replay: actions,
            onResult: () => {},
          }}
        />
        {error}
        {leave}
      </View>
    );
  const result = g.phase === 'cancelled' ? 'Stakes returned' : won ? 'You win' : 'You lost';
  const reasons: Record<string, string> = {
    both: 'Both out. Shooter loses.',
    stand: 'Last Stand',
    collapse: 'Collapse',
    timeout: 'Time expired',
    leave: 'Forfeit',
    out: 'Knock them off',
    level: 'Stakes returned',
  };
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: bout ? paper : colors.pageBg }}>
      <View style={{ ...row, paddingHorizontal: 12, minHeight: bout ? 52 : 48 }}>
        <Pressable onPress={exit} hitSlop={8} accessibilityRole="button" accessibilityLabel={tr('Go back')}>
          <Heading style={text(27)}>{bout ? '←' : '‹'}</Heading>
        </Pressable>
        <Heading
          style={{
            ...text(17),
            flex: 1,
            textAlign: 'left',
            ...(bout ? { fontFamily: fonts.bold, fontSize: 21, color: ink } : {}),
          }}
        >
          {title}
        </Heading>
        <Heading
          style={{
            ...text(11, '#173a12'),
            borderRadius: 14,
            padding: 6,
            backgroundColor: '#c9f24b',
            overflow: 'hidden',
          }}
        >
          {tr('PRACTICE')}
        </Heading>
      </View>
      {summary}
      {kind !== 'rps' && (
        <MissWarning
          game={g}
          grace={g.phase === 'draw' || g.phase === 'order' || (g.phase === 'pick' && !!g.kw && g.kw.stage !== 'move')}
          submitted={g.phase !== 'order' && g.phase !== 'shoot' && g.phase !== 'flight' && g.mine != null}
        />
      )}
      {error}
      {waiting ? (
        <View style={{ flex: 1, ...center, gap: 16 }}>
          <Text style={text()}>
            {tr('Finding a player')} · {g.seconds}
          </Text>
          {button(tr('Cancel'), exit)}
        </View>
      ) : kind === 'kwos' && !g.kw ? (
        <View style={{ flex: 1, ...center, gap: 12 }}>
          <Text style={text()}>{tr('Stakes returned')}</Text>
          {button(tr('Go back'), exit)}
        </View>
      ) : kind === 'kwos' && g.kw ? (
        <Kwos
          key={g.id}
          game={g}
          field={g.kw}
          locked={busy || offline}
          pick={(val) => void send('pick', val)}
          again={again}
        />
      ) : (
        <>
          {(!bout || !!g.draw) && (
            <View style={{ ...row, paddingHorizontal: 14, minHeight: 40 }}>
              <Text style={{ ...text(13), flex: 1, textAlign: 'left' }}>
                {tr(g.bot ? 'Computer' : 'Opponent')} ·{' '}
                {tr(kind === 'bout' && !g.draw ? 'Shot {n}/12' : 'Round {n}', { n: g.round })}
              </Text>
              {done || g.phase === 'flight' || watching ? (
                <Text style={text(14)}>{tr(done && !watching ? result : 'Shot replay')}</Text>
              ) : (
                <TurnClock seconds={g.seconds} active={g.phase === 'order' ? g.side === g.turn : g.phase !== 'show' && g.mine === null} />
              )}
            </View>
          )}
          {kind === 'rps' && done && (
            <View style={{ flex: 1, ...center }}>
              <Text style={text(22)}>{tr(result)}</Text>
              <Text style={text(14)}>
                {tr(g.bot ? 'Computer' : 'Opponent')} ·{' '}
                {tr(g.other ? ['Rock', 'Paper', 'Scissors'][g.other - 1] : 'No move')}
              </Text>
              <Text style={text(14)}>
                {tr('You')} · {tr(g.mine ? ['Rock', 'Paper', 'Scissors'][g.mine - 1] : 'No move')}
              </Text>
            </View>
          )}
          {kind === 'bout' ? (
            <Bout
              key={flight + g.phase}
              watching={!!watching}
              playing={replay}
              g={g}
              send={send}
              busy={busy || offline}
              finish={() => finish(flight)}
            />
          ) : (
            kind !== 'rps' && (
              <Choices
                key={g.id + ':' + g.round + ':' + g.rev}
                g={g}
                odd={kind === 'oddEven'}
                choose={(n) => void send('pick', n)}
                busy={busy || offline}
              />
            )
          )}
          {bout && done && !watching && (
            <View style={{ backgroundColor: dark ? '#26122e' : '#441947' }}>
              <View
                style={{
                  backgroundColor: paper,
                  borderTopLeftRadius: 24,
                  borderTopRightRadius: 24,
                  paddingHorizontal: 17,
                  paddingVertical: 10,
                  gap: 7,
                }}
              >
                <View style={row}>
                  <Label
                    adjustsFontSizeToFit
                    numberOfLines={1}
                    style={{ ...text(29, ink), fontFamily: fonts.bold, flex: 1, textAlign: 'left' }}
                  >
                    {tr(result)}
                  </Label>
                  {g.replay && (
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => watch(replay + 1)}
                      style={{
                        borderRadius: 23,
                        backgroundColor: '#d2f044',
                        paddingHorizontal: 15,
                        paddingVertical: 12,
                        maxWidth: '50%',
                      }}
                    >
                      <Label
                        numberOfLines={1}
                        adjustsFontSizeToFit
                        style={{ ...text(15, '#25172e'), fontFamily: fonts.semibold }}
                      >
                        {tr('Watch replay')}
                      </Label>
                    </Pressable>
                  )}
                </View>
                <View style={row}>
                  <Label numberOfLines={2} style={{ ...text(12, ink), flex: 1, textAlign: 'left' }}>
                    {g.reason && reasons[g.reason] ? tr(reasons[g.reason]) + ' · ' : ''}
                    {tr('Profit')} {won ? '+' : ''}
                    {fmt(won ? g.stake : g.winner === null ? 0 : -g.stake)}
                  </Label>
                  <Pressable
                    accessibilityRole="button"
                    disabled={busy}
                    onPress={again}
                    hitSlop={6}
                    style={{ paddingVertical: 8 }}
                  >
                    <Label style={{ ...text(14, ink), fontFamily: fonts.semibold }}>
                      {tr(g.bot ? 'Play again' : 'Find a player')} →
                    </Label>
                  </Pressable>
                </View>
              </View>
            </View>
          )}
          {!bout && done && !watching && (
            <View style={{ gap: 6, paddingHorizontal: 14, paddingVertical: 8 }}>
              {g.reason && reasons[g.reason] && <Text style={text(13)}>{tr(reasons[g.reason])}</Text>}
              {actions}
              <View style={row}>
                {g.replay && (
                  <View style={{ flex: 1 }}>
                    {button(tr('Watch replay'), () => watch(replay + 1), false, true)}
                  </View>
                )}
                <View style={{ flex: 1 }}>{button(tr('Go back'), exit, false, true)}</View>
              </View>
            </View>
          )}
        </>
      )}
      {leave}
    </SafeAreaView>
  );
}
