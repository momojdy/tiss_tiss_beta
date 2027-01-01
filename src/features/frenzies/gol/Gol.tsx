import { useFrenziesTheme } from '../flow/useTheme';
import MissWarning, { missRule } from '../MissWarning';
import TurnClock from '../TurnClock';
import React, { useEffect, useState } from 'react';
import {
  View,
  Pressable,
  TextInput,
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  useWindowDimensions,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { FrenziesText as Text } from '../../../components/frenzies/FrenziesText';
import { MaterialIcons as Icon } from '../../../components/frenzies/FrenziesLineIcon';
import { fonts } from '../../../theme/frenziesFonts';
import { lifetimePoints } from '../../../services/koridoPractice';
import RpsLobby from '../rps/RpsLobby';
import { practiceStake } from '../rps/practice';
import { useFrenziesCopy } from '../useFrenziesCopy';
import { Stadium, Player } from './Art';
import { Pitch, coverage } from './Pitch';
import { useMatch, type Start, type Game } from './useMatch';

const pickSeconds = 15;
const lime = '#c1f348',
  green = '#061f19';
const row = {
  flexDirection: 'row',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: 6,
} as const;
const labelStyle = (fontSize = 14, color = '#fff') => ({
  fontFamily: fonts.medium,
  fontSize,
  color,
  textAlign: 'center' as const,
});
type Props = { onBack: () => void; onLive: () => void; onTournament: () => void };
function Button({
  label,
  onPress,
  disabled = false,
  quiet = false,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  quiet?: boolean;
}) {
  const { dark } = useFrenziesTheme();
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        backgroundColor: quiet ? 'transparent' : lime,
        borderRadius: 24,
        minHeight: quiet ? 34 : 44,
        paddingHorizontal: 12,
        justifyContent: 'center',
        opacity: disabled ? 0.56 : pressed ? 0.75 : 1,
      })}
    >
      <Text style={labelStyle(15, quiet && dark ? 'white' : green)}>{label}</Text>
    </Pressable>
  );
}
function Name({ g, side, amber }: { g: Game; side: number; amber: boolean }) {
  const { tr } = useFrenziesCopy();
  const p = g.people?.[side];
  const mine = g.side === side;
  return (
    <View style={{ ...row, flex: 1, flexDirection: mine ? 'row' : 'row-reverse' }}>
      {p?.avatar ? (
        <Image source={{ uri: p.avatar }} style={{ width: 25, height: 25, borderRadius: 13 }} />
      ) : (
        <View
          style={{
            width: 22,
            height: 22,
            borderRadius: 11,
            backgroundColor: amber ? '#ffb230' : '#2157bc',
            alignItems: 'center',
            justifyContent: 'center',
          }}
        >
          <Icon name="person" color="#fff" size={16} />
        </View>
      )}
      <Text numberOfLines={1} style={{ ...labelStyle(), flex: 1, textAlign: mine ? 'left' : 'right' }}>
        {p?.name || tr(mine ? 'You' : g.bot ? 'Computer' : 'Opponent')}
      </Text>
    </View>
  );
}
export default function Gol(props: Props) {
  const { dark } = useFrenziesTheme();
  const page = dark ? green : '#f5faf3';
  const panel = dark ? '#092c24f5' : '#fffffff5';
  const muted = dark ? '#cce0d6' : '#406055';
  const type = (size = 14, color = dark ? '#fff' : green) => labelStyle(size, color);
  const { tr, number } = useFrenziesCopy();
  const { state, game: g, seconds, busy, offline, problem, send } = useMatch();
  const [points, setPoints] = useState<number | null>(null);
  const [start, setup] = useState<Start | null>(null);
  const [amber, kit] = useState(false);
  const [amount, input] = useState('1');
  const [pick, select] = useState<{ key: string; zone: number }>();
  const [peek, inspect] = useState<{ key: string; index: number }>();
  const [review, watch] = useState<number | null>(null);
  const [leave, ask] = useState(false);
  const [size, measure] = useState({ width: 0, height: 0 });
  const { height, width } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const stake = practiceStake(amount);
  const balance = state?.balance ?? 0;
  const money = (n: number) => number(n / 100, 2);
  const ended = g?.phase === 'finished' || g?.phase === 'cancelled';
  const history = g?.history ?? [];
  const key = (g?.id ?? '') + '-' + g?.ply;
  const [done, finish] = useState('');
  const [notice, announce] = useState('');
  const auto =
    !!g &&
    g.phase !== 'cancelled' &&
    history.length > 0 &&
    !g.retry &&
    g.reason !== 'resign' && g.reason !== 'timeout' &&
    key !== done;
  const index = auto ? history.length - 1 : review;
  const round = index == null ? undefined : history[index];
  const past = !ended && !round && peek?.key === key ? history[peek.index] : undefined;
  const slow = ended || review != null;
  const pendingReplay = auto && notice !== key + '-' + index;
  const shownHistory = pendingReplay ? history.slice(0, -1) : history;
  const score = (side: number) => shownHistory.filter((r) => r.point === side).length;
  const timeout = round?.shot == null || round?.defense == null;
  const shoot = (round?.striker ?? g?.turn) === g?.side;
  const choice = g?.mine ?? (pick?.key === key ? pick.zone : null);
  const blocked = !!(
    busy ||
    offline ||
    g?.mine != null ||
    seconds <= 0 ||
    seconds > pickSeconds ||
    ended ||
    round
  );
  useEffect(() => {
    void lifetimePoints()
      .then(setPoints)
      .catch(() => {});
  }, []);
  useEffect(() => {
    if (index == null) return;
    const a = setTimeout(() => announce(key + '-' + index), timeout ? 0 : slow ? 2000 : 1300);
    const b = setTimeout(
      () => {
        finish(key);
        watch(null);
        announce('');
      },
      slow ? 3700 : 2580,
    );
    return () => {
      clearTimeout(a);
      clearTimeout(b);
    };
  }, [key, index, slow, timeout]);
  const back = () => {
    if (leave) ask(false);
    else if (review != null) watch(null);
    else if (!g) setup(null);
    else if (ended) {
      ask(false);
      void send('ack');
    } else if (g.phase === 'waiting') void send('cancel');
    else ask(true);
  };
  const credits = (n: number) => (
    <View
      style={{
        ...row,
        paddingVertical: 6,
        paddingHorizontal: 10,
        backgroundColor: g ? page : panel,
        borderRadius: 14,
      }}
    >
      {['Your stake', 'Winner gets', 'Practice credits'].map((label, i) => (
        <View key={label} style={{ flex: 1 }}>
          <Text numberOfLines={1} adjustsFontSizeToFit style={type(11, muted)}>
            {tr(label)}
          </Text>
          <Text style={type(15)}>
            {money(
              [
                n,
                n * 2,
                pendingReplay && ended && g?.winner === g?.side ? balance - 2 * n : balance,
              ][i],
            )}
          </Text>
        </View>
      ))}
    </View>
  );
  const retry = offline && (
    <Button
      label={tr(
        problem === 'unavailable'
          ? 'Practice unavailable. Tap to retry.'
          : 'Connection failed. Tap to retry.',
      )}
      onPress={() => void send('sync')}
    />
  );
  if (!start && !g)
    return (
      <View style={{ flex: 1 }}>
        <RpsLobby
          {...props}
          golArt={<Stadium poster />}
          points={points}
          pending={busy || !state || offline}
          creditsUnavailable={!state || offline}
          credits={balance / 100}
          onPlay={() => setup('computer')}
          onPlayers={() => setup('pair')}
          onAdd={() => void send('refill')}
        />
        {retry && (
          <View
            style={{
              paddingHorizontal: 16,
              paddingBottom: Platform.OS === 'android' ? 10 : Math.max(10, bottom + 6),
            }}
          >
            {retry}
          </View>
        )}
      </View>
    );
  const again = async () => {
    ask(false);
    if (!g) return;
    const next = await send('ack');
    if (next && !next.game) {
      input(String(g.stake / 100));
      setup(g.bot ? 'computer' : 'pair');
    }
  };
  const w = size.width,
    h = size.height;
  const message =
    round?.shot == null || round.defense == null
      ? 'Time expired'
      : round.striker === round.point
        ? 'Goal!'
        : 'Saved!';
  return (
    // KeyboardAvoidingView writes paddingBottom on iOS. Keep the system inset
    // outside it. Android already gets this inset in App.tsx.
    <View
      style={{
        flex: 1,
        paddingTop: Math.max(6, top),
        paddingBottom: Platform.OS === 'android' ? 10 : Math.max(10, bottom + 6),
        backgroundColor: page,
      }}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' && !g ? 'padding' : undefined}
        style={{ flex: 1, width: '100%', maxWidth: 550, alignSelf: 'center' }}
      >
        <View style={{ ...row, height: 46, paddingHorizontal: 14 }}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={tr('Back')}
            hitSlop={12}
            onPress={back}
          >
            <Icon name="chevron-left" size={26} color={dark ? "#fff" : green} />
          </Pressable>
          <Text style={{ ...type(19), flex: 1, textAlign: 'left' }}>Gòl Gòl</Text>
          <Text
            style={{
              ...type(11, green),
              backgroundColor: lime,
              borderRadius: 16,
              paddingHorizontal: 10,
              paddingVertical: 4,
            }}
          >
            {tr('PRACTICE')}
          </Text>
        </View>
        {retry}
        {!g && start ? (
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{
              flexGrow: 1,
              justifyContent: 'space-evenly',
              padding: 16,
              gap: 9,
            }}
          >
            <Stadium />
            <Text style={type(19)}>{tr('Choose your jersey')}</Text>
            <View style={{ ...row, justifyContent: 'center' }}>
              {[false, true].map((v) => (
                <Pressable
                  key={String(v)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: v === amber }}
                  onPress={() => kit(v)}
                  style={{
                    alignItems: 'center',
                    padding: 8,
                    borderRadius: 18,
                    backgroundColor: v === amber ? '#164432ed' : '#051820d9',
                  }}
                >
                  <Player amber={v} size={Math.min(141, height * 0.18, (width - 74) / 2)} />
                  <Text
                    style={{
                      ...type(13, v === amber ? green : undefined),
                      backgroundColor: v === amber ? lime : panel,
                      paddingHorizontal: 15,
                      paddingVertical: 5,
                      borderRadius: 16,
                    }}
                  >
                    {tr(v ? 'Amber' : 'Blue')}
                  </Text>
                </Pressable>
              ))}
            </View>
            <View style={{ backgroundColor: panel, padding: 14, borderRadius: 22, gap: 10 }}>
              <Text style={type(14)}>
                {tr('First to 3')} · {tr('{n}s per pick', { n: pickSeconds })}
              </Text>
              <Text style={type(12, muted)}>
                {tr(
                  'Miss a pick and your opponent scores. Two double timeouts refund both stakes.',
                )} {tr(missRule)}
              </Text>
              <View style={row}>
                <Text style={type()}>{tr('Your stake')}</Text>
                <TextInput
                  accessibilityLabel={tr('Your stake')}
                  value={amount}
                  onChangeText={input}
                  keyboardType="decimal-pad"
                  maxLength={7}
                  style={{
                    ...type(18),
                    backgroundColor: dark ? '#21463e' : '#e3efe6',
                    borderRadius: 13,
                    width: 96,
                    height: 42,
                  }}
                />
                {[1, 2, 5].map((n) => (
                  <Pressable key={n} onPress={() => input(String(n))} style={{ padding: 9 }}>
                    <Text style={type(16, dark ? lime : '#306619')}>{n}</Text>
                  </Pressable>
                ))}
              </View>
              {credits(stake)}
              {stake > balance && (
                <Text style={type(13, dark ? '#ffcb81' : '#923307')}>{tr('Insufficient practice credits')}</Text>
              )}
              {stake > balance && balance < 100000 && (
                <Button
                  quiet
                  label={tr('Add practice credits')}
                  disabled={busy}
                  onPress={() => void send('refill')}
                />
              )}
              <Button
                label={tr(start === 'pair' ? 'Find a player' : 'Confirm and play')}
                disabled={busy || offline || !stake || stake > balance}
                onPress={async () => {
                  const next = await send(start, stake);
                  if (next?.game) setup(null);
                }}
              />
              <Text style={type(12, muted)}>{tr('Practice credits have no cash value.')}</Text>
            </View>
          </ScrollView>
        ) : (
          g && (
            <>
              {credits(g.stake)}
              <MissWarning game={g} submitted={g.mine != null} />
              <View
                style={{ flex: 1, overflow: 'hidden' }}
                onLayout={(e) => measure(e.nativeEvent.layout)}
              >
                <Stadium />
                <View
                  style={{
                    ...row,
                    paddingHorizontal: 12,
                    marginHorizontal: 12,
                    marginVertical: 5,
                    borderRadius: 22,
                    height: 39,
                    backgroundColor: '#031b23de',
                  }}
                >
                  <Name g={g} side={g.side} amber={amber} />
                  <Text style={{ ...labelStyle(20), minWidth: 65 }}>
                    {score(g.side)} – {score(3 - g.side)}
                  </Text>
                  <Name g={g} side={3 - g.side} amber={!amber} />
                </View>
                <View
                  style={{
                    ...row,
                    justifyContent: 'center',
                    alignSelf: 'center',
                    backgroundColor: '#031b23de',
                    paddingLeft: 12,
                    paddingRight: 4,
                    borderRadius: 18,
                    minHeight: 30,
                  }}
                >
                  <Text style={labelStyle(13)}>
                    {round
                      ? tr('Shot replay')
                      : ended
                        ? tr('First to 3')
                        : g.phase === 'waiting'
                          ? tr('Finding a player')
                          : tr('Round {n}', { n: history.length + 1 })}
                  </Text>
                  {!ended && !round && (
                    seconds > pickSeconds && g.phase === 'playing' ? (
                      <Text style={labelStyle(16)}>…</Text>
                    ) : (
                      <TurnClock seconds={seconds} active={g.phase === 'playing' && g.mine == null} />
                    )
                  )}
                  {round && notice === key + '-' + index && (
                    <Text
                      style={{
                        ...type(19),
                        backgroundColor: panel,
                        paddingHorizontal: 12,
                        borderRadius: 12,
                      }}
                    >
                      {tr(message)}
                    </Text>
                  )}
                </View>
                {w > 0 && g.phase !== 'waiting' && (
                  <Pitch
                    key={key + '-' + index}
                    w={w}
                    h={h}
                    amber={amber}
                    shoot={shoot}
                    round={round}
                    slow={slow}
                    choice={choice}
                    locked={blocked}
                    choose={(zone) => select({ key, zone })}
                  />
                )}
              </View>
              <View style={{ paddingHorizontal: 16, gap: 7, paddingTop: 3 }}>
                {leave && !ended ? (
                  <>
                    <Button
                      label={tr('Resign')}
                      disabled={busy}
                      onPress={() => {
                        ask(false);
                        void send('resign');
                      }}
                    />
                    <Button quiet label={tr('Cancel')} onPress={() => ask(false)} />
                  </>
                ) : g.phase === 'waiting' ? (
                  <>
                    <Text style={type(13)}>
                      {tr('Your stake returns if no one joins within 60 seconds.')}
                    </Text>
                    <Button label={tr('Cancel')} onPress={back} />
                  </>
                ) : round ? (
                  <Text style={{ ...type(15), paddingVertical: 16 }}>
                    {tr(
                      notice !== key + '-' + index
                        ? 'Shot replay'
                        : round.point === g.side
                          ? 'You won this round'
                          : 'Opponent won this round',
                    )}
                  </Text>
                ) : ended ? (
                  <>
                    <Text style={type(19)}>
                      {tr(
                        g.phase === 'cancelled'
                          ? 'Stakes returned'
                          : g.winner === g.side
                            ? 'You win'
                            : 'You lost',
                      )}
                      {g.reason === 'resign' ? ' · ' + tr('Resignation') : g.reason === 'timeout' ? ' · ' + tr('Time expired') : ''}
                    </Text>
                    <Button disabled={busy} label={tr('Play again')} onPress={again} />
                    <Button quiet label={tr('Back to practice')} onPress={back} />
                  </>
                ) : (
                  <>
                    {past ? (
                      <Pressable
                        accessibilityRole="button"
                        onPress={() => inspect(undefined)}
                        style={{ ...row, justifyContent: 'center' }}
                      >
                        <Text style={type(13)}>
                          {tr('Round {n}', { n: (peek?.index ?? 0) + 1 })} ·{' '}
                          {tr(
                            past.shot == null || past.defense == null
                              ? 'Time expired'
                              : past.point === past.striker
                                ? 'Goal!'
                                : 'Saved!',
                          )}
                        </Text>
                        <View style={{ width: 60, flexDirection: 'row', flexWrap: 'wrap' }}>
                          {coverage.map((_, i) => (
                            <View
                              key={i}
                              style={{
                                width: 20,
                                height: 14,
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderWidth: 0.5,
                                borderColor: '#fff',
                                backgroundColor:
                                  past.defense != null && coverage[past.defense].includes(i)
                                    ? '#689526'
                                    : '#123621',
                              }}
                            >
                              {past.shot === i && (
                                <View
                                  style={{
                                    width: 8,
                                    height: 8,
                                    borderRadius: 4,
                                    backgroundColor: '#fff',
                                  }}
                                />
                              )}
                            </View>
                          ))}
                        </View>
                        <Text style={type()}>×</Text>
                      </Pressable>
                    ) : (
                      <Text style={type(14)}>
                        {tr(
                          g.mine != null
                            ? 'Waiting for opponent'
                            : shoot
                              ? 'You are the striker'
                              : 'You are the goalkeeper',
                        )}
                      </Text>
                    )}
                    <Button
                      label={tr(shoot ? 'Confirm shot' : 'Confirm defense')}
                      disabled={blocked || choice == null}
                      onPress={() => {
                        if (choice != null) void send('pick', choice);
                      }}
                    />
                  </>
                )}
                {shownHistory.length > 0 && (
                  <View style={{ ...row, justifyContent: 'center', height: 36 }}>
                    <Text
                      numberOfLines={1}
                      adjustsFontSizeToFit
                      style={{ ...type(12, muted), flexShrink: 1 }}
                    >
                      {tr('Round history')}
                    </Text>
                    {shownHistory.map((r, i) => (
                      <Pressable
                        key={i}
                        disabled={!!round}
                        accessibilityLabel={tr('Round {n}', { n: i + 1 })}
                        onPress={() =>
                          ended
                            ? watch(i)
                            : inspect(
                                peek?.index === i && peek.key === key
                                  ? undefined
                                  : { key, index: i },
                              )
                        }
                        style={{
                          width: 30,
                          height: 30,
                          borderRadius: 15,
                          justifyContent: 'center',
                          backgroundColor: r.point === g.side ? lime : '#ffb777',
                        }}
                      >
                        <Text style={type(13, green)}>{i + 1}</Text>
                      </Pressable>
                    ))}
                  </View>
                )}
              </View>
            </>
          )
        )}
      </KeyboardAvoidingView>
    </View>
  );
}
