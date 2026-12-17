import {useManagedScreenText} from '../../../lib/useManagedAccountCopy';
import React,{createContext,useContext,useState} from 'react';
import {Pressable,Text,View} from 'react-native';
import Svg,{Defs,Ellipse,G,Path,Rect,RadialGradient,LinearGradient,Stop} from 'react-native-svg';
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
/** Sculpted, shaded vector mannequin. The existing avatar controls remain the source of its appearance. */
function mixBodyColor(hex:string,other:string,amount:number){
 const rgb=(v:string)=>{const h=v.replace(/^#/,'');const full=h.length===3?h.split('').map(x=>x+x).join(''):h;return /^[\da-f]{6}$/i.test(full)?[0,2,4].map(i=>parseInt(full.slice(i,i+2),16)):[232,219,229]};
 const a=rgb(hex),b=rgb(other);
 return '#'+a.map((v,i)=>Math.round(v+(b[i]-v)*amount).toString(16).padStart(2,'0')).join('');
}
export function BodyFigure({avatar=DEFAULT_BODY,width=132,height=250,top='#E8DBE5',mannequin=false}:{avatar?:BodyAvatar;width?:number;height?:number;top?:string;mannequin?:boolean}){
 const uid='body'+React.useId().replace(/[^a-z0-9]/gi,'');
 const id=(key:string)=>uid+key,fill=(key:string)=>'url(#'+id(key)+')';
 const body=avatar.build==='Slim'?.88:avatar.build==='Broad'?1.12:1;
 const leg=avatar.height===150?.94:avatar.height===165?1:avatar.height===180?1.045:1.085;
 const baseY=166+(289-166)*leg+5;
 const skin=mannequin?'#F1F0F5':avatar.skin,hair=mannequin?'#E4E2EB':avatar.hair,shirt=mannequin?'#F7F6FA':top,bottom=mannequin?'#F1EFF5':'#716A80';
 const shade=(v:string,a:number)=>mixBodyColor(v,'#454054',a),light=(v:string,a:number)=>mixBodyColor(v,'#FFFFFF',a);
 const tube=(key:string,color:string,reverse=false)=><LinearGradient id={id(key)} x1={reverse?'100%':'0%'} y1="0%" x2={reverse?'0%':'100%'} y2="12%"><Stop offset="0%" stopColor={shade(color,.14)}/><Stop offset="24%" stopColor={light(color,.37)}/><Stop offset="49%" stopColor={light(color,.12)}/><Stop offset="78%" stopColor={shade(color,.10)}/><Stop offset="100%" stopColor={shade(color,.30)}/></LinearGradient>;
 return <Svg width={width} height={height} viewBox="0 0 160 321" accessibilityLabel="Sculpted head-to-toe avatar illustration">
 <Defs>
  {tube('skin',skin)}{tube('skinR',skin,true)}{tube('shirt',shirt)}{tube('bottom',bottom)}{tube('bottomR',bottom,true)}{tube('shoe','#46404D')}
  <RadialGradient id={id('face')} cx="33%" cy="28%" rx="80%" ry="82%"><Stop offset="0%" stopColor={light(skin,.58)}/><Stop offset="45%" stopColor={light(skin,.15)}/><Stop offset="77%" stopColor={shade(skin,.12)}/><Stop offset="100%" stopColor={shade(skin,.31)}/></RadialGradient>
  <LinearGradient id={id('hair')} x1="18%" y1="0%" x2="86%" y2="100%"><Stop offset="0%" stopColor={light(hair,.44)}/><Stop offset="40%" stopColor={hair}/><Stop offset="100%" stopColor={shade(hair,.44)}/></LinearGradient>
  <LinearGradient id={id('stage')} x1="0%" y1="0%" x2="0%" y2="100%"><Stop offset="0%" stopColor="#F5F1FC"/><Stop offset="100%" stopColor="#B6A8CC"/></LinearGradient>
  <RadialGradient id={id('shadow')} cx="50%" cy="50%" rx="50%" ry="50%"><Stop offset="0%" stopColor="#51435E" stopOpacity=".30"/><Stop offset="100%" stopColor="#51435E" stopOpacity="0"/></RadialGradient>
 </Defs>
 {mannequin?<><Ellipse cx="80" cy={baseY+4} rx="76" ry="10" fill={fill('stage')}/><Ellipse cx="80" cy={baseY} rx="76" ry="9" fill="#FAF7FF" stroke="#E5DBF0" strokeWidth=".6"/></>:null}
 <Ellipse cx="80" cy={baseY-1} rx="47" ry="7" fill={fill('shadow')}/>
 <G transform={'translate(80 0) scale('+body+' 1) translate(-80 0)'}>
 {avatar.hairStyle==='Long'?<Path d="M61 25Q54 10 79 8Q105 8 105 37L111 85Q96 91 86 83L64 86L51 84Z" fill={fill('hair')}/>:null}
 <G transform={'translate(0 166) scale(1 '+leg+') translate(0 -166)'}>
  {mannequin?<><Path d="M55 158Q67 155 79 166L78 206Q74 218 72 233L69 272Q70 281 62 285L56 279Q53 259 54 245L56 220Q51 198 55 158Z" fill={fill('skin')}/><Path d="M81 166Q93 155 105 158L105 208Q105 220 102 233L105 272Q109 281 101 285L94 279Q90 262 89 245L86 224Q82 200 81 166Z" fill={fill('skinR')}/><Path d="M57 271Q65 270 70 277L70 282Q66 290 58 290L49 288Q46 286 50 283L55 278Z" fill={fill('skin')}/><Path d="M94 271Q101 269 105 276L112 282Q116 286 111 288Q100 292 94 286L90 280Z" fill={fill('skinR')}/><Path d="M55 156Q68 154 80 159Q92 154 105 156L108 202Q93 206 82 203L80 178L77 203Q63 206 52 202Z" fill={fill('bottom')}/><Path d="M53 201Q65 204 77 201M83 201Q94 204 107 201" stroke={shade(bottom,.16)} strokeWidth=".65" fill="none"/></>:<><Path d="M55 156Q68 152 80 159L78 216L72 272Q64 276 55 272L54 223Z" fill={fill('bottom')}/><Path d="M80 159Q93 152 105 156L105 222L105 272Q96 276 88 272L82 217Z" fill={fill('bottomR')}/><Path d="M56 271Q64 270 72 272L73 282Q68 289 54 289L46 286Q44 282 51 278Z" fill={fill('shoe')}/><Path d="M89 272Q98 270 105 271L111 278Q119 282 115 286Q102 290 90 286Z" fill={fill('shoe')}/></>}
  <Path d="M80 163V178" stroke={shade(bottom,.19)} strokeWidth=".7" fill="none"/>
 </G>
 <Path d="M64 50Q68 58 67 67L58 72Q79 83 102 72L92 67Q90 58 96 49Z" fill={fill('skin')}/>
 <Path d="M49 78Q41 83 38 97L32 126Q29 143 27 157L25 173Q23 182 28 187L32 188L32 179Q35 186 38 183L39 173L38 164L45 137L55 103Z" fill={fill('skin')}/>
 <Path d="M111 78Q119 83 122 97L128 126Q131 143 133 157L135 173Q137 182 132 187L128 188L128 179Q125 186 122 183L121 173L122 164L115 137L105 103Z" fill={fill('skinR')}/>
 <Path d="M61 68Q66 72 80 75Q93 73 99 68L114 75Q124 81 127 106L124 116L108 119L105 155Q105 163 100 166Q80 169 60 166Q55 163 55 155L52 119L36 116L33 106Q36 81 46 75Z" fill={fill('shirt')}/>
 <Path d="M64 70Q79 86 96 70" stroke={shade(shirt,.18)} strokeWidth="1.05" strokeLinecap="round" fill="none"/>
 <Path d="M36 113L52 117M108 117L124 113M57 161Q79 164 103 161" stroke={shade(shirt,.19)} strokeWidth=".75" strokeLinecap="round" fill="none"/>
 <Path d="M51 88Q55 111 55 131M110 89Q106 110 105 132" stroke={shade(shirt,.15)} strokeWidth=".7" fill="none" opacity=".48"/>
 <Ellipse cx="60" cy="38" rx="3.8" ry="6" fill={fill('skin')}/><Ellipse cx="100" cy="38" rx="3.8" ry="6" fill={fill('skinR')}/>
 <Path d="M61 26Q62 10 80 9Q99 10 100 26L99 41Q97 54 87 61Q80 65 73 61Q63 54 61 41Z" fill={fill('face')}/>
 {avatar.hairStyle!=='Bald'?<><Path d="M60 35Q52 18 65 9Q77 3 92 8Q102 12 104 25L99 36Q97 22 90 19Q79 23 67 32L64 41Z" fill={fill('hair')}/><Path d="M62 24Q74 11 91 11M66 29Q79 19 91 16" stroke={light(hair,.63)} strokeWidth="1.15" strokeLinecap="round" fill="none" opacity=".65"/></>:null}
 {!mannequin?<><Path d="M67 35Q71 32 75 35M85 35Q89 32 93 35" stroke={shade(hair,.20)} strokeWidth="1.1" strokeLinecap="round" fill="none"/><Ellipse cx="71.5" cy="38" rx="1.5" ry="1.8" fill="#30232A"/><Ellipse cx="88.5" cy="38" rx="1.5" ry="1.8" fill="#30232A"/><Path d="M80 39L78 46L82 47" stroke={shade(skin,.23)} strokeWidth=".65" strokeLinecap="round" fill="none"/><Path d="M75 51Q80 54 85 51" stroke={shade(skin,.42)} strokeWidth=".9" strokeLinecap="round" fill="none"/></>:<Path d="M80 38Q81 45 79 47" stroke={shade(skin,.10)} strokeWidth=".8" strokeLinecap="round" fill="none"/>}
 </G>
 </Svg>;
}
export function BodyAvatarEditor({c,initial,onSave}:{c:Palette;initial:BodyAvatar|null;onSave:(a:BodyAvatar)=>void}){
 const managed=useManagedScreenText('dictionary.account.me.bodyavatareditor');
 const [draft,setDraft]=useState(initial??DEFAULT_BODY);
 const change=<K extends keyof BodyAvatar,>(key:K,value:BodyAvatar[K])=>setDraft(p=>({...p,[key]:value}));
 const colors=(key:'skin'|'hair',values:string[])=> <View style={{flexDirection:'row',gap:10,flexWrap:'wrap'}}>{values.map((color,i)=><Pressable key={color} accessibilityRole="radio" accessibilityLabel={key+' tone '+(i+1)} accessibilityState={{checked:draft[key]===color}} onPress={()=>change(key,color)} style={{width:32,height:32,borderRadius:16,backgroundColor:color,borderWidth:draft[key]===color?3:1,borderColor:draft[key]===color?c.accent:c.line}}/>)}</View>;
 return <View style={{gap:12}}><View style={{alignItems:'center',backgroundColor:c.pink,borderRadius:14,padding:12}}><BodyFigure avatar={draft} width={144} height={270}/></View>
 <Text style={{fontSize:13,color:c.ink}}>{managed("Skin tone")}</Text>{colors('skin',['#F0C8AA','#D6A17D','#C18B69','#9A6045','#674435','#412B25'])}
 <Text style={{fontSize:13,color:c.ink}}>{managed("Hair")}</Text>{colors('hair',['#241C22','#604235','#91674A','#C3A477','#A5A0A4'])}<View style={{flexDirection:'row',gap:7,flexWrap:'wrap'}}>{(['Short','Long','Bald'] as const).map(v=><Pill key={v} c={c} label={managed(v)} selected={draft.hairStyle===v} onPress={()=>change('hairStyle',v)}/>)}</View>
 <Text style={{fontSize:13,color:c.ink}}>{managed("Body build")}</Text><View style={{flexDirection:'row',gap:7,flexWrap:'wrap'}}>{(['Slim','Regular','Broad'] as const).map(v=><Pill key={v} c={c} label={managed(v)} selected={draft.build===v} onPress={()=>change('build',v)}/>)}</View>
 <Text style={{fontSize:13,color:c.ink}}>{managed("Height")}</Text><View style={{flexDirection:'row',gap:7,flexWrap:'wrap'}}>{([150,165,180,195] as const).map(v=><Pill key={v} c={c} label={v+' cm'} selected={draft.height===v} onPress={()=>change('height',v)}/>)}</View>
 <Pressable testID="profile-save-body-avatar" accessibilityRole="button" onPress={()=>onSave(draft)} style={{minHeight:43,borderRadius:20,backgroundColor:ACCENT,justifyContent:'center',alignItems:'center'}}><Text style={{color:'#FFF',fontSize:14}}>{managed("Save avatar")}</Text></Pressable>
 <Text style={{fontSize:11,color:c.muted,lineHeight:16}}>{managed("Design illustration only. No photo, body scan, accurate fit prediction or actual garment rendering is connected.")}</Text></View>;
}
