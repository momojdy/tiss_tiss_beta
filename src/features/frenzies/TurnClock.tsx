import React, { useEffect, useState } from 'react';
import { Animated, StyleSheet, Text } from 'react-native';
import { fonts } from '../../theme/frenziesFonts';
import { formatTime } from './flow/model';
import { useReducedMotion } from './korido/Rivaj';

type Props = { seconds: number; active?: boolean; compact?: boolean; testID?: string };

export default function TurnClock({ seconds, active = true, compact = false, testID = 'turn-clock' }: Props) {
  const reduced = useReducedMotion();
  const [pulse] = useState(() => new Animated.Value(0));
  const urgent = active && seconds <= 10;
  const blink = urgent && seconds > 0 && !reduced;

  const finalFive = blink && seconds <= 5;
  const scale = React.useMemo(
    () => pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.06] }),
    [pulse],
  );

  useEffect(() => {
    if (!blink) return;
    pulse.setValue(0);
    const fade = (toValue: number) =>
      Animated.timing(pulse, { toValue, duration: finalFive ? 250 : 500, useNativeDriver: true, isInteraction: false });
    const loop = Animated.loop(Animated.sequence([fade(1), fade(0)]));
    loop.start();
    return () => loop.stop();
  }, [blink, finalFive, pulse]);

  return (
    <Animated.View
      style={[
        styles.pill,
        compact && {minWidth: 66, paddingHorizontal: 5},
        { backgroundColor: urgent ? '#c4132c' : '#c9f24b' },
        finalFive && { transform: [{ scale }] },
      ]}
    >
      {blink && <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: '#760820', opacity: pulse }]} />}
      <Text testID={testID} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={compact ? 1.15 : 1.25}
        style={[styles.digits, compact && {fontSize: 18}, { color: urgent ? '#fff' : '#102610' }]}>
        {formatTime(seconds)}
      </Text>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pill: { minWidth: 76, minHeight: 35, borderRadius: 22, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center', paddingHorizontal: 10 },
  digits: { fontFamily: fonts.semibold, fontSize: 20, fontVariant: ['tabular-nums'] },
});
