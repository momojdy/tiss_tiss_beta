import React from 'react';
import Svg,{Path,Circle,G,Rect} from 'react-native-svg';

/*
 * The original star, wallet, cube, chatbubble-ellipses and refresh-circle
 * outlines are adapted from Ionicons v7.4.0 (ionic-team/ionicons, src/svg).
 * Geometry is retained; stroke weights and detail dots are normalized.
 *
 * The MIT License (MIT)
 * 
 * Copyright (c) 2015-present Ionic (http://ionic.io/)
 * 
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * 
 * The above copyright notice and this permission notice shall be included in
 * all copies or substantial portions of the Software.
 * 
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN
 * THE SOFTWARE.
 */

export type MeActionIconName='express'|'favorites'|'followed-shops'|'history'|'footprints'|'to-pay'|'to-ship'|'to-receive'|'to-review'|'refund-support';
export const ME_ACTION_STROKE=1.45;
const IONICON_SCALE=24/512;
// Keep the same effective stroke when using the original 512-unit geometry.
const IONICON_STROKE=ME_ACTION_STROKE/IONICON_SCALE;

/** Restore the original Me silhouettes, except the two explicitly approved replacements. */
export function MeActionIcon({name,size=22,color='#25232A'}:{name:MeActionIconName;size?:number;color?:string}){
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={name==='footprints'?.8:ME_ACTION_STROKE} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {name==='express'?<>
      <Path d="M3 17.1101V6.88992C3 6.65281 3.13964 6.43794 3.35632 6.34164L11.7563 2.6083C11.9115 2.53935 12.0885 2.53935 12.2437 2.6083L20.6437 6.34164C20.8604 6.43794 21 6.65281 21 6.88992V17.1101C21 17.3472 20.8604 17.5621 20.6437 17.6584L12.2437 21.3917C12.0885 21.4606 11.9115 21.4606 11.7563 21.3917L3.35632 17.6584C3.13964 17.5621 3 17.3472 3 17.1101Z"/>
      <Path d="M3 6.5 12 10.5 21 6.5M12 10.5V21.5M7.5 4.5L16.1437 8.34164C16.3604 8.43794 16.5 8.65281 16.5 8.88992V12.5"/>
    </>:name==='favorites'?
      <G scale={IONICON_SCALE} strokeWidth={IONICON_STROKE}><Path d="M480,208H308L256,48,204,208H32l140,96L118,464,256,364,394,464,340,304Z"/></G>
    :name==='followed-shops'?<>
      <Path d="M3 9l2-4.5h14l2 4.5v2H3zM5 11v9h14v-9M8.5 20v-5.5h3V20"/>
      <Path d="m13.5 15.4 1.5 1.5 3-3.2"/>
    </>:name==='footprints'?<>
      <Path d="M11.8 8.3c-2.6.4-4.6 2.3-4.6 5.1 0 1.7 1.1 2.7 1.2 4.2.1 2.3 1.2 4.1 3.4 4.1 2.1 0 3.5-1.7 3.4-3.6-.1-1.6-.9-2.6-.3-4.3.7-2.5-.5-5.9-3.1-5.5Z"/>
      <Circle cx={8.2} cy={4.4} r={1.8}/><Circle cx={12.1} cy={3.6} r={1.25}/><Circle cx={15.1} cy={4.7} r={1.05}/><Circle cx={17.1} cy={6.7} r={.85}/><Circle cx={17.7} cy={9.1} r={.7}/>
    </>:name==='history'?<>
      <Path d="M3.2 9.3A9.1 9.1 0 1 1 4.1 17M3.2 3.7v5.6h5.6M12 7.1v5.3l3.3 2.2"/>
    </>:name==='to-pay'?
      <G scale={IONICON_SCALE} strokeWidth={IONICON_STROKE}>
        <Rect x={48} y={144} width={416} height={288} rx={48} ry={48}/>
        <Path d="M411.36,144V114A50,50,0,0,0,352,64.9L88.64,109.85A50,50,0,0,0,48,159v49"/>
        <Circle cx={368} cy={288} r={26} fill={color} stroke="none"/>
      </G>
    :name==='to-ship'?
      <G scale={IONICON_SCALE} strokeWidth={IONICON_STROKE}>
        <Path d="M448,341.37V170.61A32,32,0,0,0,432.11,143l-152-88.46a47.94,47.94,0,0,0-48.24,0L79.89,143A32,32,0,0,0,64,170.61V341.37A32,32,0,0,0,79.89,369l152,88.46a48,48,0,0,0,48.24,0l152-88.46A32,32,0,0,0,448,341.37Z"/>
        <Path d="M69 153.99 256 263.99 443 153.99M256 463.99V263.99"/>
      </G>
    :name==='to-receive'?<>
      {/* The original forward-leaning delivery truck with motion lines, traced as centerline strokes. */}
      <Path d="M6.65 5.25h10.3L14.45 16H9.1M2.85 16h2.5M16.1 9h3l2.55 3.4L20.8 16h-1.75M14.45 16h.7M15.15 13.1h6.35M3.75 9.35h5.35M1.85 12.65h4.6"/>
      <Circle cx={7.25} cy={16.75} r={2}/><Circle cx={17.13} cy={16.75} r={2}/>
    </>:name==='to-review'?
      <G scale={IONICON_SCALE} strokeWidth={IONICON_STROKE}>
        <Path d="M87.48,380c1.2-4.38-1.43-10.47-3.94-14.86A42.63,42.63,0,0,0,81,361.34a199.81,199.81,0,0,1-33-110C47.64,139.09,140.72,48,255.82,48,356.2,48,440,117.54,459.57,209.85A199,199,0,0,1,464,251.49c0,112.41-89.49,204.93-204.59,204.93-18.31,0-43-4.6-56.47-8.37s-26.92-8.77-30.39-10.11a31.14,31.14,0,0,0-11.13-2.07,30.7,30.7,0,0,0-12.08,2.43L81.5,462.78A15.92,15.92,0,0,1,76.84,464a9.61,9.61,0,0,1-9.58-9.74,15.85,15.85,0,0,1,.6-3.29Z"/>
        <Circle cx={160} cy={256} r={26} fill={color} stroke="none"/><Circle cx={256} cy={256} r={26} fill={color} stroke="none"/><Circle cx={352} cy={256} r={26} fill={color} stroke="none"/>
      </G>
    :
      <G scale={IONICON_SCALE} strokeWidth={IONICON_STROKE}>
        <Path d="M288,193s12.18-6-32-6a80,80,0,1,0,80,80M256 149 296 189 256 229"/>
        <Path d="M256,64C150,64,64,150,64,256s86,192,192,192,192-86,192-192S362,64,256,64Z"/>
      </G>
    }
  </Svg>;
}
