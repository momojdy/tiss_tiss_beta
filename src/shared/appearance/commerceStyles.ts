import {createContext,useContext,useMemo} from 'react';
import {useMainAppearance} from './useAppearance';
import {MAIN_DARK,mainDarkColor} from './mainStyles';

// Main commerce only. No OS theme detection and no feature preference writes.
export const COMMERCE_DARK={...MAIN_DARK,amber:'#3B3021',lavender:'#D5B7DF',green:'#86C9AE',danger:'#F48B9A'} as const;
const explicitForeground:Record<string,string>={'#605567':MAIN_DARK.muted,'#765b2f':'#E8C994','#8a673c':'#E8C994','#34765e':COMMERCE_DARK.green,'#be4456':COMMERCE_DARK.danger,'#a789b1':COMMERCE_DARK.lavender};
const normalize=(color:string)=>{const c=color.toLowerCase().replace(/\s+/g,'');return /^#[0-9a-f]{3}$/.test(c)?'#'+[...c.slice(1)].map(x=>x+x).join(''):c;};
export function commerceColor(value:unknown,key:string):unknown{
 if(typeof value!=='string')return value;
 const c=normalize(value);
 if(key==='color'||key==='tintColor'){
  if(explicitForeground[c])return explicitForeground[c];
  return mainDarkColor(value,key);
 }
 if(key!=='backgroundColor'&&key!=='borderColor'&&!/^border.*Color$/.test(key))return value;
 const border=key!=='backgroundColor';
 if(c==='#ffffff')return border?MAIN_DARK.line:MAIN_DARK.surface;
 if(/^#[0-9a-f]{6}$/.test(c)){
  const [r,g,b]=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)),hi=Math.max(r,g,b),lo=Math.min(r,g,b);
  if(r>=230&&g>=210&&b>=170&&r-g<=40&&g-b>10&&r>b)return border?MAIN_DARK.line:COMMERCE_DARK.amber;
  if(r>=230&&b>=190&&g>=170&&r>g&&b>g)return border?MAIN_DARK.line:MAIN_DARK.pink;
  if(lo>=218&&hi-lo<=40)return border?MAIN_DARK.line:MAIN_DARK.raised;
 }
 return mainDarkColor(value,key);
}
export function commerceStyles<T extends Record<string,object>>(light:T,dark:boolean):T{
 if(!dark)return light;
 return Object.fromEntries(Object.entries(light).map(([name,style])=>[name,Object.fromEntries(Object.entries(style).map(([key,value])=>[key,commerceColor(value,key)]))])) as T;
}
export function commercePalette<T extends Record<string,string>>(light:T,dark:boolean):T{
 if(!dark)return light;
 return {...light,background:MAIN_DARK.background,bg:MAIN_DARK.background,surface:MAIN_DARK.surface,soft:MAIN_DARK.raised,line:MAIN_DARK.line,ink:MAIN_DARK.ink,muted:MAIN_DARK.muted,pink:MAIN_DARK.pink,blush:MAIN_DARK.pink,cream:COMMERCE_DARK.amber,lavender:COMMERCE_DARK.lavender,accent:MAIN_DARK.accent,magenta:MAIN_DARK.accent,green:COMMERCE_DARK.green,danger:COMMERCE_DARK.danger,red:COMMERCE_DARK.danger} as T;
}
export const GeneralLiveTypographyContext=createContext(false);
export function generalLiveTypography<S extends Record<string,object>>(styles:S):S{
 return Object.fromEntries(Object.entries(styles).map(([name,style])=>{
  const values=style as Record<string,unknown>;
  const heavy=values.fontWeight==='bold'||Number(values.fontWeight)>=600;
  if(!heavy)return [name,style];
  const large=typeof values.fontSize==='number'&&values.fontSize>20;
  return [name,{...values,fontWeight:'400',...(large?{fontSize:20,...(typeof values.lineHeight==='number'?{lineHeight:Math.min(values.lineHeight,26)}:{})}:{})}];
 })) as S;
}
export function useCommerceTheme<S extends Record<string,object>,P extends Record<string,string>>(light:S,palette:P){
 const {dark}=useMainAppearance();
 const live=useContext(GeneralLiveTypographyContext);
 const styles=useMemo(()=>{const themed=commerceStyles(light,dark);return live?generalLiveTypography(themed):themed;},[light,dark,live]);
 const colors=useMemo(()=>commercePalette(palette,dark),[palette,dark]);
 return {styles,colors,dark};
}
