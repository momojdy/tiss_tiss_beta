import { Portrait, useMatchPlayers } from '../../features/frenzies/MatchUI';
import TurnClock from '../../features/frenzies/TurnClock';
import { useFrenziesCopy } from '../../features/frenzies/useFrenziesCopy';
import { useFrenziesTheme } from '../../features/frenzies/flow/useTheme';
import { FrenziesText as Text, FrenziesTitle } from '../../components/frenzies/FrenziesText';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, ScrollView, StyleSheet, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialCommunityIcons, MaterialIcons } from '../../components/frenzies/FrenziesLineIcon';
import FrenziesHeader, { FrenziesPage } from '../../components/frenzies/FrenziesHeader';
import { colors, frenziesPalette } from '../../theme/frenziesTheme';
import { fonts } from '../../theme/frenziesFonts';

import ArenaBackground from '../../features/frenzies/rps/ArenaBackground';
import IllustratedHand, { MoveIcon } from '../../features/frenzies/rps/IllustratedHand';
import { beats, frameDelay, steps, type Move } from '../../features/frenzies/rps/motion';

type Result = 'win' | 'loss' | 'tie';
type Phase = 'choosing' | 'thinking' | 'revealing' | 'finished';

const MOVES: { id: Move; label: string }[] = [
  { id: 'rock', label: 'Rock' },
  { id: 'paper', label: 'Paper' },
  { id: 'scissors', label: 'Scissors' },
];

const labelOf = (m: Move | null) => m ? MOVES.find(x => x.id === m)!.label : 'No move';

const resultFor = (player: Move, opponent: Move): Result => {
  if (player === opponent) return 'tie';
  if ((player === 'rock' && opponent === 'scissors') || (player === 'paper' && opponent === 'rock') || (player === 'scissors' && opponent === 'paper')) return 'win';
  return 'loss';
};

const randomMove = (): Move => MOVES[Math.floor(Math.random() * MOVES.length)].id;

type Props = {
  onBack?: () => void;
  practiceCredits?: number;
  online?: {seconds:number; mine:number|null; other:number|null; pick:(id:number)=>void; retry:boolean; outcome?:(moves:React.ReactNode)=>React.ReactNode};
  awaitingStake?: boolean;
  simulation?: {
    computer?: boolean;
    name: string;
    summary: React.ReactNode;
    replay: React.ReactNode;
    onResult: (outcome: Result | 'forfeit', player: Move | null, cpu: Move) => void;
  };
};

