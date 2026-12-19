import React from 'react';
import Svg,{Path,Rect} from 'react-native-svg';

type Name='filter'|'compact'|'expanded'|'grid'|'feedback'|'shop';
export function GeneralShoppingLineIcon({name,color,size=22}:{name:Name;color:string;size?:number}){
 return <Svg accessible={false} width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={name==='shop'?.78:name==='filter'?.95:1.05} strokeLinecap="round" strokeLinejoin="round">
  {name==='filter'?<Path d="M6 3v5m0 4v9M12 3v11m0 4v3M18 3v3m0 4v11M3.5 8h5v4h-5zM9.5 14h5v4h-5zM15.5 6h5v4h-5z"/>:name==='shop'?<><Path d="M4 10v10h16V10M3 10l2-6h14l2 6M3 10c0 2.5 4.5 3 4.5 0 0 3 4.5 3 4.5 0 0 3 4.5 3 4.5 0 0 3 4.5 2.5 4.5 0M9 20v-6h6v6M7.5 10l1-6M12 10V4M16.5 10l-1-6"/></>:name==='compact'?<>
   <Rect x="3" y="4" width="4.5" height="4.5" rx="1"/><Rect x="3" y="15.5" width="4.5" height="4.5" rx="1"/><Path d="M10.5 5.5H21M10.5 8H17M10.5 17H21M10.5 19.5H17"/>
  </>:name==='expanded'?<>
   <Path d="M3 5h18M3 9h10"/><Rect x="3" y="13" width="7.5" height="7" rx="1"/><Rect x="13.5" y="13" width="7.5" height="7" rx="1"/>
  </>:name==='grid'?<>
   <Rect x="3" y="3" width="7" height="7" rx="1"/><Rect x="14" y="3" width="7" height="7" rx="1"/><Rect x="3" y="14" width="7" height="7" rx="1"/><Rect x="14" y="14" width="7" height="7" rx="1"/>
  </>:<Path d="M7 3h10a4 4 0 0 1 4 4v7a4 4 0 0 1-4 4h-6l-5 3v-3a4 4 0 0 1-3-4V7a4 4 0 0 1 4-4ZM7.5 8.5h9M7.5 12h6"/>}
 </Svg>;
}
