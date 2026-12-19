import React from 'react';
import Svg,{Path,Rect} from 'react-native-svg';

type Name='filter'|'compact'|'expanded'|'grid'|'feedback';
export function GeneralShoppingLineIcon({name,color,size=22}:{name:Name;color:string;size?:number}){
 return <Svg accessible={false} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round">
  {name==='filter'?<Path d="M3 4h18l-7 8.5V19l-4 2v-8.5L3 4Z"/>:name==='compact'?<>
   <Rect x="3" y="4" width="4.5" height="4.5" rx="1"/><Rect x="3" y="15.5" width="4.5" height="4.5" rx="1"/><Path d="M10.5 5.5H21M10.5 8H17M10.5 17H21M10.5 19.5H17"/>
  </>:name==='expanded'?<>
   <Path d="M3 5h18M3 9h10"/><Rect x="3" y="13" width="7.5" height="7" rx="1"/><Rect x="13.5" y="13" width="7.5" height="7" rx="1"/>
  </>:name==='grid'?<>
   <Rect x="3" y="3" width="7" height="7" rx="1"/><Rect x="14" y="3" width="7" height="7" rx="1"/><Rect x="3" y="14" width="7" height="7" rx="1"/><Rect x="14" y="14" width="7" height="7" rx="1"/>
  </>:<Path d="M7 3h10a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-6l-5 3v-3a4 4 0 0 1-3-4V7a4 4 0 0 1 4-4ZM7.5 8.5h9M7.5 12h6"/>}
 </Svg>;
}
