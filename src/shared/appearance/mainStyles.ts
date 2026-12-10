import {useMemo} from 'react';
import {useMainAppearance} from './useAppearance';

export const MAIN_DARK={background:'#17131B',surface:'#221C27',raised:'#2D2533',ink:'#F5EFF6',muted:'#B7ABB9',line:'#3C3341',pink:'#392336',accent:'#F485D2'} as const;
const lightHex=(value:string)=>{let hex=value.toLowerCase();if(/^#[0-9a-f]{3}$/.test(hex))hex='#'+[...hex.slice(1)].map(x=>x+x).join('');return hex;};
/** Opt-in neutral colors for Main screens. Preserve brand, artwork, dimensions and light styles. */
export function mainDarkColor(value:unknown,field:string):unknown{
 if(typeof value!=='string')return value;
 const color=lightHex(value);
 if(color==='transparent')return value;
 if(field==='color'||field==='tintColor'){
  if(/^rgba?\(\s*0\s*,\s*0\s*,\s*0\s*(?:,\s*[\d.]+)?\s*\)$/.test(color))return MAIN_DARK.ink;
  if(/^#[0-9a-f]{6}$/.test(color)){
   const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16));
   const high=Math.max(r,g,b),low=Math.min(r,g,b);
   if(high<100)return MAIN_DARK.ink;
   if(high-low<55&&high<190)return MAIN_DARK.muted;
  }
  if(['#bf008e','#c2007a'].includes(color))return MAIN_DARK.accent;
  return value;
 }
 if(field==='backgroundColor'||field==='borderColor'||/^border.*Color$/.test(field)){
  const border=field!=='backgroundColor';
  if(/^rgba\(\s*255\s*,\s*255\s*,\s*255\s*,\s*([\d.]+)\s*\)$/.test(color)){
   const opacity=Number(color.match(/([\d.]+)\s*\)$/)?.[1]);if(opacity===0)return value;
   return border?'rgba(255,255,255,0.12)':'rgba(34,28,39,'+opacity+')';
  }
  if(/^#[0-9a-f]{6}$/.test(color)){
   const [r,g,b]=[1,3,5].map(i=>parseInt(color.slice(i,i+2),16)),high=Math.max(r,g,b),low=Math.min(r,g,b);
   if(low>=225&&high-low<=23)return border?MAIN_DARK.line:color==='#ffffff'?MAIN_DARK.surface:MAIN_DARK.raised;
   if(r>=240&&b>=205&&g>=180&&r>g&&b>g)return border?MAIN_DARK.line:MAIN_DARK.pink;
  }
 }
 return value;
}
export function darkMainStyle<T>(style:T):T{
 if(!style||typeof style!=='object')return style;
 if(Array.isArray(style))return style.map(item=>darkMainStyle(item)) as T;
 return Object.fromEntries(Object.entries(style).map(([k,v])=>[k,mainDarkColor(v,k)])) as T;
}
export function useMainStyles<T extends Record<string,object>>(light:T):T{
 const {dark}=useMainAppearance();
 return useMemo(()=>dark?Object.fromEntries(Object.entries(light).map(([name,value])=>[name,darkMainStyle(value)])) as T:light,[dark,light]);
}
