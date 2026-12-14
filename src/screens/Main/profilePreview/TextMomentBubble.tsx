import { useEffect, useRef } from 'react';
import { Animated, Easing, Platform, StyleSheet, Text, View } from 'react-native';
import { useReducedMotion } from '../../../shared/featurePalette/UnreadDot';

export function TextMomentBubble({ body, background, ink, compact = false }: {
  body: string; background: string; ink: string; compact?: boolean;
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
    <View style={[styles.bubble, compact && styles.compact, { backgroundColor: background }]}>
      <Text numberOfLines={compact ? 2 : undefined} style={[styles.text, compact && styles.compactText, { color: ink }]}>{body}</Text>
    </View>
    <View pointerEvents="none" style={[styles.tail, compact && styles.compactTail, { backgroundColor: background }]} />
  </Animated.View>;
}

const styles = StyleSheet.create({
  frame: { alignSelf: 'stretch', padding: 6, paddingBottom: 10 },
  compactFrame: { maxWidth: '100%', padding: 3, paddingBottom: 5 },
  bubble: { paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16 },
  compact: { paddingHorizontal: 6, paddingVertical: 5, borderRadius: 9 },
  text: { fontSize: 14, lineHeight: 20 },
  compactText: { fontSize: 10, lineHeight: 13 },
  tail: { position: 'absolute', left: 17, bottom: 6, width: 8, height: 8, transform: [{ rotate: '45deg' }] },
  compactTail: { left: 9, bottom: 3, width: 5, height: 5 },
});
