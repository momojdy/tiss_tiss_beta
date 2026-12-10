import React from 'react';
import Svg,{Path,Circle} from 'react-native-svg';

export type MeActionIconName='express'|'favorites'|'followed-shops'|'history'|'to-pay'|'to-ship'|'to-receive'|'to-review'|'refund-support';

/** One lightweight outline language for Me's shortcuts and order actions. */
export function MeActionIcon({name,size=22,color='#25232A'}:{name:MeActionIconName;size?:number;color?:string}){
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
    {name==='express'?<>
      <Path d="M8 6.5L15 3l6 3.5v9L14 20l-6-4.5V6.5Zm0 0 6 3.5 7-3.5M14 10v10M11 5l6.5 3.25"/>
      <Path d="M2 10h3.5M3.5 13H6M2 16h3.5"/>
    </>:name==='favorites'?<>
      <Path d="M12 20.2 4.1 12.5C.6 9 2.7 3.7 7.2 3.7c2 0 3.5 1.1 4.8 2.8 1.3-1.7 2.8-2.8 4.8-2.8 4.5 0 6.6 5.3 3.1 8.8L12 20.2Z"/>
    </>:name==='followed-shops'?<>
      <Path d="M4 9l2-5h12l2 5M4 9c0 2.6 4 2.6 4 0 0 2.6 4 2.6 4 0 0 2.6 4 2.6 4 0 0 2.6 4 2.6 4 0M5 11.1V20h14v-8.9"/>
      <Path d="m12 17.8-2.5-2.4c-1.7-1.7.8-3.8 2.5-1.7 1.7-2.1 4.2 0 2.5 1.7L12 17.8Z"/>
    </>:name==='history'?<>
      <Path d="M3.2 9.3A9.1 9.1 0 1 1 4.1 17M3.2 3.7v5.6h5.6M12 7.1v5.3l3.3 2.2"/>
    </>:name==='to-pay'?<>
      <Path d="M4 8V6a2 2 0 0 1 1.5-1.9l12-2.5v6.3M20 11V9a1.7 1.7 0 0 0-1.7-1.7H5.1A2.1 2.1 0 0 0 3 9.4v9.2a2.1 2.1 0 0 0 2.1 2.1h13.2A1.7 1.7 0 0 0 20 19v-2.1"/>
      <Path d="M22 11h-5a3 3 0 0 0 0 6h5v-6Z"/><Circle cx={17.5} cy={14} r={.65}/>
    </>:name==='to-ship'?<>
      <Path d="M3 7l9-4 9 4v10l-9 4-9-4V7Zm0 0 9 4 9-4M12 11v10M7.5 5l9 4v3.2"/>
    </>:name==='to-receive'?<>
      <Path d="M2.5 17V5.5h12V17H8.2M14.5 8.5h4.1l3.4 4.2V17h-3M14.5 17h.7M3 17h1.3M14.5 12.7H22"/>
      <Circle cx={6.3} cy={17.8} r={2}/><Circle cx={17.1} cy={17.8} r={2}/>
    </>:name==='to-review'?<>
      <Path d="M20 9.5V7a3 3 0 0 0-3-3H6a3 3 0 0 0-3 3v8a3 3 0 0 0 3 3h1v3l4-3h6a3 3 0 0 0 3-3v-.5"/>
      <Path d="m10 13.7 1-3.2 7.5-7.5a1.7 1.7 0 0 1 2.4 2.4l-7.5 7.5L10 13.7ZM17 4.5l2.5 2.5M7 8h4M7 11h1"/>
    </>:<>
      <Path d="M12 2.7c-2.6 1.9-5.7 3-8.1 3.4v5.7c0 4.3 3.5 7.7 8.1 9.5 4.6-1.8 8.1-5.2 8.1-9.5V6.1c-2.4-.4-5.5-1.5-8.1-3.4Z"/>
      <Path d="M8.5 11a3.8 3.8 0 1 1 1 5.5M8.5 8.1V11h2.9"/>
    </>}
  </Svg>;
}
