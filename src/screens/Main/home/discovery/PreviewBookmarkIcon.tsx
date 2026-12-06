import React from 'react';
import Svg, {Path} from 'react-native-svg';

/** Instagram-like bookmark silhouette with a light 1.35pt outline. */
export function PreviewBookmarkIcon({saved, color = '#4A324B'}: {saved: boolean; color?: string}) {
  return <Svg width={25} height={25} viewBox="0 0 24 24" accessibilityRole="image">
    <Path d="M6.1 3.5h11.8c.6 0 1.1.5 1.1 1.1V21l-7-4.8L5 21V4.6c0-.6.5-1.1 1.1-1.1Z"
      stroke={color} strokeWidth={1.35} strokeLinecap="round" strokeLinejoin="round"
      fill={saved ? color : 'none'}/>
  </Svg>;
}