export default function FrenziesRpsGameScreen({ onBack, practiceCredits, simulation, online, awaitingStake = false }: Props) {
  const players = useMatchPlayers();
  const { tr, number } = useFrenziesCopy();
  const { colors: theme, dark } = useFrenziesTheme();
  const s = dark ? darkStyles : lightStyles;
  const { width, height } = useWindowDimensions();
  const { top, bottom } = useSafeAreaInsets();
  const available = height - top - bottom;
  const short = available < 760;
  const compactMatch = !!online && available < 680;
  const compactSetup = awaitingStake && available < 770;
  const zone = compactMatch ? Math.max(48, Math.min(104, (available - 452) / 2)) : awaitingStake ? Math.max(32, Math.min(82, (available - (compactSetup ? 580 : 672)) / 2)) : Math.max(96, Math.min(149, (available - (simulation ? 64 : 0) - (short ? 446 : 516)) / 2));
  const illustratedHeight = compactMatch ? Math.min(142, zone * 1.6) : awaitingStake ? Math.min(174, width * .425, zone * 1.4 + 56) : Math.min(206, (width - 36) * .57, zone * 1.36);
  const [animationRound, setAnimationRound] = useState(0);
  const [initialDeadline] = useState(() => Date.now() + 90_000);
  const deadline = useRef(initialDeadline);
  const [remaining, setSeconds] = useState(90);
  const seconds=online?.seconds??remaining;
  const [selected, setSelected] = useState<Move | null>(null);
  const [opponent, setOpponent] = useState<Move | null>(null);
  const [phase, setPhase] = useState<Phase>('choosing');
  const [result, setResult] = useState<Result | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [showOutcome, setShowOutcome] = useState(false);
  const [message, setMessage] = useState('Choose your move');
  const [pulse] = useState(() => new Animated.Value(0));
  const [count, setCount] = useState('');
  const [step, setStep] = useState(0);
  const activeMotion = useRef<Animated.CompositeAnimation | null>(null);
  const resetting = useRef(false);
  const lockedRef = useRef(false);
  const mountedRef = useRef(true);
  const timeoutsRef = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timeoutsRef.current.forEach(clearTimeout);
    timeoutsRef.current = [];
  }, []);

  useEffect(() => {
    mountedRef.current = true;
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(pulse, { toValue: .035, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
      Animated.timing(pulse, { toValue: 0, duration: 1000, easing: Easing.inOut(Easing.ease), useNativeDriver: true }),
    ]));
    activeMotion.current = loop;
    loop.start();
    return () => {
      mountedRef.current = false;
      activeMotion.current?.stop();
      activeMotion.current = null;
      clearTimers();
    };
  }, [clearTimers, pulse, animationRound]);

  useEffect(() => {
    if (online || awaitingStake || phase !== 'choosing') return;
    const tick = () => setSeconds(Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000)));
    const id = setInterval(tick, 250);
    return () => clearInterval(id);
  }, [phase, awaitingStake, online]);

  const finish = useCallback((player: Move | null, cpu: Move, forfeit = false) => {
    if (!mountedRef.current) return;
    const r: Result = forfeit ? 'loss' : resultFor(player!, cpu);
    simulation?.onResult(forfeit ? 'forfeit' : r, player, cpu);
    setResult(r);
    setPhase('finished');
    setMessage(forfeit ? 'Time expired — you forfeit the round' : r === 'win' ? 'You win' : r === 'loss' ? 'You lost' : 'Tie');
    const id = setTimeout(() => mountedRef.current && setShowOutcome(true), 700);
    timeoutsRef.current.push(id);
  }, [simulation]);

  const animateHands = useCallback((returning: boolean, done: () => void) => {
    activeMotion.current?.stop();
    pulse.setValue(0);
    // Advance one cell at a time. A delayed JS tick cannot skip the entire gesture.
    const advance = (index: number) => {
      if (!mountedRef.current) return;
      setStep(returning ? steps - index : index);
      if (index === steps) {
        done();
        return;
      }
      timeoutsRef.current.push(setTimeout(() => advance(index + 1), frameDelay));
    };
    const stroke = (toValue: number, duration: number) =>
      Animated.timing(pulse, { toValue, duration, easing: Easing.inOut(Easing.ease), useNativeDriver: true });

    const shake = (index: number) => {
      if (!mountedRef.current) return;
      if (index === beats.length) {
        setCount('');
        advance(0);
        return;
      }
      const { count, peak } = beats[index];
      setCount(count);
      const animation = Animated.sequence([stroke(-peak, 150), stroke(peak, 190), stroke(0, 120)]);
      activeMotion.current = animation;
      animation.start(({ finished }) => {
        if (finished && mountedRef.current) shake(index + 1);
      });
    };
    if (returning) advance(0);
    else shake(0);
  }, [pulse]);

  const startReveal = useCallback((player: Move | null, cpu: Move, forfeit = false) => {
    setPhase('revealing');
    animateHands(false, () => finish(player, cpu, forfeit));
  }, [animateHands, finish]);

  useEffect(() => {
    if (online) {
      if (online.mine && phase==='choosing') {
        setSelected(MOVES[online.mine-1].id);
        setPhase('thinking');
      }
      if (online.mine && online.other && !lockedRef.current) {
        lockedRef.current=true;
        const cpu=MOVES[online.other-1].id;
        setOpponent(cpu);
        startReveal(MOVES[online.mine-1].id,cpu);
      }
      return;
    }
    if (seconds !== 0 || phase !== 'choosing' || lockedRef.current) return;
    lockedRef.current = true;
    setTimedOut(true);
    const cpu = randomMove();
    setOpponent(cpu);
    startReveal(null, cpu, true);
  }, [seconds, phase, startReveal, online]);

  const choose = (move: Move) => {
    if (awaitingStake || phase !== 'choosing' || lockedRef.current) return;
    if (online) { if(!online.mine && seconds>0)online.pick(MOVES.findIndex(m=>m.id===move)+1);return; }
    if (Date.now() >= deadline.current) {
      setSeconds(0);
      return;
    }
    lockedRef.current = true;
    setSelected(move);
    setPhase('thinking');
    const delay = 850 + Math.floor(Math.random() * 850);
    const id = setTimeout(() => {
      if (!mountedRef.current) return;
      const cpu = randomMove();
      setOpponent(cpu);
      startReveal(move, cpu);
    }, delay);
    timeoutsRef.current.push(id);
  };

  const newRound = () => {
    resetting.current = false;
    setStep(0);
    clearTimers();
    pulse.stopAnimation();
    pulse.setValue(0);
    setAnimationRound(round => round + 1);
    lockedRef.current = false;
    deadline.current = Date.now() + 90_000;
    setSeconds(90);
    setSelected(null);
    setOpponent(null);
    setTimedOut(false);
    setResult(null);
    setShowOutcome(false);
    setPhase('choosing');
    setMessage('Choose your move');
  };

  const reset = () => {
    if (resetting.current) return;
    resetting.current = true;
    setShowOutcome(false);
    animateHands(true, newRound);
  };

  const movesResult = (
    <View style={s.movesResult}>
      <View style={[s.resultMove, online && { flex: 1, minWidth: 0 }]}><Text numberOfLines={1} style={s.resultLabel}>{players?.self.name ?? tr('YOU')}</Text>{selected && <IllustratedHand side="player" height={62} move={selected} />}<Text style={s.resultName}>{tr(labelOf(selected))}</Text></View>
      <Text style={s.resultVs}>VS</Text>
      <View style={[s.resultMove, online && { flex: 1, minWidth: 0 }]}><Text numberOfLines={1} style={s.resultLabel}>{simulation?.name ?? tr('COMPUTER')}</Text>{opponent && <IllustratedHand side="computer" height={62} move={opponent} />}<Text style={s.resultName}>{tr(labelOf(opponent))}</Text></View>
    </View>
  );
  const balance = practiceCredits === undefined ? tr('Virtual only') : tr('{n} virtual credits', { n: number(practiceCredits, 2) });

  return (
    <View style={s.safe} pointerEvents={awaitingStake ? "none" : "auto"} accessibilityElementsHidden={awaitingStake} importantForAccessibility={awaitingStake ? "no-hide-descendants" : "auto"}>
      <FrenziesPage
        header={<FrenziesHeader variant="game" title={online ? tr('Rock Paper Scissors') : "Frenzies"} onBack={onBack} showPoints={false} demo={!simulation || practiceCredits !== undefined} />}
        scrollEnabled={!online}
        contentStyle={[s.content, { flex: undefined, flexGrow: 1, paddingBottom: short ? 6 : 20 }, short && { paddingTop: 5 }, online && { paddingTop: 0, paddingBottom: Math.max(8, bottom) }]}
      >
        {!online && <View style={s.topRow}>
          <FrenziesTitle style={s.gameTitle}>{tr('Rock Paper Scissors')}</FrenziesTitle>
          <View style={s.virtualPill}><MaterialCommunityIcons name="gamepad-variant-outline" size={14} color={theme.textPrimary} /><Text style={s.virtualText}>{compactSetup ? simulation?.name : simulation && practiceCredits === undefined ? tr('Simulation') : balance}</Text></View>
        </View>}

        {simulation && <View style={online && { marginHorizontal: -18 }}>{simulation.summary}</View>}
        <View style={[s.arena,  short && { marginTop: 5, paddingVertical: 6 }]}>
          <ArenaBackground dark={dark} />
          {!compactSetup && <View style={s.playerRow}>
            <View style={s.identity}>
              <Portrait player={players?.other ?? { name: simulation?.name ?? tr('Computer'), computer: simulation?.computer ?? !simulation }} />
              <View style={{ marginLeft: 8, flexShrink: 1 }}>
                <Text numberOfLines={1} style={s.name}>{players?.other.name ?? simulation?.name ?? tr('Computer')}</Text>
                <Text style={s.sub}>{online && !simulation?.computer ? tr('Online practice') : simulation && !simulation.computer ? tr('Simulated opponent') : tr('Always chooses')}</Text></View></View>
            {!online && !awaitingStake && (phase === 'finished' ? (
              <View style={s.timer}><Text style={s.timerText}>{tr('DONE')}</Text></View>
            ) : (
              <TurnClock seconds={seconds} active={phase === 'choosing'} />
            ))}
          </View>}

          <View style={[s.handZone, { height: zone, zIndex: 1 }]}>
            <IllustratedHand side="computer" height={illustratedHeight} move={opponent} step={step} pulse={pulse} />
          </View>
          <View style={s.vs}>
            <View style={s.halo} />
            <View style={[s.vsCircle, compactMatch && { width: 34, height: 34 }]}><Text style={s.vsText}>{count || 'VS'}</Text></View>
          </View>
          <View style={[s.handZone, { height: zone, zIndex: 1 }]}>
            <IllustratedHand side="player" height={illustratedHeight} move={selected} step={step} pulse={pulse} />
          </View>

          {!compactSetup && <View style={s.playerIdentity}>
            <View style={s.playerLabels}>
              <Text numberOfLines={1} style={s.name}>{players?.self.name ?? tr('You')}</Text>
              <Text style={s.sub}>{selected ? tr('Move locked') : tr('Make your choice')}</Text>
            </View>
            <View style={{ marginLeft: 8 }}><Portrait player={players?.self ?? { name: tr('You') }} /></View>
          </View>}
        </View>

        {!awaitingStake && <>
        <View style={[s.choicesTitle, short && { marginTop: 12 }]}>
          <Text accessibilityLiveRegion="polite" style={s.chooseTitle}>
            {phase === 'thinking' ? simulation ? tr('Move locked') : tr('Waiting for the computer…') : phase === 'revealing' ? tr('Hands are revealing') : tr(message)}
          </Text>
        </View>
        <View style={[s.choices, compactMatch && { marginTop: 6 }]}>
          {MOVES.map(move => (
            <Pressable key={move.id} accessibilityRole="button" accessibilityLabel={tr(move.label)} accessibilityState={{ selected: selected === move.id, disabled: phase !== 'choosing' }} disabled={phase !== 'choosing'} onPress={() => choose(move.id)} style={({ pressed }) => [s.choice, short && { minHeight: compactMatch ? 72 : 92 }, selected === move.id && s.choiceSelected, pressed && phase === 'choosing' && s.choicePressed, phase !== 'choosing' && selected !== move.id && s.choiceDisabled]}>
              <MoveIcon move={move.id} />
              <Text style={[s.choiceText, selected === move.id && s.selectedText]}>{tr(move.label)}</Text>
            </Pressable>
          ))}
        </View>

        <View style={[s.note, compactMatch && { marginTop: 6 }]}><MaterialCommunityIcons name="clock-outline" size={16} color={theme.textSecondary} /><Text style={s.noteText}>{online ? tr('Same move? Replay for 60s with the same stake.') : simulation ? tr('Simulation only. No real money.') : tr('Free practice. No stake or payout.') + ' ' + tr('You have 90 seconds to choose. The computer always makes a move; if you time out, you lose by forfeit.')}</Text></View>
        </>}
      </FrenziesPage>

      {showOutcome && !online?.retry && (online?.outcome ? online.outcome(movesResult) : (
        <View style={s.overlay}>
          <ScrollView style={{ width: '100%', maxWidth: 360, maxHeight: '100%', flexGrow: 0, borderRadius: 24 }} contentContainerStyle={s.outcome}>
            <View style={[s.outcomeIcon, result === 'win' ? s.win : result === 'loss' ? s.loss : s.tie]}><MaterialIcons name={result === 'win' ? 'emoji-events' : result === 'loss' ? 'close' : 'remove'} size={29} color={colors.textPrimary} /></View>
            <Text style={s.outcomeTitle}>{result === 'win' ? tr('YOU WIN') : result === 'loss' ? tr('YOU LOST') : online ? tr('Stakes returned') : tr('TIE')}</Text>
            <Text style={s.outcomeSub}>{timedOut ? tr('You lost by forfeit.') : result === 'win' ? tr('You won the round.') : result === 'loss' ? tr('You lost the round.') : tr('It was a tie.')}</Text>
            {movesResult}
            {simulation ? simulation.replay : <>
            <Text style={s.outcomeSub}>{balance + ' · ' + tr('Free practice. No stake or payout.')}</Text>
            <Pressable onPress={reset} style={s.primary}><Text style={[s.primaryText, { color: colors.white }]}>{tr('Play again')}</Text></Pressable>
            </>}
            <Pressable onPress={onBack} style={s.secondary}><Text style={s.secondaryText}>{simulation && practiceCredits === undefined ? tr('Back') : tr('Back to practice')}</Text></Pressable>
          </ScrollView>
        </View>
      ))}
    </View>
  );
}

