import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Circle, G, Path } from 'react-native-svg';

export function useReducedMotion() {
  const [reduced, set] = useState(true);
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(set);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', set);
    return () => sub.remove();
  }, []);
  return reduced;
}

const fill = StyleSheet.absoluteFill;
const canvas = {
  width: '100%',
  height: '100%',
  viewBox: '0 0 390 480',
  preserveAspectRatio: 'none',
} as const;

export default React.memo(function Rivaj({
  night,
  bg,
  reduced,
}: {
  night: boolean;
  bg: string;
  reduced: boolean;
}) {
  const [wave] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (reduced) return;
    const beat = (toValue: number) =>
      Animated.timing(wave, {
        toValue,
        duration: 4400,
        easing: Easing.inOut(Easing.sin),
        useNativeDriver: true,
        isInteraction: false,
      });
    const motion = Animated.loop(Animated.sequence([beat(1), beat(0)]));
    motion.start();
    return () => motion.stop();
  }, [wave, reduced]);
  const drift = (a: number, b: number) => wave.interpolate({ inputRange: [0, 1], outputRange: [a, b] });
  return (
    <View style={[fill, { overflow: 'hidden' }]} pointerEvents="none">
      <LinearGradient
        style={fill}
        colors={
          night
            ? [bg, '#183546', '#315572', '#236471', '#174953', '#15443e', '#133831', bg]
            : [bg, '#ffefd4', '#ffd497', '#5cccc2', '#68dfd1', '#88e9dd', '#d1f6ed', bg]
        }
        locations={[0, 0.1, 0.19, 0.24, 0.4, 0.65, 0.85, 1]}
      />
      <Animated.View
        style={[
          fill,
          night ? { opacity: drift(0.45, 1) } : { transform: [{ translateX: drift(-12, 16) }] },
        ]}
      >
        <Svg {...canvas}>
          {night ? (
            Array.from({ length: 56 }, (_, i) => (
              <Circle
                key={i}
                cx={(i * 133.7) % 390}
                cy={((i * i * 11.4) % 62) + 11}
                r={0.45 + (i % 5) * 0.17}
                fill="#fff8c5"
              />
            ))
          ) : (
            <Path
              d="M131 32q8-3 14 4q4-9 13-8m80 9q6-4 11 2q4-7 11-6"
              fill="none"
              stroke="#905638"
              strokeWidth="1.9"
            />
          )}
        </Svg>
      </Animated.View>
      <View style={fill}>
        <Svg {...canvas}>
          <Circle
            cx="206"
            cy={night ? 56 : 67}
            r={night ? 32 : 41}
            fill="#fff1ae"
            opacity={night ? 0.09 : 0.6}
          />
          <Circle
            cx="206"
            cy={night ? 56 : 67}
            r={night ? 24 : 33}
            fill={night ? '#ecffcc' : '#fffdd7'}
          />
          {night && (
            <Path
              fill="#a8cda5"
              opacity=".5"
              d="M194 52a5 5 0 1 0 10 0a5 5 0 1 0-10 0M206 41a3 3 0 1 0 6 0a3 3 0 1 0-6 0"
            />
          )}
          <Path
            d="M0 78L82 46Q89 42 97 47L153 77L168 67L219 89L291 49Q302 44 311 53L390 88V150H0"
            fill={night ? '#264358' : '#87c6aa'}
          />
          <Path
            d="M0 56L97 91L128 71L208 103L278 70L301 77L368 46L390 66V145H0"
            fill={night ? '#133447' : '#3da18b'}
          />
          <Path d="M0 102Q120 94 220 99T390 93V160H0" fill={night ? '#236471' : '#5cccc2'} />
        </Svg>
      </View>
      <Animated.View
        style={[
          fill,
          {
            transform: [
              { rotate: wave.interpolate({ inputRange: [0, 1], outputRange: ['-1deg', '1deg'] }) },
            ],
          },
        ]}
      >
        <Svg {...canvas}>
          {['translate(-15 13) scale(.78)', 'translate(407 28) scale(-.71 .71)'].map((t) => (
            <G key={t} transform={t} fill={night ? '#092f30' : '#14766b'}>
              <Path d="M-7 190Q23 69 50 51Q12 73-17 190" />
              {[0, 43, 77, 120, 172, 207, 240].map((r) => (
                <Path
                  key={r}
                  transform={'translate(49 52) rotate(' + r + ')'}
                  d="M0 0Q22-42 72-14L55-15 56-11 40-15 42-9 30-13 32-8 22-10Z"
                />
              ))}
            </G>
          ))}
        </Svg>
      </Animated.View>
      <Animated.View style={[fill, { transform: [{ translateX: drift(-4, 4) }] }]}>
        <Svg {...canvas}>
          {Array.from({ length: 27 }, (_, i) => (
            <Path
              key={i}
              d={'M' + (i % 2 ? -6 : 370) + ' ' + (151 + i * 11) + 'q7 -3 14 0t16 0'}
              fill="none"
              stroke="#d4ffef"
              strokeWidth="1.5"
              opacity=".42"
            />
          ))}
          <Path d="M175 101h62m-55 4h46m-38 4h32" stroke="#fff9cf" opacity=".7" strokeWidth={1.6} />
        </Svg>
      </Animated.View>
    </View>
  );
});
