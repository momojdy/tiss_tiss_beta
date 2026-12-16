import {useMemo} from 'react';
import {useFeatureAppearance} from './useAppearance';

// Wallet's approved green family, independent of Main's magenta palette.
// Preserve branded artwork, white action labels, and white QR quiet zones.
export const WALLET_DARK={background:'#151E15',surface:'#202C20',tint:'#2D3D2B',line:'#3E503B',ink:'#E9F2E5',muted:'#AABBA5',accent:'#A5D593',action:'#365F32',danger:'#F59B98'} as const;
const foreground:Record<string,string>={
 '#1a2517':WALLET_DARK.ink,'#14181b':WALLET_DARK.ink,'#5f6b5a':WALLET_DARK.muted,
 '#5c6b57':WALLET_DARK.muted,'#9aa595':WALLET_DARK.muted,'#6c7280':WALLET_DARK.muted,
 '#879184':WALLET_DARK.muted,'#3f6b37':WALLET_DARK.accent,'#55764e':WALLET_DARK.accent,
 '#b3261e':WALLET_DARK.danger,'#d32f2f':WALLET_DARK.danger,'#a33d3d':WALLET_DARK.danger,
 '#a56a12':'#E7BE78',
 '#438c53':WALLET_DARK.accent,'#315b37':WALLET_DARK.accent,'#64815f':WALLET_DARK.accent,
 '#62705f':WALLET_DARK.muted,'#63745e':WALLET_DARK.muted,'#778371':WALLET_DARK.muted,
 '#7c8977':WALLET_DARK.muted,'#5d6d58':WALLET_DARK.muted
};
const surfaces:Record<string,string>={
 '#f5f8f3':WALLET_DARK.background,'#dce8d2':WALLET_DARK.tint,'#e6ede1':WALLET_DARK.surface,
 '#d3decb':WALLET_DARK.line,'#e4eae1':WALLET_DARK.line,'#d6ddd2':WALLET_DARK.line,
 '#ffffff':WALLET_DARK.surface,'#fff':WALLET_DARK.surface,'#fce8e7':'#442B29',
 '#1a2517':WALLET_DARK.action,'#3f6b37':WALLET_DARK.action,'#438c53':WALLET_DARK.action,
 '#f6faf5':WALLET_DARK.background,'#eff8ef':WALLET_DARK.tint,'#ecf7eb':WALLET_DARK.tint,
 '#eaf2e7':WALLET_DARK.tint,'#e2f1e0':WALLET_DARK.tint,'#eaf4e6':WALLET_DARK.tint,
 '#e0ecdb':WALLET_DARK.line,'#deebdb':WALLET_DARK.line,'#dce8d7':WALLET_DARK.line,
 '#c9dfc6':WALLET_DARK.line
};
export function walletForeground(color:string,dark:boolean):string{
 return dark?(foreground[color.toLowerCase()]??color):color;
}
export function walletStyle<T extends object>(name:string,style:T):T{
 return Object.fromEntries(Object.entries(style).map(([key,value])=>{
  if(typeof value!=='string')return [key,value];
  const c=value.toLowerCase().replace(/\s+/g,'');
  if(key==='color'||key==='tintColor')return [key,walletForeground(value,true)];
  if(key==='backgroundColor'||key==='borderColor'||/^border.*Color$/.test(key)){
   // QR artwork needs a real white quiet zone for scanning in both themes.
   if(key==='backgroundColor'&&/qrPreview|qrLargeFrame/i.test(name))return [key,value];
   if(key==='backgroundColor'&&/^rgba\(255,255,255,/.test(c))return [key,'rgba(32,44,32,'+c.split(',').at(-1)];
   if(key!=='backgroundColor'&&/^rgba\(255,255,255,/.test(c))return [key,'rgba(165,213,147,0.24)'];
   if(key==='backgroundColor'&&/^rgba\(26,37,23,/.test(c))return [key,'rgba(165,213,147,0.16)'];
   if(key==='backgroundColor'&&name==='fill'&&c==='#1a2517')return [key,WALLET_DARK.accent];
   return [key,surfaces[c]??value];
  }
  return [key,value];
 })) as T;
}
export function useWalletTheme<T extends Record<string,object>>(light:T){
 const {dark,mode}=useFeatureAppearance('wallet');
 const styles=useMemo(()=>dark?Object.fromEntries(Object.entries(light).map(([name,style])=>[name,walletStyle(name,style)])) as T:light,[dark,light]);
 return {styles,dark,mode};
}
