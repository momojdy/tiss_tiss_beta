import React from 'react';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';

// Viewports in the original 1774 × 887 Titato artwork. Only the illustrations
// are sampled. Labels, timers, choices and scores are native components.
function Sprite({ x, y, w, h }: { x: number; y: number; w: number; h: number }) {
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden' }]}>
      <Image
        accessible={false}
        fadeDuration={0}
        source={require('./art.jpg')}
        resizeMode="stretch"
        style={{
          position: 'absolute',
          left: `${(-100 * x) / w}%`,
          top: `${(-100 * y) / h}%`,
          width: `${177400 / w}%`,
          height: `${88700 / h}%`,
        }}
      />
    </View>
  );
}

export function TitatoCover({ banner = false }: { banner?: boolean }) {
  return (
    <View style={[StyleSheet.absoluteFill, { overflow: 'hidden', justifyContent: 'center' }]}>
      <View style={{ width: '100%', aspectRatio: banner ? 510 / 580 : 0.88 }}>
        <Sprite x={93} y={103} w={510} h={580} />
      </View>
    </View>
  );
}

// Empty, X, O, shared gold, selected.
const light = [
  [714, 289],
  [876, 369],
  [1037, 289],
  [795, 369],
  [956, 608],
];
const night = [
  [1251, 289],
  [1414, 369],
  [1576, 289],
  [1333, 369],
  [1495, 608],
];
export function TileArt({ mark, dark }: { mark: number; dark: boolean }) {
  const [x, y] = (dark ? night : light)[mark];
  return <Sprite x={x} y={y} w={dark ? 72 : 73} h={73} />;
}

export function Waves({ dark }: { dark: boolean }) {
  return (
    <LinearGradient
      pointerEvents="none"
      colors={dark ? ['#231653', '#1c1049', '#180c40'] : ['#fff3e4', '#ffe7cd', '#fff4e7']}
      style={StyleSheet.absoluteFill}
    >
      <Svg width="100%" height="100%" viewBox="0 0 480 700" preserveAspectRatio="none">
        <Path
          fill={dark ? '#592596' : '#eab8ee'}
          d="M0 38 Q125 135 301 125 Q93 79 0 129Z M480 282 Q411 383 248 393 Q396 413 480 364Z M0 581 Q91 550 201 647 Q92 563 0 630Z"
        />
        <Path
          fill={dark ? '#472083' : '#ffb6aa'}
          d="M0 103 Q177 165 480 68 L480 97 Q133 100 0 182Z M0 482 Q107 416 208 466 Q83 442 0 559Z"
        />
        <Path
          fill={dark ? '#ff893b' : '#ff9c92'}
          d="M278 132 Q347 133 480 61 L480 94Z M0 563 Q61 576 101 625 Q50 588 0 607Z M239 700 Q374 611 480 600 L480 679 L378 700Z"
        />
        <Path
          fill={dark ? '#58269a' : '#efbce8'}
          d="M54 700 C127 649 346 687 480 520 L480 575 Q348 675 231 700Z"
        />
      </Svg>
    </LinearGradient>
  );
}
