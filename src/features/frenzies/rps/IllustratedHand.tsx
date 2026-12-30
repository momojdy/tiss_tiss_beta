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
  // Keep the same native transform graph attached from idle through reveal.
  const pose = React.useMemo(() => {
    if (!pulse) return undefined;
    // Both fists follow the same screen-space Y axis. Never drive toward the opponent.
    const angle: '111deg' | '-69deg' = top ? '111deg' : '-69deg';
    const inputRange = [-1, 1];
    return {
      position: 'absolute' as const,
      ...(top ? { left: -15 - width * .21 } : { right: -15 - width * .21 }),
      transform: [
        { translateY: pulse.interpolate({ inputRange, outputRange: [-height, height] }) },
        { rotate: angle },
      ],
    };
  }, [height, pulse, top, width]);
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

// Crop at the wristband and enlarge the shorter fist to balance the open gestures.
export const MoveIcon = React.memo(function MoveIcon({ move }: { move: Move }) {
  const frame = frameFor(move, steps);
  const scale = move === 'rock' ? .345 : .26;
  const width = 200 * scale;
  const height = 330 * scale;
  return (
    <View style={{ width, height: 59, overflow: 'hidden' }} accessible={false}>
      <Image source={sheets.player} contentFit="fill" transition={0}
        style={{ position: 'absolute', width: width * 5, height: height * 5,
          left: -(frame % 5) * width, top: 59 - 228 * scale - Math.floor(frame / 5) * height }} />
    </View>
  );
});
