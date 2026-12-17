import React from 'react';
import Svg,{Circle,Defs,Ellipse,G,LinearGradient,Path,Rect,Stop} from 'react-native-svg';

/**
 * Flat editorial mini-illustrations for Wallet. Rounded silhouettes and
 * overlapping color shapes, rather than a wireframe or 3D object.
 * Keep the original 64-unit canvas, palette, size and public props.
 */
export function CashInIllustration({name,size=54,color,dark=false}:{name:string;size?:number;color:string;dark?:boolean}){
 const id='cashart'+React.useId().replace(/[^a-z0-9]/gi,'');
 const p={
  main:dark?'#65835C':'#A9C39C',
  deep:dark?'#486543':'#73936A',
  pale:dark?'#435D3E':'#DCE9D4',
  paper:dark?'#D5E4CB':'#F8FBF2',
  accent:dark?'#C3D5A8':'#D5DFC0',
  warm:dark?'#C9B98C':'#E8DBB8',
  window:dark?'#A5C296':'#EAF2DF',
 };
 const rr=(x:number,y:number,w:number,h:number,r:number,fill:string)=> <Rect x={x} y={y} width={w} height={h} rx={r} fill={fill}/>;
 const dot=(x:number,y:number,r:number,fill:string)=> <Circle cx={x} cy={y} r={r} fill={fill}/>;
 const shape=(d:string,fill:string)=> <Path d={d} fill={fill}/>;
 const line=(d:string,stroke=color,width=1.3)=> <Path d={d} fill="none" stroke={stroke} strokeWidth={width} strokeLinecap="round" strokeLinejoin="round"/>;
 const leaf=(x:number,y:number,rotate:number)=><G transform={'translate('+x+' '+y+') rotate('+rotate+')'}>{shape('M0 0C-7-3-7-10 0-14C6-10 6-3 0 0Z',p.main)}</G>;
 const shop=(kind:'convenience'|'sari')=><>
  {rr(8,16,29,23,4,p.pale)}{rr(10,19,25,18,2,p.paper)}
  {rr(12,22,14,12,2,p.window)}
  {rr(28,22,6,17,2,p.main)}
  {line('M19 23v10M13 28h12',p.deep,1)}
  {shape('M9 8Q10 6 13 6H32Q35 6 36 9L40 17Q40 21 36 21Q32 21 30 18Q27 23 23 19Q19 23 15 19Q10 23 6 19Q4 18 6 14Z',p.deep)}
  {shape('M14 7H19L17 17Q17 21 13 21Q10 20 10 17Z M25 7H30L32 17Q32 21 28 21Q25 21 24 17Z',p.paper)}
  {rr(5,37,35,3,1.5,p.main)}
  {kind==='sari'?<>{rr(9,28,19,3,1.5,p.warm)}{[11,17,23].map((x,i)=><G key={x}>{rr(x,22,4,5,1.2,i===1?p.warm:p.main)}</G>)}{rr(4,34,6,5,2,p.deep)}{leaf(7,35,-22)}</>:<>{rr(17,2,12,7,3,p.pale)}{line('M20 5h6',p.deep,1.5)}</>}
 </>;
 const drawings:Record<string,React.ReactNode>={
  counter:<>
   {rr(22,8,16,20,4,p.window)}{rr(24,10,12,15,2,p.paper)}
   {shape('M9 25Q9 17 16 17H21Q28 17 28 25V29H9Z',p.main)}
   {shape('M12 11Q10 3 18 3Q26 3 25 11L23 16H13Z',p.deep)}
   {dot(18,11,5.5,p.warm)}{shape('M12 9Q12 3 18 3Q24 3 25 9Q21 7 19 5Q17 9 12 9Z',p.deep)}
   {line('M16 12q2 2 4 0',p.deep,1)}
   {rr(26,19,12,7,2,p.deep)}{rr(28,20,8,4,1.2,p.window)}
   {rr(5,26,35,13,4,p.main)}{rr(3,24,39,6,3,p.paper)}
   {rr(9,32,27,4,2,p.deep)}{line('M22 32v4',p.pale,1)}
  </>,
  bank:<>
   {rr(7,15,30,20,3,p.pale)}
   {shape('M4 13Q3 11 6 9L19 2Q22 0 25 2L38 9Q42 12 39 15H5Q3 15 4 13Z',p.deep)}
   {shape('M10 11L22 5L34 11Z',p.paper)}
   {[11,19,27].map(x=><G key={x}>{rr(x,16,5,16,2,p.paper)}{rr(x-1,15,7,3,1.5,p.main)}</G>)}
   {rr(6,32,32,4,2,p.main)}{rr(3,36,38,4,2,p.deep)}
   {dot(22,9,1.5,p.main)}
  </>,
  globe:<>
   {dot(22,21,17,p.main)}
   {shape('M8 12Q12 5 20 5L24 9L22 13L15 15L15 20L10 22L5 18Z M26 6Q35 9 38 17L33 20L29 16L25 17L25 11Z M20 21L26 20L31 24L28 30L25 34L21 31L22 26L18 24Z',p.pale)}
   {line('M7 21H37M22 5C13 13 13 29 22 37M22 5C31 13 31 29 22 37',p.paper,.95)}
   {line('M4 31C-1 29 7 20 14 17M9 34C20 39 42 24 42 16',p.deep,2.1)}
   {shape('M38 14Q38 12 40 12L43 14Q44 15 43 17L40 20Q39 21 38 19L39 16Z',p.deep)}
  </>,
  mobile:<>
   {rr(9,3,27,36,6,p.deep)}{rr(12,6,21,29,4,p.main)}
   {rr(15,9,15,13,3,p.paper)}
   {shape('M17 18L22 13L27 15V20H17Z',p.pale)}
   {rr(17,25,11,3,1.5,p.deep)}
   {rr(15,31,15,2,1,p.paper)}
   {rr(19,26,7,5,1,p.warm)}
  </>,
  convenience:shop('convenience'),
  sari:shop('sari'),
  coin:<>
   {rr(5,28,34,11,5,p.deep)}{rr(8,26,28,9,4.5,p.main)}
   <Ellipse cx="22" cy="25" rx="10" ry="6" fill={p.warm}/>
   <Ellipse cx="22" cy="25" rx="6" ry="3.3" fill={p.paper}/>
   {shape('M12 11Q12 9 15 8L20 5Q22 4 24 5L29 8Q32 9 32 11L23 23Q22 24 21 23Z',p.warm)}
   {shape('M12 11H32L22 22Z',p.paper)}
   {line('M17 11l5 11 5-11M16 7l1 4h10l1-4',p.main,1.1)}
   {dot(35,7,2,p.accent)}
  </>,
  payment:<>
   <G transform="rotate(-12 16 25)">{rr(3,16,27,19,4,p.main)}{rr(3,20,27,4,1,p.deep)}{rr(7,28,6,3,1,p.paper)}</G>
   <G transform="rotate(8 27 21)">
    {shape('M20 2H33Q35 2 35 5V15H20Z',p.paper)}
    {line('M23 6h8M23 9h6',p.main,1)}
    {rr(14,10,26,29,5,p.deep)}{rr(17,14,20,15,3,p.paper)}
    {dot(27,21,5.5,p.main)}{line('m24 21 2 2 4-4',p.paper,1.7)}
    {rr(20,32,14,3,1.5,p.main)}
   </G>
  </>,
  cart:<>
   {shape('M8 16Q8 9 15 9Q16 3 20 4Q24 5 23 12L27 12Q29 4 35 6Q38 10 35 16Z',p.main)}
   {rr(25,7,9,16,2,p.paper)}
   {dot(16,16,6,p.warm)}
   {shape('M7 17Q7 15 10 15H36Q39 15 37 19L32 30Q31 33 27 33H15Q11 33 10 29Z',p.deep)}
   {line('M14 19l2 9M23 19v10M32 19l-2 9M12 23h22',p.pale,2)}
   {line('M4 12h5l6 23h17',p.main,2.6)}
   {dot(17,37,3.4,p.deep)}{dot(31,37,3.4,p.deep)}
  </>,
  department:<>
   {rr(6,10,33,28,7,p.pale)}
   {rr(10,15,25,19,4,p.window)}
   {rr(15,22,15,16,6,p.main)}
   {line('M22.5 23v13M11 20h23M13 16v4M32 16v4',p.paper,1.5)}
   {rr(15,2,15,13,4,p.deep)}
   {shape('M18 7H27L28 12H17Z',p.paper)}{line('M20 7V6Q22.5 3 25 6V7',p.paper,1)}
   {rr(4,37,37,3,1.5,p.deep)}
  </>,
  medical:<>
   {rr(6,13,28,25,4,p.pale)}{rr(9,18,22,17,3,p.window)}
   {rr(13,3,14,13,4,p.deep)}
   {rr(18,5,4,9,1.5,p.paper)}{rr(15.5,7.5,9,4,1.5,p.paper)}
   {rr(5,15,30,5,2.5,p.main)}
   {rr(12,23,6,9,2,p.paper)}{rr(20,24,6,8,2,p.main)}
   {rr(28,25,13,15,3.5,p.deep)}{rr(29,22,11,5,2,p.paper)}
   {rr(30,29,9,7,2,p.paper)}{line('M34.5 30.5v4M32.5 32.5h4',p.deep,1.2)}
  </>,
  truck:<>
   {rr(16,9,25,23,5,p.pale)}
   {shape('M4 21L10 13Q12 11 16 11H20V34H5Q2 34 2 30V25Q2 22 4 21Z',p.main)}
   {shape('M7 21L12 15H17V22H7Z',p.paper)}
   {rr(2,29,39,5,2.5,p.deep)}
   {dot(11,34,5,p.deep)}{dot(11,34,2,p.paper)}
   {dot(33,34,5,p.deep)}{dot(33,34,2,p.paper)}
   {shape('M27 14L35 18L35 25L27 29L21 25V18Z',p.main)}
   {line('M21 18l6 4 8-4M27 22v7',p.paper,1.1)}
   {rr(3,25,5,3,1.5,p.warm)}
  </>,
  gas:<>
   {rr(5,4,35,7,3.5,p.deep)}{rr(8,10,29,4,2,p.paper)}
   {rr(14,14,17,24,5,p.main)}
   {rr(17,17,11,8,2,p.paper)}
   {shape('M22.5 26Q18 31 19 33Q20 36 22.5 36Q26 36 26 33Q26 31 22.5 26Z',p.paper)}
   {line('M31 18Q39 16 38 23V30Q38 35 34 34',p.deep,2.6)}
   {rr(34,16,5,10,2.5,p.deep)}
   {rr(10,37,26,3,1.5,p.deep)}
  </>,
  retail:<>
   {shape('M7 14Q7 11 10 11H28Q31 11 31 15L33 35Q33 39 29 39H9Q5 39 5 35Z',p.deep)}
   {line('M13 13V9Q13 2 19 2Q25 2 25 9V13',p.main,3)}
   {shape('M24 20Q24 18 27 18H36Q39 18 40 21L42 36Q42 40 38 40H25Q22 40 22 36Z',p.warm)}
   {line('M28 20v-4q0-5 4-5 4 0 4 5v4',p.paper,2.5)}
   {shape('M9 18L15 15L19 21L13 26L8 23Z',p.paper)}
   {dot(13,18.5,1.1,p.main)}
  </>,
  barcode:<>
   <G transform="rotate(-8 22 21)">
    {rr(3,8,38,27,5,p.main)}{rr(4,6,36,26,5,p.paper)}
    {line('M8 15v-4h5M31 11h5v4M8 24v4h5M31 28h5v-4',p.deep,1.7)}
    {[13,17,20,24,27,31].map((x,i)=><G key={x}>{rr(x,13,i%2===0?1.8:1.1,13,.55,p.deep)}</G>)}
   </G>
  </>,
 };
 return <Svg width={size} height={size} viewBox="0 0 64 64" accessible={false}>
  <Defs><LinearGradient id={id+'halo'} x1="8%" y1="0%" x2="95%" y2="100%"><Stop offset="0%" stopColor={dark?'#344733':'#F0F5EA'}/><Stop offset="100%" stopColor={dark?'#243324':'#D9E7D1'}/></LinearGradient></Defs>
  <Ellipse cx="32" cy="33" rx="29" ry="26" fill={'url(#'+id+'halo)'}/>
  <G transform="translate(9 10) scale(1.05)">{drawings[name]??drawings.retail}</G>
 </Svg>;
}
