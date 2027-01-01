import RpsLobby from '../rps/RpsLobby';
import { lifetimePoints } from '../../../services/koridoPractice';
import React, { useEffect, useState } from 'react';
import {
  View,
  Pressable,
  Text,
  ActivityIndicator,
  BackHandler,
  useWindowDimensions,
  Modal,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useFrenziesCopy } from '../useFrenziesCopy';
import { fonts } from '../../../theme/frenziesFonts';
import { Art, Avatar, Back, tableRatio } from './Art';
import { useGame, type Game } from './useGame';

const ink = '#22062f',
  lime = '#c9f24b',
  purple = '#db92fa',
  gold = '#ffbd12';
const row = { flexDirection: 'row', alignItems: 'center', gap: 8 } as const;
const center = { justifyContent: 'center', alignItems: 'center' } as const;
function Label({
  children,
  size = 14,
  color = 'white',
  strong = false,
}: {
  children: React.ReactNode;
  size?: number;
  color?: string;
  strong?: boolean;
}) {
  return (
    <Text
      adjustsFontSizeToFit
      numberOfLines={1}
      style={{
        color,
        fontSize: size,
        fontFamily: strong ? fonts.medium : fonts.regular,
        textAlign: 'center',
        flexShrink: 1,
      }}
    >
      {children}
    </Text>
  );
}
function Face({ value, size, enemy = false }: { value: number; size: number; enemy?: boolean }) {
  const dot = size * 0.19;
  return (
    <View style={[center, { gap: 3 }]}>
      <Label strong color={ink} size={size}>
        {value}
      </Label>
      <View style={{ ...row, gap: dot * 0.4 }}>
        {Array.from({ length: value }, (_, i) => (
          <View
            key={i}
            style={{
              width: dot,
              height: dot,
              borderRadius: dot,
              backgroundColor: enemy ? '#e79900' : '#8200c4',
            }}
          />
        ))}
      </View>
    </View>
  );
}
function Player({ g, self, compact }: { g: Game; self: boolean; compact: boolean }) {
  const { tr } = useFrenziesCopy();
  const index = self ? g.side - 1 : 2 - g.side;
  const tint = index === 0 ? purple : gold;
  return (
    <View
      style={{
        ...row,
        marginHorizontal: 6,
        paddingHorizontal: 10,
        height: compact ? 40 : 51,
        backgroundColor: '#ffffff0d',
        borderRadius: 16,
      }}
    >
      <Avatar self={self} />
      <Label strong size={15}>
        {tr(self ? 'You' : g.bot ? 'Computer' : 'Opponent')}
      </Label>
      <View
        style={{
          borderRadius: 16,
          paddingHorizontal: 10,
          paddingVertical: 3,
          backgroundColor: tint,
        }}
      >
        <Label strong color={ink} size={12}>
          {tr(index === 0 ? 'ODD' : 'EVEN')}
        </Label>
      </View>
      <View style={{ flex: 1 }} />
      {[1, 2, 3].map((i) => (
        <View
          key={i}
          style={{
            width: 10,
            height: 10,
            borderRadius: 10,
            borderWidth: 0,
            borderColor: g.score[index] >= i ? tint : '#baa5c8',
            backgroundColor: g.score[index] >= i ? tint : '#ffffff30',
          }}
        />
      ))}
    </View>
  );
}
export function Court({ g, value }: { g: Game; value: number | null }) {
  const { tr } = useFrenziesCopy();
  const [h, height] = useState(280);
  const size = Math.min(39, h * 0.14);
  const sum = g.other && g.mine ? g.other + g.mine : null;
  return (
    <View
      onLayout={(e) => height(e.nativeEvent.layout.height)}
      style={{
        flex: 1,
        alignSelf: 'center',
        width: '100%',
        maxWidth: h * tableRatio,
        overflow: 'hidden',
        borderRadius: 22,
        ...center,
      }}
    >
      <View
        style={{
          width: h * tableRatio,
          height: '100%',
          borderRadius: 24,
          overflow: 'hidden',
          ...center,
        }}
      >
        <Art />
        <View
          style={{
            position: 'absolute',
            top: '9.4%',
            left: '37.4%',
            width: '26%',
            height: '30.6%',
            ...center,
          }}
        >
          {g.other ? <Face value={g.other} size={size} enemy /> : <Back />}
        </View>
        <View
          style={{
            position: 'absolute',
            top: '59.9%',
            left: '37.4%',
            width: '26%',
            height: '30.6%',
            ...center,
          }}
        >
          {value ? (
            <Face value={value} size={size} />
          ) : (
            <Label strong color={ink} size={size}>
              ?
            </Label>
          )}
        </View>
        {sum ? (
          <View style={center}>
            <View
              style={{
                backgroundColor: ink,

                paddingHorizontal: 22,
                borderRadius: 18,
              }}
            >
              <Label strong size={Math.min(26, h * 0.084)}>
                {g.other} + {g.mine} = {sum}
              </Label>
            </View>
            <View
              style={{
                backgroundColor: sum % 2 ? purple : gold,
                paddingHorizontal: 12,
                borderRadius: 10,
              }}
            >
              <Label strong color={ink} size={Math.min(12, h * 0.05)}>
                {tr(sum % 2 ? 'ODD WINS' : 'EVEN WINS')}
              </Label>
            </View>
          </View>
        ) : g.reason ? (
          <View style={{ backgroundColor: ink, borderRadius: 15, padding: 7 }}>
            <Label>{tr(g.reason === 'leave' ? 'Resignation' : 'Time expired')}</Label>
          </View>
        ) : (
          <View
            style={{
              ...center,
              width: h * 0.164,
              height: h * 0.164,
              backgroundColor: ink,
              borderRadius: 60,
            }}
          >
            <Label strong size={Math.min(23, h * 0.075)}>
              {String(g.seconds).padStart(2, '0')}
            </Label>
          </View>
        )}
      </View>
    </View>
  );
}
export default function OddEven({
  onBack,
  onLive,
  onTournament,
}: {
  onBack: () => void;
  onLive: () => void;
  onTournament: () => void;
}) {
  const [points, setPoints] = useState<number | null>(null);
  useEffect(() => {
    void lifetimePoints()
      .then(setPoints)
      .catch(() => {});
  }, []);
  const { state, busy, offline, send } = useGame();
  const g = state?.game;
  const { tr } = useFrenziesCopy();
  const { height } = useWindowDimensions();
  const compact = height < 740;
  const [choice, pick] = useState<{ key: string; value: number }>();
  const [ask, confirm] = useState(false);
  const key = g?.id + '/' + g?.round;
  const selecting = g?.phase === 'pick';
  const value = g?.mine ?? (selecting && choice?.key === key ? choice.value : null);
  const done = g?.phase === 'finished' || g?.phase === 'cancelled';
  const active = g && !done && g.phase !== 'waiting';
  const exit = async () => {
    if (!g) {
      onBack();
      return;
    }
    await send(done ? 'ack' : 'leave');
  };
  useEffect(() => {
    const listener = BackHandler.addEventListener('hardwareBackPress', () => {
      if (active) confirm(true);
      else if (!busy) void exit();
      return true;
    });
    return () => listener.remove();
  });
  const button = (title: string, press: () => void, disabled = false, secondary = false) => (
    <Pressable
      accessibilityRole="button"
      disabled={busy || disabled}
      onPress={press}
      style={({ pressed }) => ({
        ...center,
        backgroundColor: secondary ? '#55286a' : lime,
        borderRadius: 24,
        minHeight: 44,
        paddingHorizontal: 14,
        opacity: pressed || disabled || busy ? 0.65 : 1,
      })}
    >
      <Label strong color={secondary ? 'white' : ink} size={14}>
        {title}
      </Label>
    </Pressable>
  );
  const win = g?.winner === g?.side;
  const roundWin =
    g && (g.other && g.mine ? (g.mine + g.other) % 2 === (g.side === 1 ? 1 : 0) : !!g.mine);
  if (state && !g && !offline)
    return (
      <RpsLobby
        oddEvenArt={<Art cover />}
        pending={busy}
        points={points}
        credits={0}
        onAdd={() => {}}
        onPlay={() => void send('computer')}
        onPlayers={() => void send('pair')}
        onBack={onBack}
        onLive={onLive}
        onTournament={onTournament}
      />
    );
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: '#1e022e' }}>
      <StatusBar style="light" />
      <View
        style={{
          flex: 1,
          alignSelf: 'center',
          width: '100%',
          maxWidth: 540,
          paddingHorizontal: 12,
          paddingBottom: 5,
          gap: compact ? 5 : 9,
        }}
      >
        <View style={{ ...row, minHeight: 44, paddingRight: 10 }}>
          <Pressable
            accessibilityLabel={tr('Go back')}
            disabled={busy}
            onPress={() => (active ? confirm(true) : void exit())}
            style={{ ...center, width: 44, height: 44 }}
          >
            <Label size={30}>‹</Label>
          </Pressable>
          <Label size={17} strong>
            Odd-even
          </Label>
          <View style={{ flex: 1 }} />
          <View
            style={{
              backgroundColor: lime,
              borderRadius: 15,
              paddingVertical: 4,
              paddingHorizontal: 10,
            }}
          >
            <Label strong size={12} color={ink}>
              {tr('PRACTICE')}
            </Label>
          </View>
        </View>
        {offline &&
          button(tr('Connection failed. Tap to retry.'), () => void send('sync'), false, true)}
        {!state ? (
          <ActivityIndicator color={lime} />
        ) : !g ? null : g.phase === 'waiting' || g.phase === 'cancelled' ? (
          <View style={{ flex: 1, ...center, gap: 18, padding: 18 }}>
            <View style={{ width: '48%', aspectRatio: 0.75, overflow: 'hidden', borderRadius: 20 }}>
              <Art cover portrait />
            </View>
            <Label>
              {g.phase === 'waiting'
                ? tr('Finding a player') + ' · ' + g.seconds
                : tr('Time expired')}
            </Label>
            {button(tr(g.phase === 'waiting' ? 'Cancel' : 'Go back'), () => void exit())}
          </View>
        ) : (
          <>
            <View
              style={{
                alignSelf: 'center',

                borderRadius: 14,
                paddingHorizontal: 16,
                paddingVertical: 2,
              }}
            >
              <Label size={12}>
                {tr('Round {n}', { n: g.round })} · {tr('First to 3')}
              </Label>
            </View>
            <Player g={g} self={false} compact={compact} />
            <Court g={g} value={value} />
            <Player g={g} self compact={compact} />
            <View style={{ paddingHorizontal: 15, gap: compact ? 5 : 10 }}>
              <View style={{ ...row, height: compact ? 48 : 65, justifyContent: 'center' }}>
                {selecting ? (
                  [1, 2, 3, 4].map((n) => (
                    <Pressable
                      key={n}
                      accessibilityRole="button"
                      accessibilityLabel={String(n)}
                      accessibilityState={{ selected: value === n }}
                      disabled={busy || !!g.mine}
                      onPress={() => pick({ key, value: n })}
                      style={{
                        ...center,
                        flex: 1,
                        height: '100%',
                        borderRadius: 12,
                        backgroundColor: value === n ? lime : '#fff6e9',
                        opacity: g.mine && value !== n ? 0.65 : 1,
                      }}
                    >
                      <Face value={n} size={compact ? 17 : 20} />
                    </Pressable>
                  ))
                ) : (
                  <Label size={14}>
                    {tr(
                      done
                        ? win
                          ? 'YOU WIN'
                          : 'YOU LOST'
                        : roundWin
                          ? 'You won this round'
                          : 'You lost the round.',
                    )}
                  </Label>
                )}
              </View>
              {selecting
                ? button(
                    g.mine
                      ? tr('Move locked')
                      : value
                        ? tr('Lock in {n}', { n: value })
                        : tr('Pick your number'),
                    () => void send('lock', value ?? undefined),
                    !value || !!g.mine || offline,
                  )
                : done
                  ? button(tr('Go back'), () => void exit())
                  : button(
                      tr(g.ready ? 'Waiting for opponent' : 'Next round'),
                      () => void send('next'),
                      g.ready || offline,
                    )}
              <View style={{ height: 16 }}>
                {selecting && (
                  <Label size={12}>
                    {tr(
                      g.side === 1 ? 'You win if the sum is odd.' : 'You win if the sum is even.',
                    )}
                  </Label>
                )}
              </View>
            </View>
          </>
        )}
      </View>
      <Modal
        visible={ask && !!active}
        animationType="fade"
        transparent
        onRequestClose={() => confirm(false)}
      >
        <View style={{ flex: 1, ...center, backgroundColor: '#100218bb' }}>
          <View
            style={{ backgroundColor: ink, width: '85%', padding: 22, borderRadius: 20, gap: 16 }}
          >
            <Label strong>{tr('Forfeit this match?')}</Label>
            {button(tr('Cancel'), () => confirm(false))}
            {button(
              tr('Resign'),
              () => {
                confirm(false);
                void exit();
              },
              false,
              true,
            )}
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
