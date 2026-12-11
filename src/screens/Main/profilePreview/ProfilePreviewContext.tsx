import React,{createContext,useContext,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import Svg,{Ellipse,G,Path,Rect,Circle} from 'react-native-svg';
import {ACCENT,Pill,type Palette} from './profilePrimitives';

export type BodyAvatar={skin:string;hair:string;build:'Slim'|'Regular'|'Broad';height:150|165|180|195;hairStyle:'Short'|'Long'|'Bald'};
export const DEFAULT_BODY:BodyAvatar={skin:'#C18B69',hair:'#392A29',build:'Regular',height:165,hairStyle:'Short'};
import type {HomeDesignPreviewModel} from '../home/discovery/useHomeDesignPreview';
type Recognition={received:number;granted:number};
type State={avatar:BodyAvatar|null;saveAvatar:(value:BodyAvatar)=>void;recognition:Recognition;wishModel?:HomeDesignPreviewModel};
const fallback:State={avatar:null,saveAvatar:()=>{},recognition:{received:0,granted:0}};
const Context=createContext<State>(fallback);
/** Home-scoped, entirely local design state. Never uploads a body or changes account data. */
export function ProfilePreviewProvider({scope,recognition,wishModel,children}:{scope:string;recognition:Recognition;wishModel:HomeDesignPreviewModel;children:React.ReactNode}){
 const [saved,setSaved]=useState<{scope:string;avatar:BodyAvatar}|null>(null);
 return <Context.Provider value={{avatar:saved?.scope===scope?saved.avatar:null,saveAvatar:avatar=>setSaved({scope,avatar}),recognition,wishModel}}>{children}</Context.Provider>;
}
export function useProfilePreview(){return useContext(Context);}
export function BodyFigure({avatar=DEFAULT_BODY,width=132,height=250,top='#E8DBE5'}:{avatar?:BodyAvatar;width?:number;height?:number;top?:string}){
 const body=avatar.build==='Slim'?.84:avatar.build==='Broad'?1.15:1;
 const leg=avatar.height===150?.9:avatar.height===165?1:avatar.height===180?1.08:1.15;
 return <Svg width={width} height={height} viewBox="0 0 160 310" accessibilityLabel="Head to toe avatar illustration">
  <Ellipse cx="80" cy="296" rx="47" ry="7" fill="#8A778B" opacity=".16"/>
  <G transform={'translate(80 0) scale('+body+' 1) translate(-80 0)'}>
   {avatar.hairStyle==='Long'?<Path d="M53 42Q49 12 80 12Q111 12 109 44L115 93Q80 106 45 93Z" fill={avatar.hair}/>:null}
   <Path d="M70 53H90V79H70Z" fill={avatar.skin}/><Ellipse cx="80" cy="34" rx="23" ry="29" fill={avatar.skin}/>
   {avatar.hairStyle!=='Bald'?<Path d="M57 35Q49 5 80 5Q112 6 103 35L94 21Q77 31 59 25Z" fill={avatar.hair}/>:null}
   <Circle cx="72" cy="35" r="1.6" fill="#30232A"/><Circle cx="88" cy="35" r="1.6" fill="#30232A"/><Path d="M75 47Q80 50 85 47" fill="none" stroke="#754B49" strokeWidth="1.2"/>
   <Path d="M55 77Q40 79 36 104L25 167Q23 179 31 182Q39 183 42 171L56 120M105 77Q120 79 124 104L135 167Q137 179 129 182Q121 183 118 171L104 120" fill={avatar.skin}/>
   <Path d="M68 70Q80 80 92 70L113 82L123 116L106 122L102 165H58L54 122L37 116L47 82Z" fill={top} stroke="#A99BAA" strokeWidth=".8"/>
   <G transform={'translate(0 161) scale(1 '+leg+') translate(0 -161)'}>
    <Path d="M57 158H103L100 222L95 273H83L80 218L77 273H65L60 222Z" fill="#6C667C" stroke="#555064" strokeWidth=".8"/>
    <Path d="M65 270H77L77 280Q62 289 49 284Q46 279 65 270ZM83 270H95Q114 279 111 284Q98 289 83 280Z" fill="#393541"/>
   </G>
  </G>
 </Svg>;
}
export function BodyAvatarEditor({c,initial,onSave}:{c:Palette;initial:BodyAvatar|null;onSave:(a:BodyAvatar)=>void}){
 const [draft,setDraft]=useState(initial??DEFAULT_BODY);
 const change=<K extends keyof BodyAvatar,>(key:K,value:BodyAvatar[K])=>setDraft(p=>({...p,[key]:value}));
 const colors=(key:'skin'|'hair',values:string[])=> <View style={{flexDirection:'row',gap:10,flexWrap:'wrap'}}>{values.map((color,i)=><Pressable key={color} accessibilityRole="radio" accessibilityLabel={key+' tone '+(i+1)} accessibilityState={{checked:draft[key]===color}} onPress={()=>change(key,color)} style={{width:32,height:32,borderRadius:16,backgroundColor:color,borderWidth:draft[key]===color?3:1,borderColor:draft[key]===color?c.accent:c.line}}/>)}</View>;
 return <View style={{gap:12}}><View style={{alignItems:'center',backgroundColor:c.pink,borderRadius:14,padding:12}}><BodyFigure avatar={draft} width={144} height={270}/></View>
 <Text style={{fontSize:13,color:c.ink}}>Skin tone</Text>{colors('skin',['#F0C8AA','#D6A17D','#C18B69','#9A6045','#674435','#412B25'])}
 <Text style={{fontSize:13,color:c.ink}}>Hair</Text>{colors('hair',['#241C22','#604235','#91674A','#C3A477','#A5A0A4'])}<View style={{flexDirection:'row',gap:7,flexWrap:'wrap'}}>{(['Short','Long','Bald'] as const).map(v=><Pill key={v} c={c} label={v} selected={draft.hairStyle===v} onPress={()=>change('hairStyle',v)}/>)}</View>
 <Text style={{fontSize:13,color:c.ink}}>Body build</Text><View style={{flexDirection:'row',gap:7,flexWrap:'wrap'}}>{(['Slim','Regular','Broad'] as const).map(v=><Pill key={v} c={c} label={v} selected={draft.build===v} onPress={()=>change('build',v)}/>)}</View>
 <Text style={{fontSize:13,color:c.ink}}>Height</Text><View style={{flexDirection:'row',gap:7,flexWrap:'wrap'}}>{([150,165,180,195] as const).map(v=><Pill key={v} c={c} label={v+' cm'} selected={draft.height===v} onPress={()=>change('height',v)}/>)}</View>
 <Pressable testID="profile-save-body-avatar" accessibilityRole="button" onPress={()=>onSave(draft)} style={{minHeight:43,borderRadius:20,backgroundColor:ACCENT,justifyContent:'center',alignItems:'center'}}><Text style={{color:'#FFF',fontSize:14}}>Save preview avatar</Text></Pressable>
 <Text style={{fontSize:11,color:c.muted,lineHeight:16}}>Design illustration only. No photo, body scan, accurate fit prediction or actual garment rendering is connected.</Text></View>;
}
