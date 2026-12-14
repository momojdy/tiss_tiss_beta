import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { GlassBubble } from '../../../shared/member/GlassBubble';
import { useReducedMotion } from '../../../shared/featurePalette/UnreadDot';

export function TextMomentBubble({ body, tint, dark, compact = false }: {
  body: string; tint: string; dark: boolean; compact?: boolean;
}) {
  const reduceMotion = useReducedMotion();
  const motion = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (reduceMotion) {
      motion.setValue(0);
      return;
    }
    const timing = (toValue: number, duration: number) =>
      Animated.timing(motion, { toValue, duration, easing: Easing.out(Easing.cubic), useNativeDriver: Platform.OS !== 'web', isInteraction: false });
    const entrance = Animated.sequence([timing(-1, 340), timing(0, 500)]);
    entrance.start();
    return () => { entrance.stop(); motion.setValue(0); };
  }, [motion, reduceMotion]);

  const translateY = motion.interpolate({ inputRange: [-1, 0], outputRange: [compact ? -3 : -6, 0] });
  return <Animated.View testID={compact ? 'moment-text-bubble-preview' : 'moment-text-bubble'}
    style={[styles.frame, compact && styles.compactFrame, { transform: [{ translateY }] }]}>
    <View style={[styles.bubble, compact && styles.compact]}>
      <GlassBubble tint={tint} dark={dark} compact={compact} />
      <Text numberOfLines={compact ? 2 : undefined} style={[styles.text, compact && styles.compactText, { color: tint }]}>{body}</Text>
    </View>
  </Animated.View>;
}

const styles = StyleSheet.create({
  frame: { alignSelf: 'stretch', padding: 6 },
  compactFrame: { maxWidth: '100%', padding: 3 },
  bubble: { paddingHorizontal: 14, paddingVertical: 11 },
  compact: { paddingHorizontal: 7, paddingVertical: 6 },
  text: { fontSize: 14, lineHeight: 20 },
  compactText: { fontSize: 10, lineHeight: 13 },
});
