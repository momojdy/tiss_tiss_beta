import MissWarning, { missRule } from '../MissWarning';
import React, { useEffect, useState } from 'react';
import {
  View,
  Modal,
  Pressable,
  TextInput,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons as Icon } from '../../../components/frenzies/FrenziesLineIcon';
import FrenziesHeader, { FrenziesPage } from '../../../components/frenzies/FrenziesHeader';
import { FrenziesText as Text } from '../../../components/frenzies/FrenziesText';
import { lifetimePoints } from '../../../services/koridoPractice';
import { fonts } from '../../../theme/frenziesFonts';
import { useFrenziesTheme } from '../flow/useTheme';
import { useFrenziesCopy } from '../useFrenziesCopy';
import RpsLobby from '../rps/RpsLobby';
import { practiceStake } from '../rps/practice';
import { useMatch, type Start } from './useMatch';
import { useReducedMotion } from '../korido/Rivaj';
import Arena from './Arena';
import { Palm } from './Lagoon';
import Svg from 'react-native-svg';
type Props = { onBack: () => void; onLive: () => void; onTournament: () => void };
const reasons = {
  gold: 'Golden Crystal',
  timeout: 'Time expired',
  score: 'Final score',
  limit: 'Time limit',
  resign: 'Resignation',
  speed: 'Fastest third hit',
  close: 'Too close to call',
};
const row = { flexDirection: 'row', alignItems: 'center', gap: 8 } as const;
const rules = 'Break 3 crystals first. A missed turn costs one shot.';
export default function Ricochet({ onBack, onLive, onTournament }: Props) {
  const { state, game: g, end, seconds, busy, send, offline } = useMatch();
  const [points, setPoints] = useState<number | null>(null);
  const [start, open] = useState<Start | null>(null);
  const [input, setInput] = useState('1');
  const [leave, ask] = useState(false);
  const [result, show] = useState(false);
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const { tr, number } = useFrenziesCopy();
  const { colors, dark } = useFrenziesTheme();
  const reduced = useReducedMotion();
  const playing = g && g.phase !== 'finished' && g.phase !== 'waiting',
    waiting = g?.phase === 'waiting',
    finished = g?.phase === 'finished';
  useEffect(() => {
    void lifetimePoints()
      .then(setPoints)
      .catch(() => {});
  }, []);
  // Reset local controls only when a server transition actually happens.
  const matchKey = g?.id + '/' + g?.phase;
  const [previous, setPrevious] = useState(matchKey);
  if (previous !== matchKey) {
    setPrevious(matchKey);
    if (g) open(null);
    ask(false);
    show(false);
  }
  useEffect(() => {
    if (!finished) return;
    const t = setTimeout(() => show(true), reduced ? 0 : 850);
    return () => clearTimeout(t);
  }, [finished, reduced]);
  const accent = dark ? '#c5f254' : '#173a12',
    surface = dark ? '#1b2a1f' : '#f4f6f2';
  const text = (fontSize = 14, color = colors.textPrimary) => ({
    fontFamily: fontSize < 13 ? fonts.regular : fonts.medium,
    fontSize,
    color,
  });
  const small = text(11, colors.textSecondary);
  const format = (n: number) => number(n / 100, 2);
  const amount = practiceStake(input),
    balance = state?.balance ?? 0;
  const valid = amount > 0 && amount <= balance && amount <= 100000;
  const size = Math.min(
    490,
    width - 32,
    Math.max(
      235,
      (height - Math.max(top + 4, 50) - Math.max(bottom, 12) - (g?.gold ? 325 : 285)) * 0.75,
    ),
  );
  const clock = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  const back = () => {
    if (waiting) void send('cancel');
    else if (playing && g.phase !== 'reveal') ask(true);
    else if (playing) return;
    else if (finished) void send('ack');
    else onBack();
  };
  const action = (
    label: string,
    press: () => void,
    active = true,
    disabled = false,
    id?: string,
    icon?: React.ComponentProps<typeof Icon>['name'],
  ) => {
    const tint = active ? (dark ? '#173a12' : '#fff') : colors.textPrimary;
    return (
      <Pressable
        testID={id}
        accessibilityRole="button"
        onPress={press}
        disabled={disabled || busy}
        style={({ pressed }) => [
          row,
          {
            justifyContent: 'center',
            flexGrow: 1,
            flexBasis: 0,
            minHeight: 46,
            padding: 7,
            borderRadius: 15,
            backgroundColor: active ? accent : surface,
            opacity: disabled ? 0.46 : pressed ? 0.7 : 1,
          },
        ]}
      >
        {icon && <Icon name={icon} size={18} color={tint} />}
        <Text style={[text(13, tint), { textAlign: 'center', flexShrink: 1 }]}>{tr(label)}</Text>
      </Pressable>
    );
  };
  const stat = (title: string, n: number) => (
    <View style={{ flex: 1, alignItems: 'center', gap: 3 }}>
      <Text style={[small, { textAlign: 'center' }]}>{tr(title)}</Text>
      <Text style={text()}>{format(n)}</Text>
    </View>
  );
  const replay = async () => {
    const next = await send('ack');
    if (next && !next.game && g) {
      setInput(String(g.stake / 100));
      open(g.bot ? 'computer' : 'pair');
    }
  };
  const title = (s: string) => <Text style={[text(19), { textAlign: 'center' }]}>{tr(s)}</Text>;
  const note = (s: string) => (
    <Text style={[text(13, colors.textSecondary), { textAlign: 'center', lineHeight: 19 }]}>
      {tr(s)}
    </Text>
  );
  const error = offline && (
    <Pressable onPress={() => void send('sync')} style={{ padding: 10, backgroundColor: surface }}>
      {note('Connection failed. Tap to retry.')}
    </Pressable>
  );
  const modal = !!start || waiting || leave || result;
  return (
    <View style={{ flex: 1, backgroundColor: colors.pageBg }}>
      {!modal && error}
      {!state ? (
        <View style={{ flex: 1, justifyContent: 'center', padding: 25, gap: 24 }}>
          <ActivityIndicator color={accent} />
          <View style={row}>{action('Go back', onBack, false)}</View>
        </View>
      ) : !g || waiting ? (
        <RpsLobby
          ricochet
          points={points}
          credits={balance / 100}
          onBack={onBack}
          onPlay={() => open('computer')}
          onPlayers={() => open('pair')}
          onAdd={() => void send('refill')}
          onLive={onLive}
          onTournament={onTournament}
        />
      ) : (
        <View style={{ flex: 1, backgroundColor: '#071d2a' }}>
          <View
            style={{ position: 'absolute', left: 0, right: 0, bottom: 0, height: 140 }}
            pointerEvents="none"
          >
            <Svg width="100%" height="100%" viewBox="0 0 390 140" preserveAspectRatio="none">
              <Palm x={-8} y={118} scale={0.82} />
              <Palm x={400} y={110} scale={-0.76} />
            </Svg>
          </View>
          <FrenziesPage
            scrollEnabled={false}
            header={
              <View>
                <FrenziesHeader
                  theme={{ ...colors, pageBg: '#071d2a', textPrimary: '#ffffff' }}
                  variant="game"
                  title="Ricochet"
                  demo
                  showPoints={false}
                  onBack={back}
                />
                <StatusBar style="light" />
              </View>
            }
            contentStyle={{
              paddingBottom: Math.max(bottom, 15),
              alignItems: 'center',
              flexGrow: 1,
              justifyContent: 'center',
            }}
          >
            <View
              style={[row, { width: size, minHeight: 48, backgroundColor: '#103443', borderRadius: 16 }]}
            >
              {[
                ['Your stake', g.stake],
                ['Winner gets', 2 * g.stake],
                ['Practice credits', balance],
              ].map(([key, n]) => (
                <View key={key} style={{ flex: 1, alignItems: 'center' }}>
                  <Text style={[text(11, '#dbf6e8'), { textAlign: 'center' }]}>{tr(String(key))}</Text>
                  <Text style={text(15, 'white')}>{format(Number(n))}</Text>
                </View>
              ))}
            </View>
            <MissWarning game={g} grace={g.phase === 'setup' && (g.round_no === 1 || g.gold)}
              submitted={g.phase === 'setup' ? g.ready[g.side - 1] : g.locked} />
            <Arena
              key={g.id + g.rev}
              g={g}
              end={end}
              busy={busy || offline}
              width={size}
              reduced={reduced}
              send={send}
            />
          </FrenziesPage>
        </View>
      )}
      {modal && (
        <Modal
          transparent
          animationType={reduced ? 'none' : 'fade'}
          onRequestClose={() => {
            if (start) open(null);
            else if (leave) ask(false);
            else if (!offline) back();
          }}
        >
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
            style={{ flex: 1, backgroundColor: '#06170e88' }}
          >
            <ScrollView
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={{
                flexGrow: 1,
                justifyContent: 'center',
                alignItems: 'center',
                padding: 19,
              }}
            >
              <View
                style={{
                  width: '100%',
                  maxWidth: 420,
                  borderRadius: 25,
                  backgroundColor: colors.pageBg,
                  padding: 20,
                  gap: 15,
                }}
              >
                {error}
                {start ? (
                  <>
                    {title('Choose your stake')}
                    {note(start === 'computer' ? 'Play against computer' : 'Match the same stake')}
                    <TextInput
                      accessibilityLabel={tr('Your stake')}
                      testID="stake"
                      value={input}
                      onChangeText={setInput}
                      keyboardType="decimal-pad"
                      maxLength={7}
                      selectTextOnFocus
                      style={[
                        text(26),
                        { backgroundColor: surface, textAlign: 'center', padding: 12, borderRadius: 14 },
                      ]}
                    />
                    <View style={row}>
                      {[1, 2, 5, 10].map((n) => (
                        <Pressable
                          key={n}
                          onPress={() => setInput(String(n))}
                          style={{ flex: 1, backgroundColor: surface, borderRadius: 13, padding: 9 }}
                        >
                          <Text style={[text(15, accent), { textAlign: 'center' }]}>{n}</Text>
                        </Pressable>
                      ))}
                    </View>
                    <View style={row}>
                      {stat('Practice credits', balance)}
                      {stat('Winner gets', valid ? 2 * amount : 0)}
                    </View>
                    {note(rules)}
                    {note(missRule)}
                    {amount > balance && note('Insufficient practice credits')}
                    <View style={row}>
                      {action('Cancel', () => open(null), false)}
                      {amount > balance && balance < 100000
                        ? action('Add practice credits', () => void send('refill'))
                        : action(
                            start === 'pair' ? 'Find a player' : 'Confirm and play',
                            () => void send(start, amount),
                            true,
                            !valid || offline,
                            'confirm',
                          )}
                    </View>
                  </>
                ) : waiting && g ? (
                  <>
                    {title('Finding a player')}
                    <ActivityIndicator color={accent} />
                    {title(clock)}
                    {note('Your stake returns if no one joins within 60 seconds.')}
                    <View style={row}>
                      {stat('Your stake', g.stake)}
                      {stat('Practice credits', balance)}
                    </View>
                    <View style={row}>{action('Cancel', back, false)}</View>
                  </>
                ) : finished && g ? (
                  <>
                    {title(
                      g.winner === 0 ? 'Stakes returned' : g.winner === g.side ? 'You win' : 'You lost',
                    )}
                    {g.reason && note(reasons[g.reason])}
                    {title(g.score[g.side - 1] + '  –  ' + g.score[2 - g.side])}
                    {(g.reason === 'speed' ||
                      g.reason === 'gold' ||
                      g.reason === 'limit' ||
                      g.reason === 'close') &&
                      [g.side - 1, 2 - g.side].map((i) => {
                        const t = (g.reason === 'limit' ? g.totals : g.last_times)[i];
                        return (
                          <Text key={i} style={text()}>
                            {tr(i === g.side - 1 ? 'You' : g.bot ? 'Computer' : 'Opponent')} ·{' '}
                            {t > 45000 || !t ? '—' : number(t / 1000, 3) + ' s'}
                          </Text>
                        );
                      })}
                    <View style={row}>
                      {stat('Profit', g.winner === 0 ? 0 : g.winner === g.side ? g.stake : -g.stake)}
                      {stat('Practice credits', balance)}
                    </View>
                    <View style={row}>
                      {action('Go back', back, false)}
                      {action(g.bot ? 'Play again' : 'Find a player', replay, true, false, 'again')}
                    </View>
                  </>
                ) : (
                  <>
                    {title('Forfeit this match?')}
                    {note(rules)}
                    {note(missRule)}
                    {title(clock)}
                    <View style={row}>
                      {action('Cancel', () => ask(false), false)}
                      {action('Resign', () => void send('resign'), true, false, 'resign')}
                    </View>
                  </>
                )}
              </View>
            </ScrollView>
          </KeyboardAvoidingView>
        </Modal>
      )}
    </View>
  );
}