const lightStyles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.pageBg },
  content: { flex: 1, paddingHorizontal: 18, paddingTop: 14, paddingBottom: 20 },
  topRow: { minHeight: 32, gap: 8, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  gameTitle: { flex: 1, fontFamily: fonts.medium, fontSize: 16, letterSpacing: -.35, color: colors.textPrimary },
  virtualPill: { minHeight: 28, paddingHorizontal: 9, borderRadius: 14, backgroundColor: '#F2F6E9', flexDirection: 'row', alignItems: 'center' },
  virtualText: { fontFamily: fonts.medium, fontSize: 10, color: colors.textPrimary, marginLeft: 5 },
  arena: { marginTop: 14, borderRadius: 24, backgroundColor: '#EAF7DB', paddingHorizontal: 15, paddingVertical: 16, overflow: 'hidden' },
  playerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6 },
  identity: { flexShrink: 1, flexDirection: 'row', alignItems: 'center' },
  playerIdentity: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end' },
  playerLabels: { alignItems: 'flex-end', flexShrink: 1 },
  avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: '#FFFAF2', alignItems: 'center', justifyContent: 'center', marginRight: 9 },
  playerAvatar: { marginRight: 0, marginLeft: 9, backgroundColor: '#173A12' },
  avatarText: { fontFamily: fonts.bold, fontSize: 16, color: '#D7FF64' },
  name: { fontFamily: fonts.medium, fontSize: 14, color: colors.textPrimary },
  sub: { fontFamily: fonts.regular, fontSize: 11, color: '#525749', marginTop: 2 },
  timer: { minHeight: 35, minWidth: 73, paddingHorizontal: 10, borderRadius: 20, backgroundColor: '#FFFFFFDC', flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  timerText: { fontFamily: fonts.bold, fontSize: 16, fontVariant: ['tabular-nums'], color: colors.textPrimary },
  handZone: { alignItems: 'center', justifyContent: 'center' },
  vs: { alignItems: 'center', justifyContent: 'center', marginVertical: 1 },
  halo: { position: 'absolute', width: 98, height: 98, borderRadius: 49, backgroundColor: '#FFFFFF3A' },
  vsCircle: { width: 52, height: 52, borderRadius: 26, backgroundColor: '#173A12', alignItems: 'center', justifyContent: 'center' },
  vsText: { fontFamily: fonts.bold, fontSize: 26, letterSpacing: -1, transform: [{ skewX: '-10deg' }], color: '#D7FF64' },
  choicesTitle: { marginTop: 22, alignItems: 'center' },
  chooseTitle: { fontFamily: fonts.semibold, fontSize: 18, textAlign: 'center', color: colors.textPrimary },
  choices: { flexDirection: 'row', gap: 10, marginTop: 14 },
  choice: { flex: 1, minHeight: 106, borderRadius: 19, backgroundColor: '#F5F7F3', alignItems: 'center', justifyContent: 'center' },
  choiceSelected: { backgroundColor: '#D6F78B' },
  choicePressed: { backgroundColor: '#EBF6DA' },
  choiceDisabled: { opacity: 0.58 },
  choiceText: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textPrimary, textAlign: 'center', marginTop: 5 },
  selectedText: { color: colors.textPrimary },
  note: { marginTop: 17, flexDirection: 'row', alignItems: 'center' },
  noteText: { flex: 1, marginLeft: 8, fontFamily: fonts.regular, fontSize: 11, lineHeight: 16, color: colors.textSecondary },
  overlay: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(21,25,19,0.32)', alignItems: 'center', justifyContent: 'center', padding: 26, zIndex: 20 },
  outcome: { width: '100%', maxWidth: 360, borderRadius: 24, backgroundColor: colors.white, padding: 24, alignItems: 'center' },
  outcomeIcon: { width: 58, height: 58, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  win: { backgroundColor: '#B8754F' },
  loss: { backgroundColor: '#F6C8B5' },
  tie: { backgroundColor: '#E4E7EA' },
  outcomeTitle: { fontFamily: fonts.bold, fontSize: 25, color: colors.textPrimary, marginTop: 13 },
  outcomeSub: { fontFamily: fonts.regular, fontSize: 12, color: colors.textSecondary, marginTop: 6, textAlign: 'center' },
  movesResult: { width: '100%', marginTop: 18, padding: 13, borderRadius: 16, backgroundColor: '#F7F8F6', flexDirection: 'row', alignItems: 'center', justifyContent: 'space-around' },
  resultMove: { alignItems: 'center', minWidth: 90 },
  resultLabel: { fontFamily: fonts.semibold, fontSize: 10, color: colors.textSecondary },
  resultName: { fontFamily: fonts.semibold, fontSize: 10, color: colors.textPrimary, marginTop: 4 },
  resultVs: { fontFamily: fonts.bold, fontSize: 11, color: colors.textSecondary },
  primary: { width: '100%', height: 45, borderRadius: 13, backgroundColor: colors.gameCard.playBg, alignItems: 'center', justifyContent: 'center', marginTop: 18 },
  primaryText: { fontFamily: fonts.bold, fontSize: 12, color: colors.textPrimary },
  secondary: { width: '100%', height: 45, borderRadius: 13, backgroundColor: '#F4F6F2', alignItems: 'center', justifyContent: 'center', marginTop: 9 },
  secondaryText: { fontFamily: fonts.bold, fontSize: 12, color: colors.textPrimary },
});

