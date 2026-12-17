import { useManagedAccountCopy } from "../../../lib/useManagedAccountCopy";
import React,{useState} from 'react';
import {Image,Pressable,ScrollView,Switch,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {ACCENT,Glyph,Header,Row,photos,s,type Palette} from './profilePrimitives';
import {FILTERS,MEDIA,RECORDS,filterMedia,toggleSelection,type Filter,type Privacy,type RecordKey,type Route} from './profilePreviewModel';
import {useProfilePreview} from './ProfilePreviewContext';
export function PrivacyPage({c,prefs,setPrefs,back,more}:{c:Palette;prefs:Privacy;setPrefs:React.Dispatch<React.SetStateAction<Privacy>>;back:()=>void;more:()=>void}){
  const accountCopy = useManagedAccountCopy("dictionary.account.me.profiletools");

 const {wishModel}=useProfilePreview();const insets=useSafeAreaInsets();const change=<K extends keyof Privacy,>(key:K,value:Privacy[K])=>setPrefs(p=>({...p,[key]:value}));
 const label=(t:string)=><Text style={[s.groupLabel,{color:c.muted}]}>{t}</Text>;
 const radio=<K extends 'works'|'liked'|'messages'|'membership'|'moments',>(key:K,options:readonly Privacy[K][])=>options.map(option=><Pressable key={option} onPress={()=>change(key,option)} accessibilityRole="radio" accessibilityState={{checked:prefs[key]===option}} style={[s.row,{backgroundColor:c.surface,borderBottomColor:c.line}]}><Text style={{fontSize:13,color:c.ink,flex:1}}>{option}</Text><View style={{width:18,height:18,borderRadius:9,borderWidth:1,borderColor:prefs[key]===option?c.accent:c.muted,backgroundColor:prefs[key]===option?ACCENT:'transparent',alignItems:'center',justifyContent:'center'}}>{prefs[key]===option?<Glyph name="check" color="#FFF" size={12}/>:null}</View></Pressable>);
 const toggle=(key:'highlights'|'reviewEntry'|'relationships'|'activity'|'direct'|'recommended',t:string)=><View style={[s.row,{backgroundColor:c.surface,borderBottomColor:c.line}]}><Text style={{fontSize:13,color:c.ink,flex:1}}>{t}</Text><Switch accessibilityLabel={t} value={prefs[key]} onValueChange={v=>change(key,v)} trackColor={{false:c.line,true:ACCENT}} thumbColor="#FFF"/></View>;
 return <View style={{flex:1,backgroundColor:c.bg}}><Header title={accountCopy("copy_54345f962d13", "Privacy settings")} c={c} back={back}/><ScrollView contentContainerStyle={{paddingBottom:insets.bottom+24}}>{label('Membership visibility')}{radio('membership',['Public','Private'])}{label('Moments visibility')}{radio('moments',['Public','Friends only','Private'])}{label('Wish discovery')}{wishModel?<View style={[s.row,{backgroundColor:c.surface,borderBottomColor:c.line}]}><View style={{flex:1}}><Text style={{fontSize:13,color:c.ink}}>{accountCopy("copy_bb0850601c52", "Public wish discovery")}</Text><Text style={{fontSize:11,lineHeight:16,color:c.muted,marginTop:3}}>{accountCopy("copy_59d1b960f667", "Off: only friends see your shared wishes, and you only see friends’ wishes. On: share and discover public wishes with other opted-in members.")}</Text></View><Switch accessibilityLabel={accountCopy("copy_bb0850601c52", "Public wish discovery")} value={wishModel.wishSession.privacy.publicDiscovery} onValueChange={value=>wishModel.updateWishes({type:'privacy',patch:{publicDiscovery:value}})} trackColor={{false:c.line,true:ACCENT}}/></View>:null}{label('Who can see content on your profile')}{radio('works',['Everyone','Followers','Only me'])}{label('Who can see content you liked')}{radio('liked',['Everyone','Only me'])}{label('Animated background cards')}{toggle('highlights','Show animated cards on my profile')}{label('Profile access from reviews')}{toggle('reviewEntry','Allow people to open my profile from reviews')}{label('Private messages')}{radio('messages',['Off','Everyone','Followers','Following'])}{label('Relationships')}{toggle('relationships','Allow people to see followers and following')}{label('Interactions')}{toggle('activity','Activity status and interaction visibility')}{label('Social notifications')}{toggle('direct','Direct activity')}{toggle('recommended','Recommended interactions')}<Pressable onPress={more} style={{padding:18,alignItems:'center'}}><Text style={{color:c.accent,fontSize:12}}>{accountCopy("copy_aa4600a9689f", "More privacy settings ›")}</Text></Pressable></ScrollView></View>;
}
export function MediaPage({back,selected,setSelected,onNext}:{back:()=>void;selected:string[];setSelected:(v:string[])=>void;onNext:()=>void}){
  const accountCopy = useManagedAccountCopy("dictionary.account.me.profiletools");

 const insets=useSafeAreaInsets(),{width}=useWindowDimensions();const [filter,setFilter]=useState<Filter>('All');const [mode,setMode]=useState('Album');const [albums,setAlbums]=useState(false);const [album,setAlbum]=useState('Recents');const media=filterMedia(album==='Favorites'?MEDIA.slice(0,9):MEDIA,filter);
 return <View style={{flex:1,backgroundColor:'#111014',paddingTop:insets.top+4}}><View style={[s.inline,{paddingHorizontal:5,height:43,gap:3}]}><Pressable onPress={back} accessibilityLabel={accountCopy("copy_f5af19314981", "Close media picker")} style={{width:30,height:40,justifyContent:'center',alignItems:'center'}}><Glyph name="close" color="#FFF"/></Pressable><Pressable onPress={()=>setAlbums(!albums)}><Text style={{fontSize:12,color:'#FFF'}}>{album} ⌄</Text></Pressable><View style={{flex:1}}/>{FILTERS.map(t=><Pressable key={t} testID={'profile-media-'+t} onPress={()=>setFilter(t)} accessibilityRole="tab" accessibilityState={{selected:filter===t}} style={{paddingHorizontal:5,paddingVertical:6,borderRadius:15,backgroundColor:filter===t?'#FFF':'transparent'}}><Text style={{fontSize:10,color:filter===t?'#171317':'#FFF'}}>{t}</Text></Pressable>)}</View>{albums?<View style={{backgroundColor:'#312C33',padding:12,gap:12}}>{['Recents','Favorites'].map(t=><Pressable key={t} onPress={()=>{setAlbum(t);setAlbums(false);}}><Text style={{color:'#FFF'}}>{t}</Text></Pressable>)}</View>:null}
 {mode==='Album'?<ScrollView contentContainerStyle={{flexDirection:'row',flexWrap:'wrap',gap:2,paddingBottom:12}}>{media.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityState={{selected:selected.includes(item.id)}} accessibilityLabel={'Sample '+item.kind+' '+item.id} onPress={()=>setSelected(toggleSelection(selected,item.id))} style={{width:(width-4)/3,aspectRatio:1}}><Image source={photos[item.photo]} style={{width:'100%',height:'100%'}}/><View style={[s.selection,{backgroundColor:selected.includes(item.id)?ACCENT:'#0004'}]}>{selected.includes(item.id)?<Text style={{fontSize:11,color:'#FFF'}}>{selected.indexOf(item.id)+1}</Text>:null}</View>{item.kind!=='photo'?<Text style={{position:'absolute',bottom:4,right:4,fontSize:10,color:'#FFF',backgroundColor:'#0007',padding:2}}>{item.kind==='live'?'LIVE':item.duration}</Text>:null}</Pressable>)}</ScrollView>:<View style={{flex:1,alignItems:'center',justifyContent:'center',gap:12}}><Glyph name="camera" size={60} color="#AAA"/><Text style={{color:'#CCC',fontSize:13}}>{accountCopy("copy_06cc3b14a4df", "Camera unavailable")}</Text><Pressable accessibilityLabel={accountCopy("copy_bfb1db85dfb7", "Simulate capture")} onPress={()=>{setSelected(toggleSelection(selected,MEDIA[0].id));setMode('Album');}} style={{width:65,height:65,borderRadius:33,borderColor:'#FFF',borderWidth:3,backgroundColor:'#FFFFFF33'}}/></View>}
 <View style={{paddingBottom:insets.bottom+10,paddingTop:10,paddingHorizontal:12,backgroundColor:'#111014'}}><View style={{flexDirection:'row',justifyContent:'center',gap:20,alignItems:'center'}}>{['Record video','Take photo','Album'].map(t=><Pressable key={t} onPress={()=>setMode(t)} style={{paddingVertical:8,alignItems:'center'}}><Text style={{color:mode===t?'#FFF':'#AAA',fontSize:12}}>{t}</Text><View style={{width:16,height:2,marginTop:4,backgroundColor:mode===t?'#FFF':'transparent'}}/></Pressable>)}</View>{selected.length?<Pressable accessibilityRole="button" onPress={onNext} style={[s.primary,{backgroundColor:ACCENT}]}><Text style={{color:'#FFF',fontSize:13}}>{accountCopy("copy_f112255329f3", "Next (")}{selected.length})</Text></Pressable>:null}</View></View>;
}
export function RecordPage({route,c,values,save,back}:{route:Route;c:Palette;values:Partial<Record<RecordKey,string>>;save:(key:RecordKey,value:string)=>void;back:()=>void}){
  const accountCopy = useManagedAccountCopy("dictionary.account.me.profiletools");

 const record=RECORDS.find(r=>r[0]===route.record)!;const [value,setValue]=useState<string>(values[record[0]]??record[3]);
 return <View style={{flex:1,backgroundColor:c.bg}}><Header title={record[1]} c={c} back={back}/><View style={{padding:14,gap:12}}><Text style={{fontSize:15,color:c.ink}}>{record[2]}</Text><TextInput value={value} onChangeText={setValue} placeholder={accountCopy("copy_686ac0ba5487", "Enter a value")} placeholderTextColor={c.muted} style={[s.input,{backgroundColor:c.surface,color:c.ink,borderColor:c.line}]}/><Pressable onPress={()=>{save(record[0],value);back();}} style={[s.primary,{backgroundColor:ACCENT}]}><Text style={{color:'#FFF'}}>{accountCopy("copy_1509f561f241", "Save")}</Text></Pressable></View></View>;
}
export function ComposePage({ c, selected, back, publish, signature, draft }: {
  c: Palette; selected: string[]; back: () => void; signature?: string | null;
  publish: (caption: string, privateWork: boolean, signature?: string) => void;
  draft?: { image?: string; saving: boolean; error: string; t: (source: string) => string };
}) {
  const accountCopy = useManagedAccountCopy("dictionary.account.me.profiletools");

  const [caption, setCaption] = useState('');
  const [privateWork, setPrivateWork] = useState(!!draft);
  const [signed, setSigned] = useState(false);
  const insets = useSafeAreaInsets();
  const t = draft?.t ?? ((source: string) => source);
  const disabled = !!draft && (draft.saving || !caption.trim());

  return <View style={{ flex: 1, backgroundColor: c.bg }}>
    <Header title={accountCopy("copy_04cf56a00915", t('Create a work'))} c={c} back={back} />
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 12, paddingBottom: insets.bottom + 12, gap: 12 }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 5 }}>
        {draft?.image ? <Image source={{ uri: draft.image }} style={{ width: 82, height: 92, borderRadius: 6 }} /> :
          selected.map(id => <Image key={id} source={photos[MEDIA.find(item => item.id === id)?.photo ?? 0]} style={{ width: 82, height: 92, borderRadius: 6 }} />)}
      </View>
      <TextInput multiline value={caption} onChangeText={setCaption} maxLength={draft ? 1000 : undefined} editable={!draft?.saving}
        placeholder={accountCopy("copy_81f4d52ad514", t('Write a caption'))} placeholderTextColor={c.muted}
        style={[s.input, { minHeight: 96, backgroundColor: c.surface, color: c.ink, borderColor: c.line }]} />
      <View style={s.inline}>
        <Text style={{ color: c.ink, flex: 1 }}>{accountCopy("copy_8e7b1ba313aa", t('Private work'))}</Text>
        <Switch accessibilityLabel={accountCopy("copy_8e7b1ba313aa", t('Private work'))} value={privateWork} onValueChange={setPrivateWork} disabled={draft?.saving} trackColor={{ true: ACCENT, false: c.line }} />
      </View>
      {signature ? <View style={s.inline}>
        <Text style={{ color: c.ink, flex: 1 }}>{accountCopy("copy_72cd15e062e8", t('Add creator signature'))}</Text>
        <Switch accessibilityLabel={accountCopy("copy_72cd15e062e8", t('Add creator signature'))} value={signed} onValueChange={setSigned} disabled={draft?.saving} trackColor={{ true: ACCENT, false: c.line }} />
      </View> : null}
      <Pressable accessibilityRole="button" disabled={disabled} accessibilityState={{ disabled, busy: draft?.saving }}
        onPress={() => publish(caption, privateWork, signed ? signature ?? undefined : undefined)}
        style={[s.primary, { backgroundColor: ACCENT, opacity: disabled ? 0.55 : 1 }]}>
        <Text style={{ color: '#FFF' }}>{accountCopy("copy_64acf597767b", t('Save work'))}</Text>
      </Pressable>
      {draft?.error ? <Text accessibilityRole="alert" style={{ color: c.ink }}>{t(draft.error)}</Text> : null}
      {!draft ? <Text style={{ color: c.muted, fontSize: 11 }}>{accountCopy("copy_57ff98df210b", "Saved in this Works preview.")}</Text> : null}
    </ScrollView>
  </View>;
}
