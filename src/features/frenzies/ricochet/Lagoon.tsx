import React from 'react';
import Svg, { G, Path, Circle, Defs, LinearGradient, Stop, Rect } from 'react-native-svg';

export function Palm({ x, y, scale = 1 }: { x: number; y: number; scale?: number }) {
  return (
    <G transform={'translate(' + x + ' ' + y + ') scale(' + scale + ' ' + Math.abs(scale) + ')'}>
      <Path d="M-50 142Q3 29 0 0Q5 45-34 148" fill="#894630" />
      {[0, 30, 68, 128, 166, 202, 235].map((r, i) => (
        <G key={r} rotation={r}>
          <Path
            d="M0 0Q40-57 99 5Q65-9 60-4L57-12L55-4L36-6L32-14L33-6Z"
            fill={['#00806a', '#116343', '#18a458'][i % 3]}
          />
          <Path d="M0 0Q40-57 99 5Q48-30 0 0" fill={i % 2 ? '#69b842' : '#3cb048'} />
        </G>
      ))}
    </G>
  );
}
export function Crystal({
  x,
  y,
  r = 15,
  amber = false,
}: {
  x: number;
  y: number;
  r?: number;
  amber?: boolean;
}) {
  const c = amber
    ? ['#ff8c00', '#fff9ad', '#ffbe0b', '#fff183', '#f56506']
    : ['#00cdbc', '#ddfffb', '#4cf9df', '#b8fffb', '#009da3'];
  return (
    <G transform={'translate(' + x + ' ' + y + ') scale(' + r / 16 + ')'}>
      <Path d="M-16 -4L0 -17L16 -4L0 17Z" fill={c[0]} />
      <Path d="M-16 -4L0 -17L-6 -4Z" fill={c[1]} />
      <Path d="M0 -17L6 -4H-6Z" fill={c[3]} />
      <Path d="M0 -17L16 -4H6Z" fill={c[1]} />
      <Path d="M-6 -4H6L0 17Z" fill={c[2]} />
      <Path d="M6 -4H16L0 17Z" fill={c[4]} />
    </G>
  );
}
export default function Lagoon({ card = false }: { card?: boolean }) {
  return (
    <Svg width="100%" height="100%" viewBox="0 0 400 330" preserveAspectRatio="xMidYMid slice">
      <Defs>
        <LinearGradient id="sea" x1="0%" y1="0%" x2="0%" y2="100%">
          <Stop stopColor="#13b7df" />
          <Stop offset=".42" stopColor="#9bf3ec" />
          <Stop offset=".43" stopColor="#006f80" />
          <Stop offset=".76" stopColor="#0cc1ba" />
          <Stop offset="1" stopColor="#045b52" />
        </LinearGradient>
      </Defs>
      <Rect width="400" height="330" fill="url(#sea)" />
      <Circle cx="277" cy="73" r="32" fill="#ffec93" />
      <Path d="M130 60q33-30 55-8q33-7 44 8M277 36q26-20 45-6l25 6" fill="#fff7dc" />
      <Path d="M140 144L222 105L260 132L336 94L399 143Z" fill="#00a698" />
      <Path
        d="M0 155V45L56 60L72 83L106 78L159 89L203 75L293 70L345 32L400 21V158L320 141L307 99Q278 62 247 106L225 141L199 143L196 120L160 118L136 149Z"
        fill="#c56341"
      />
      <Path
        d="M0 116L51 87L122 85L143 119L168 106L146 88L206 82L266 75L233 88L207 133L194 101L122 128L115 104L54 116Z M276 73L326 49L400 19V110L382 75L348 68L325 92L312 83Z"
        fill="#ffac65"
      />
      <Path d="M0 66Q30 23 71 66Q94 54 111 80L0 95M356 100Q372 58 400 87V144L329 127Z" fill="#027b4b" />
      <Path
        d="M0 165L95 154L164 160L71 164M400 145L310 151L380 155M201 180L332 174L254 183M400 253Q357 222 226 244Q356 210 400 231M260 280Q316 254 366 264Q313 266 260 280"
        fill="#74f2dc"
      />
      <Palm x={63} y={12} scale={1.05} />
      <Palm x={388} y={42} scale={-0.79} />
      <Crystal x={106} y={87} amber r={11} />
      <Crystal x={120} y={91} amber r={7} />
      <G transform={card ? 'translate(79 0) scale(.79)' : 'translate(0 0)'}>
        <Path d="M28 264L-24 148L67 105L149 151L121 228L72 280Z" fill="#ff8700" />
        <Path d="M-24 148L67 105L29 183M67 105L149 151L110 158Z" fill="#fff6a6" />
        <Path d="M67 105L110 158L29 183M29 183L110 158L42 266" fill="#ffbf13" />
        <Path d="M-24 148L29 183L42 266M110 158L149 151L88 235" fill="#eb5407" />
        <Path d="M111 215L290 110L305 135Z M125 201L255 121L148 194" fill="#fffad5" />
        <Circle cx="293" cy="122" r="21" fill="#ffe8a5" />
        <Circle cx="291" cy="119" r="19" fill="#ffffea" />
        <Path
          d="M155 161l20-26 3 20M161 203l44 1-13 12M178 230l-24-10 5 14M206 181l16-9 10 7"
          fill="#ffce28"
        />
      </G>
      <Palm x={417} y={294} scale={-1.1} />
      {card && (
        <>
          <Defs>
            <LinearGradient id="shadow" x1="0%" y1="0%" x2="0%" y2="100%">
              <Stop stopColor="#003932" stopOpacity="0" />
              <Stop offset=".42" stopColor="#001827" stopOpacity=".68" />
              <Stop offset="1" stopColor="#001827" stopOpacity=".92" />
            </LinearGradient>
          </Defs>
          <Rect y="120" width="400" height="210" fill="url(#shadow)" />
        </>
      )}
    </Svg>
  );
}