const night = frenziesPalette(true);
const darkStyles = {
  ...lightStyles,
  safe: { ...lightStyles.safe, backgroundColor: night.pageBg },
  arena: { ...lightStyles.arena, backgroundColor: night.flow.surface },
  choice: { ...lightStyles.choice, backgroundColor: night.flow.surface, borderColor: night.flow.border },
  outcome: { ...lightStyles.outcome, backgroundColor: night.flow.surface },
  timer: { ...lightStyles.timer, backgroundColor: night.rankings.avatarBg },
  movesResult: { ...lightStyles.movesResult, backgroundColor: night.rankings.avatarBg },
  secondary: { ...lightStyles.secondary, backgroundColor: night.rankings.avatarBg },
  choicePressed: { ...lightStyles.choicePressed, backgroundColor: night.flow.selected },
  name: { ...lightStyles.name, color: night.textPrimary },
  timerText: { ...lightStyles.timerText, color: night.textPrimary },
  chooseTitle: { ...lightStyles.chooseTitle, color: night.textPrimary },
  choiceText: { ...lightStyles.choiceText, color: night.textPrimary },
  outcomeTitle: { ...lightStyles.outcomeTitle, color: night.textPrimary },
  resultName: { ...lightStyles.resultName, color: night.textPrimary },
  secondaryText: { ...lightStyles.secondaryText, color: night.textPrimary },
  gameTitle: { ...lightStyles.gameTitle, color: night.textPrimary },
  virtualPill: { ...lightStyles.virtualPill, backgroundColor: night.flow.surface },
  virtualText: { ...lightStyles.virtualText, color: night.textPrimary },
  halo: { ...lightStyles.halo, backgroundColor: '#FFFFFF12' },
  sub: { ...lightStyles.sub, color: '#DFE5D8' },
  noteText: { ...lightStyles.noteText, color: night.textSecondary },
  outcomeSub: { ...lightStyles.outcomeSub, color: night.textSecondary },
  resultLabel: { ...lightStyles.resultLabel, color: night.textSecondary },
  resultVs: { ...lightStyles.resultVs, color: night.textSecondary },
};
