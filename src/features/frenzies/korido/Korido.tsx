import { MatchResultLine, MatchAmounts, Portrait, usePlayers } from '../MatchUI';
import MissWarning, { missRule } from '../MissWarning';
import TurnClock from '../TurnClock';
import OpeningDraw from './OpeningDraw';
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
import Rivaj, { useReducedMotion } from './Rivaj';
import Board from './Board';
import { GestureDetector } from 'react-native-gesture-handler';
import { requireOptionalNativeModule } from 'expo';
import { orient, rotate, legalWall } from './walls';
import { useWallDrag } from './useWallDrag';

// Expo Go and some custom builds already include this native module.
// Metro must be able to bundle the game even when it is absent.
async function wallFeedback() {
  const haptics = requireOptionalNativeModule<{ impactAsync?: (style: 'light') => Promise<void> }>(
    'ExpoHaptics',
  );
  await haptics?.impactAsync?.('light');
}

type Props = { onBack: () => void; onLive: () => void; onTournament: () => void };
const reasons = {
  goal: 'Finish line reached',
  repeat: 'Third repetition',
  resign: 'Resignation',
  timeout: 'Time expired',
  blocked: 'No legal move',
};
const row = { flexDirection: 'row', alignItems: 'center', gap: 8 } as const;
const rules = '30s per move. A miss skips your turn. A third repetition loses.';
export default function Korido({ onBack, onLive, onTournament }: Props) {
  const { state, game: g, seconds, busy, send, offline } = useMatch();
  const [points, setPoints] = useState<number | null>(null);
  const [start, open] = useState<Start | null>(null);
  const [input, setInput] = useState('1');
  const [leave, ask] = useState(false);
  const [wall, preview] = useState<number | null>(null);
  const [result, show] = useState(false);
  const [rejected, warn] = useState(false);
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const { tr, number } = useFrenziesCopy();
  const { colors, dark } = useFrenziesTheme();
  const reduced = useReducedMotion();
  const players = usePlayers(g);
  const playing = g?.phase === 'playing',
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
    preview(null);
    ask(false);
    warn(false);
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
  const mine = playing && !g.draw && g.turn === g.side;
  const enabled = !!mine && !busy && !offline && seconds > 0;
  const compactCourt = height - top - bottom < 680;
  const warningSpace = g?.strikes?.some(n => n > 0) ? 40 : 0;
  const freeHeight = height - Math.max(50, top + 4) - 50 - Math.max(14, bottom);
  const controls = (compactCourt ? 96 : 114) + (g?.draw ? 50 : 94);
  const size = Math.floor(Math.min(width, 510,
    Math.max(145, (freeHeight - 48 - controls - warningSpace) / 1.23)));
  const select = React.useCallback((v: number) => {
    warn(false);
    preview(v);
  }, []);
  const canPlace = enabled && !!g?.stock[g.side - 1];
  const drag = useWallDrag(canPlace, wall, select);
  const candidate = drag.hover ?? wall;
  const invalid = !!(
    g &&
    candidate &&
    (!legalWall(g.pos, g.walls, orient(candidate, g.side)) || (rejected && drag.hover === null))
  );
  const clock = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  const back = () => {
    if (waiting) void send('cancel');
    else if (playing) ask(true);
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
  const player = (self: boolean) => {
    if (!g) return null;
    const stock = (
      <>
        {[1, 2, 3].map((n) => (
          <View
            key={n}
            style={{
              width: 5,
              height: 16,
              borderRadius: 2,
              backgroundColor: dark ? '#f4d191' : '#ffaf16',
              transform: [{ skewY: '-15deg' }],
            }}
          />
        ))}
        <Text style={text(13)}> {g.stock[self ? g.side - 1 : 2 - g.side]}</Text>
      </>
    );
    const active = playing && (g.draw ? (g.draw.mineValue!=null ? self===((g.draw.mineValue??0)>(g.draw.otherValue??0)) : self && g.draw.mine == null) : mine === self);
    const person = self ? players.self : players.other;
    return (
      <View style={[row, { height: compactCourt ? 48 : 57, paddingHorizontal: 18 }]}>
        <Portrait player={person} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text numberOfLines={1} style={text()}>{person.name}</Text>
          <Text style={small}>
            {g.draw ? tr(self && g.draw.mine == null ? 'Pick a card' : 'Opening draw') : active
              ? '● ' + tr(self ? 'Your turn' : 'Opponent’s turn')
              : tr(self ? 'Your pawn' : 'Opponent')}
          </Text>
        </View>
        {self ? (
          <GestureDetector gesture={drag.inventory} touchAction={canPlace ? 'none' : 'pan-y'}>
            <View
              testID="wall-stock"
              style={[row, { gap: 3, minWidth: 46, height: 46, justifyContent: 'center' }]}
            >
              <View pointerEvents="none" style={[row, { gap: 3 }]}>
                {stock}
              </View>
            </View>
          </GestureDetector>
        ) : (
          <View style={[row, { gap: 3 }]}>{stock}</View>
        )}
        {active && <TurnClock seconds={seconds} active={self} />}
      </View>
    );
  };
  const move = async (v: number) => {
    if (!enabled || (v >= 100 && (invalid || !canPlace || drag.hover !== null))) return;
    const next = await send('move', v);
    if (next && !next.issue) {
      preview(null);
      if (
        v >= 100 &&
        g &&
        next.game?.id === g.id &&
        next.game.walls.includes(v) &&
        !g.walls.includes(v)
      ) {
        void wallFeedback().catch(() => {});
      }
    }
    warn(next?.issue === 'illegal_wall');
  };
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
          korido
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
        <FrenziesPage
          scrollEnabled={false}
          header={<FrenziesHeader variant="game" title="Koridò" demo showPoints={false} onBack={back} />}
          contentStyle={{
            paddingBottom: Math.max(14, bottom),
            alignItems: 'center',
            flexGrow: 1,
            justifyContent: 'flex-start',
          }}
        >
          <MatchAmounts stake={g.stake} balance={balance} />
          <View style={{ width: '100%', maxWidth: 510, flexGrow: 1, justifyContent: 'center' }}>
            <MissWarning game={g} grace={!!g.draw} submitted={g.draw?.mine != null && g.draw.mineValue == null} />
            {player(false)}
            <View
              style={{ alignSelf: 'center', width: size, height: size * 1.23, alignItems: 'center', paddingTop: size * 0.27 }}
            >
              <Rivaj night={dark} bg={colors.pageBg} reduced={reduced} />
              {g.draw ? <OpeningDraw names={[players.self.name, players.other.name]} chooseOrder key={g.draw.attempt} draw={g.draw} width={size}
                bot={g.bot} dark={dark} reduced={reduced} disabled={busy || offline || seconds <= 0}
                choose={slot => void send('pick',slot)} /> : <Board
                game={g}
                size={size * 0.91}
                dark={dark}
                reduced={reduced}
                enabled={enabled}
                wall={candidate}
                drag={drag.board}
                gridRef={drag.gridRef}
                invalid={invalid}
                choose={(v) => {
                  warn(false);
                  if (v < 100) void move(v);
                  else preview(v);
                }}
              />}
            </View>
            {player(true)}
            {g.draw && (g.draw.mineValue??0)>(g.draw.otherValue??0) && <View style={row}>
              {action('Move first',()=>void send('order',1),true,offline)}
              {action('Move second',()=>void send('order',2),false,offline)}
            </View>}
            {!g.draw && <View style={{ paddingHorizontal: 17, gap: 10 }}>
              <View style={row}>
                {wall === null ? (
                  <>
                    {action('Move pawn', () => warn(false), true, !enabled, 'pawn', 'chess-pawn')}
                    {action(
                      'Place wall',
                      () => preview(0),
                      false,
                      !enabled || !g.stock[g.side - 1],
                      'wall',
                      'wall',
                    )}
                  </>
                ) : (
                  <>
                    {action(
                      'Cancel',
                      () => {
                        preview(null);
                        warn(false);
                      },
                      false,
                    )}
                    {action(
                      'Rotate',
                      () => {
                        warn(false);
                        preview(rotate(wall));
                      },
                      false,
                      !wall,
                      'rotate',
                    )}
                    {action(
                      'Place',
                      () => void move(orient(wall, g.side)),
                      true,
                      !wall || !canPlace || invalid || drag.hover !== null,
                      'place',
                    )}
                  </>
                )}
              </View>
              <Text style={[small, { textAlign: 'center' }]}>
                {tr(
                  invalid
                    ? 'Keep both paths open. Walls cannot cross or overlap.'
                    : wall !== null
                      ? 'Drag to adjust. Tap the wall to rotate.'
                      : mine && g.repeatLoss?.length
                        ? 'Red marks a third repetition. Moving there loses.'
                        : mine
                        ? canPlace
                          ? 'Reach the top row. Drag a wall from your supply.'
                          : 'Reach the top row to win.'
                        : 'Opponent’s turn',
                )}
              </Text>
            </View>}
          </View>
        </FrenziesPage>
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
                    {title(g.winner === g.side ? 'You win' : 'You lost')}
                    {g.reason && note(reasons[g.reason])}
                    <MatchResultLine game={g} balance={balance} />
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
