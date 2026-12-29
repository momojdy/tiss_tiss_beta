import React from 'react';
import Svg, {Path,Circle} from 'react-native-svg';
import {flowSizes} from '../../theme/frenziesTheme';
export type ThinIconName='home'|'contacts'|'wallet'|'profile'|'back'|'next'|'close'|'check'|'plus'|'clock'|'shield'|'trophy'|'bell'|'search'|'game'|'info'|'moon'|'history'|'fire'|'diamond'|'bolt';
export default function ThinIcon({name,size=22,color='#15161B'}:{name:ThinIconName;size?:number;color?:string}){
  const paths:Partial<Record<ThinIconName,string>>={
    fire:'M12 3c1 5 7 6 7 12a7 7 0 0 1-14 0c0-4 3-6 3-6s0 5 3 4c3-2 1-6 1-10z',
    diamond:'m3 8 4-5h10l4 5-9 13z M3 8h18 M7 3l5 18 5-18',
    bolt:'m14 2-9 12h6l-1 8 9-12h-6z',
    home:'M3 10 12 3 21 10 M5 9v11h5v-6h4v6h5V9',
    contacts:'M3 20c0-4 3-6 7-6s7 2 7 6 M17 4c4 0 4 7 0 7 M19 14c2 1 3 3 3 6',
    profile:'M3 21c0-5 3-7 9-7s9 2 9 7',
    wallet:'M20 8V5H4a2 2 0 0 0 0 4h17v11H4a2 2 0 0 1-2-2V7 M21 12h-6v5h6',
    back:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',close:'m6 6 12 12 M6 18 18 6',check:'m5 12 4 4 10-10',plus:'M12 4v16 M4 12h16',
    clock:'M12 6v6l4 3',shield:'m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z',
    trophy:'M7 3h10v8c0 6-10 6-10 0z M7 5H3v4c0 3 4 4 4 4 M17 5h4v4c0 3-4 4-4 4 M12 16v5 M7 21h10',
    bell:'M5 17h14l-2-3V9C17 2 7 2 7 9v5z M10 20h4',search:'m16 16 5 5',
    game:'M8 8h8c4 0 6 5 5 9s-5 1-6 0H9c-1 1-5 4-6 0S4 8 8 8 M7 11v5 M4.5 13.5h5 M16 12h.1 M18 15h.1',
    info:'M12 11v6 M12 7h.01',moon:'M20 15A9 9 0 0 1 9 4 9 9 0 1 0 20 15',history:'M3 4v5h5 M3 9a9 9 0 1 1 0 7 M12 7v6l4 2',
  };
  return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={flowSizes.stroke} strokeLinecap="round" strokeLinejoin="round" accessible={false}>
    {['clock','info'].includes(name)&&<Circle cx="12" cy="12" r="9"/>}
    {name==='search'&&<Circle cx="10" cy="10" r="6"/>}
    {name==='profile'&&<Circle cx="12" cy="7" r="4"/>}
    {name==='contacts'&&<Circle cx="10" cy="7" r="4"/>}
    {paths[name]&&<Path d={paths[name]}/>}
  </Svg>;
}
