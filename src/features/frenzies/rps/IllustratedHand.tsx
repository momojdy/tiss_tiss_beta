import React from 'react';
import { Animated, View } from 'react-native';
import { Image } from 'expo-image';
import { frameFor, type Move, steps } from './motion';

const sheets = { player: require('./player.webp'), computer: require('./computer.webp') };

type Props = {
  side: keyof typeof sheets;
  height: number;
  move: Move | null;
  step?: number;
  pulse?: Animated.Value;
};

export default function IllustratedHand({ side, height, move, step = steps, pulse }: Props) {
  const top = side === 'computer';
  const frame = frameFor(move, step);
  const width = height * .8;
  // A cell includes 80 extra units of forearm so the pose can enter from the edge.
  const cellHeight = height * 1.32;
  const sign = top ? 1 : -1;
  // Keep the same native transform graph attached from idle through reveal.
  const pose = React.useMemo(() => {
    if (!pulse) return undefined;
    const angle = top ? 119 : -61;
    const inputRange = [-1, 1];
    return {
      position: 'absolute' as const,
      ...(top ? { left: -15 - width * .21 } : { right: -15 - width * .21 }),
      transform: [
        { translateX: pulse.interpolate({ inputRange, outputRange: [-.36 * sign * height, .36 * sign * height] }) },
        { translateY: pulse.interpolate({ inputRange, outputRange: [-1.068 * height * sign, .932 * height * sign] }) },
        { rotate: pulse.interpolate({ inputRange, outputRange: [String(angle - 44) + 'deg', String(angle + 44) + 'deg'] }) },
      ],
    };
  }, [height, pulse, sign, top, width]);
  return (
    <Animated.View testID={pulse ? 'rps-' + side : undefined} style={pose}>
      {/* Mirror in local palm coordinates before the outer wrist rotation, including result poses. */}
      <View style={{ width, height: (pulse ? cellHeight : height) - 4, overflow: 'hidden',
        transform: [{ scaleX: top ? 1 : -1 }] }}>
        <Image source={sheets[side]} contentFit="fill" transition={0}
          style={{ position: 'absolute', width: width * 5, height: cellHeight * 5,
            left: -(frame % 5) * width, top: -2 - Math.floor(frame / 5) * cellHeight }} />
      </View>
    </Animated.View>
  );
}
