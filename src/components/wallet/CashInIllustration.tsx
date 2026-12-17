import React from 'react';
import Svg,{Defs,Ellipse,G,LinearGradient,Path,Rect,Stop} from 'react-native-svg';

const drawings:Record<string,{fill:string;line:string}>={
 counter:{fill:'M5 5h26v8H5zM8 13h20v18H8zM4 23h28v5H4z',line:'M5 5h26v8H5zM8 13v10m20-10v10M4 23h28v5H4zM8 28v4m20-4v4M12 17h12m-12 3h7'},
 bank:{fill:'M3 12 18 4l15 8zM6 15h24v13H6zM3 28h30v4H3z',line:'M3 12 18 4l15 8H3zM6 15h24M9 15v13m9-13v13m9-13v13M3 28h30v4H3zM18 8v1'},
 globe:{fill:'M18 4a14 14 0 1 0 0 28 14 14 0 0 0 0-28',line:'M18 4a14 14 0 1 0 0 28 14 14 0 0 0 0-28M4 18h28M18 4c-9 8-9 20 0 28m0-28c9 8 9 20 0 28M7 10q11 5 22 0M7 26q11-5 22 0'},
 mobile:{fill:'M9 3h18v30H9z',line:'M9 3h18v30H9zM13 7h10v12H13zM14 24h8M16 29h4'},
 convenience:{fill:'M5 12h26v20H5zM3 12l4-7h22l4 7z',line:'M3 12l4-7h22l4 7zM5 12v20h26V12M12 5l-2 7m8-7v7m6-7 2 7M9 17h8v8H9zM21 32V17h6v15'},
 coin:{fill:'M18 4a14 14 0 1 0 0 28 14 14 0 0 0 0-28',line:'M18 4a14 14 0 1 0 0 28 14 14 0 0 0 0-28M12 26V10h7a5 5 0 0 1 0 10h-7m-2 3h13'},
 payment:{fill:'M6 5h24v27H6z',line:'M6 5h24v27H6zM10 9h16v9H10zM11 23h4m4 0h6m-14 4h4m4 0h6'},
 cart:{fill:'M6 10h27l-5 13H11z',line:'M2 5h5l5 19h15l6-14H9m6 0 2 13m9-13-2 13M13 29a2 2 0 1 0 0 4 2 2 0 0 0 0-4m13 0a2 2 0 1 0 0 4 2 2 0 0 0 0-4'},
 department:{fill:'M7 12h22l3 21H4z',line:'M7 12h22l3 21H4zM12 13V9a6 6 0 0 1 12 0v4M13 21h10'},
 medical:{fill:'M7 8h22v24H7zM12 3h12v5H12z',line:'M7 8h22v24H7zM12 3h12v5H12zM18 13v13m-6-6h12'},
 truck:{fill:'M3 8h20v18H3zM23 14h7l4 7v5H23z',line:'M3 8h20v18H3zM23 14h7l4 7v5H23zM26 17h3l3 4h-6zM9 26a4 4 0 1 0 0 8 4 4 0 0 0 0-8m18 0a4 4 0 1 0 0 8 4 4 0 0 0 0-8'},
 gas:{fill:'M6 4h19v28H6z',line:'M6 4h19v28H6zM10 8h11v9H10zM3 32h25M25 11h4l4 5v10a2 2 0 0 1-4 0v-6'},
 retail:{fill:'M5 14 18 5l13 9v18H5z',line:'M5 14 18 5l13 9v18H5zM2 15l16-12 16 12M12 32V19h12v13M8 16h3m14 0h3'},
 sari:{fill:'M5 12h26v20H5zM3 12l4-7h22l4 7z',line:'M3 12l4-7h22l4 7zM5 12v20h26V12M8 17h20v9H8zM8 22h20M14 17v5m8-5v5M12 29h12'},
 barcode:{fill:'M4 7h28v22H4z',line:'M4 7h28v22H4zM8 11v14m4-14v14m5-14v14m3-14v14m5-14v14m3-14v14'},
};
export function CashInIllustration({name,size=54,color,dark=false}:{name:string;size?:number;color:string;dark?:boolean}){
 const id='cashart'+React.useId().replace(/[^a-z0-9]/gi,'');
 const d=drawings[name]??drawings.retail;
 return <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
  <Defs><LinearGradient id={id+'halo'} x1="8%" y1="0%" x2="95%" y2="100%"><Stop offset="0%" stopColor={dark?'#344733':'#F0F5EA'}/><Stop offset="100%" stopColor={dark?'#243324':'#D9E7D1'}/></LinearGradient><LinearGradient id={id+'body'} x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0%" stopColor={dark?'#607D55':'#FCFFF8'}/><Stop offset="100%" stopColor={dark?'#344D32':'#BBD2AE'}/></LinearGradient></Defs>
  <Ellipse cx="32" cy="34" rx="29" ry="26" fill={'url(#'+id+'halo)'}/><Ellipse cx="33" cy="51" rx="19" ry="4" fill={dark?'#101B10':'#66845D'} opacity=".12"/>
  <G transform="translate(13 11) scale(1.06)"><Path d={d.fill} transform="translate(1.2 1.8)" fill={dark?'#152215':'#8FA987'} opacity=".25"/><Path d={d.fill} fill={'url(#'+id+'body)'}/><Path d={d.line} stroke={color} strokeWidth="1.15" strokeLinecap="round" strokeLinejoin="round" fill="none"/></G>
 </Svg>;
}
