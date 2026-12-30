import React from 'react';
import { Animated, View } from 'react-native';
import { Image } from 'expo-image';
import { frameFor, type Move, type sampleMotion } from './motion';

const sheets = { player: require('./player.webp'), computer: require('./computer.webp') };

type Props = {
  side: keyof typeof sheets;
  height: number;
  move: Move | null;
  motion?: ReturnType<typeof sampleMotion>;
  pulse?: Animated.Value;
};

export default function IllustratedHand({ side, height, move, motion, pulse }: Props) {
  const top = side === 'computer';
  const frame = frameFor(move, motion?.step ?? 12);
  const width = height * .8;
  // A cell includes 80 extra units of forearm so the pose can enter from the edge.
  const cellHeight = height * 1.32;
  const sign = top ? 1 : -1;
  const distance = height * (motion?.travel ?? 0);
  const rotation = (top ? 119 : -61) - (motion?.tilt ?? 0) * .42;
  const pose = motion ? {
    position: 'absolute' as const,
    ...(top ? { left: -15 - width * .21 } : { right: -15 - width * .21 }),
    transform: [
      { translateX: sign * distance * .76 },
      { translateY: pulse
        ? pulse.interpolate({ inputRange: [0, 1], outputRange: [-.068 * height * sign, -.028 * height * sign] })
        : sign * (distance * .45 - .068 * height) },
      { rotate: (rotation + 'deg') as `${number}deg` },
    ],
  } : undefined;
  return (
    <Animated.View testID={motion ? 'rps-' + side : undefined} style={pose}>
      {/* Mirror in local palm coordinates before the outer wrist rotation, including result poses. */}
      <View style={{ width, height: (motion ? cellHeight : height) - 4, overflow: 'hidden',
        transform: [{ scaleX: top ? 1 : -1 }] }}>
        <Image source={sheets[side]} contentFit="fill" transition={0}
          style={{ position: 'absolute', width: width * 7, height: cellHeight * 6,
            left: -(frame % 7) * width, top: -2 - Math.floor(frame / 7) * cellHeight }} />
      </View>
    </Animated.View>
  );
}
