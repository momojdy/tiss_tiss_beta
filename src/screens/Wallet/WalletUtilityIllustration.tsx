import React from 'react';
import Svg,{Circle,Ellipse,Path,Rect,G} from 'react-native-svg';
export type UtilityKind='electric'|'water'|'internet'|'telecom'|'credit'|'loans'|'government'|'insurance'|'transport'|'estate'|'health'|'schools'|'payment'|'other';
/** Flat, rounded editorial marks: shared Wallet palette, no 3D or brand impersonation. */
export function WalletUtilityIllustration({kind,size=44,dark=false}:{kind:UtilityKind;size?:number;dark?:boolean}){
 const green=dark?'#8DB27C':'#76986A',deep=dark?'#AACB99':'#466D40',pale=dark?'#41593A':'#DCE9D4',paper=dark?'#DCE8D3':'#FAFCF5',warm=dark?'#C8BC92':'#E4D9AF';
 const rect=(x:number,y:number,w:number,h:number,r:number,fill:string)=><Rect x={x} y={y} width={w} height={h} rx={r} fill={fill}/>;
 const path=(d:string,fill:string)=><Path d={d} fill={fill}/>;
 const line=(d:string,stroke=deep,width=1.45)=><Path d={d} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"/>;
 const circ=(x:number,y:number,r:number,fill:string)=><Circle cx={x} cy={y} r={r} fill={fill}/>;
 const drawings:Record<UtilityKind,React.ReactNode>={
 electric:<>{path('M23 4Q25 3 24 6L20 17H30Q33 17 31 20L15 36Q12 39 13 35L17 23H7Q4 23 6 20Z',green)}{path('M23 4L17 23H7Q4 23 6 20Z',deep)}</>,
 water:<>{path('M19 4Q20 2 22 6C26 12 34 21 34 27A14 14 0 0 1 6 27C6 21 13 11 19 4Z',green)}{path('M12 25Q12 34 21 34Q24 34 26 31Q17 33 15 25Z',paper)}{line('M15 15q-4 5-5 8',paper,1.8)}</>,
 internet:<>{rect(4,23,32,12,4,green)}{[11,17,23].map(x=><G key={x}>{circ(x,29,1.6,paper)}</G>)}{line('M8 18V11M32 18V11')}{line('M10 10Q20 0 30 10M14 14Q20 8 26 14M18 18Q20 16 22 18',deep,2)}</>,
 telecom:<>{rect(9,3,23,35,6,deep)}{rect(12,6,17,26,4,paper)}{rect(15,11,11,12,3,pale)}{line('M17 16h7M20.5 12.5v7',deep)}{rect(17,34,7,1.8,.9,paper)}</>,
 credit:<>{rect(4,10,29,20,4,pale)}<G transform="rotate(-8 24 22)">{rect(10,13,28,20,4,green)}{rect(10,18,28,4,1,deep)}{rect(14,26,7,4,1.5,paper)}{rect(26,28,8,1.6,.8,paper)}</G></>,
 loans:<>{rect(8,6,24,31,4,paper)}{rect(8,6,24,8,3,green)}{line('M13 19h13M13 23h9',deep,1.6)}{circ(28,29,10,green)}{line('M28 23v12M31 25h-5q-4 2 0 4h4q4 2 0 4h-6',paper,1.4)}</>,
 government:<>{rect(6,15,28,18,3,pale)}{path('M4 13Q2 11 5 9L18 3Q20 2 22 3L35 9Q39 12 35 14H5Z',green)}{[10,18,26].map(x=><G key={x}>{rect(x,16,4,15,1.5,deep)}</G>)}{rect(5,31,30,4,2,green)}{rect(2,35,36,3,1.5,deep)}</>,
 insurance:<>{path('M20 3Q27 8 35 9V20Q35 31 20 38Q5 31 5 20V9Q13 8 20 3Z',green)}{path('M20 8Q25 11 30 12V21Q30 28 20 33Q10 28 10 21V12Z',pale)}{line('m14 20 4 4 8-9',deep,2.6)}</>,
 transport:<>{rect(6,6,28,28,7,green)}{rect(10,10,20,12,3,paper)}{line('M20 11v10',deep)}{rect(11,31,5,7,2.5,deep)}{rect(24,31,5,7,2.5,deep)}{circ(12,27,2,paper)}{circ(28,27,2,paper)}{rect(14,4,12,3,1.5,deep)}</>,
 estate:<>{rect(4,15,14,22,3,green)}{rect(15,5,15,32,3,deep)}{rect(27,20,11,17,3,green)}{[10,17,24].map(y=><G key={y}>{rect(19,y,3,4,1,paper)}{rect(24,y,3,4,1,paper)}</G>)}{rect(8,20,5,5,1,paper)}{rect(8,28,5,5,1,paper)}{rect(30,24,4,5,1,paper)}</>,
 health:<>{rect(13,5,14,9,3,deep)}{rect(16,7,8,4,1,paper)}{rect(3,12,34,25,5,green)}{rect(16,17,8,15,2,paper)}{rect(12.5,20.5,15,8,2,paper)}{line('M5 15h30',deep,1)}</>,
 schools:<>{path('M4 8Q12 4 20 10Q28 4 36 8V32Q28 28 20 34Q12 28 4 32Z',green)}{path('M7 11Q13 8 19 13V30Q13 26 7 29Z M21 13Q27 8 33 11V29Q27 26 21 30Z',paper)}{line('M10 15l6 2M10 20l6 2M24 17l6-2M24 22l6-2',deep,1)}</>,
 payment:<>{rect(3,7,29,24,4,green)}{rect(6,10,23,15,2,paper)}{rect(12,32,11,4,2,deep)}{rect(21,16,16,21,4,deep)}{rect(24,19,10,9,2,pale)}{line('m26 23 2 2 4-4',deep,1.5)}{rect(25,32,8,2,1,paper)}</>,
 other:<>{circ(8,20,4,green)}{circ(20,20,4,deep)}{circ(32,20,4,green)}</>
 };
 return <Svg width={size} height={size} viewBox="0 0 56 56" accessible={false}><Ellipse cx="28" cy="28" rx="25" ry="24" fill={pale} opacity=".65"/><G transform="translate(8 8)">{drawings[kind]}</G></Svg>;
}
