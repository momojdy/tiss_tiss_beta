import React,{useCallback,useEffect,useRef,useState,type ReactNode} from 'react';
import {ActivityIndicator,AppState,FlatList,Image,Pressable,ScrollView,Text,View,useWindowDimensions} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {supabase} from '../../lib/supabase';
import {decodeStickerMessage,parseStickerCatalogue,stickerAssetUrl,visibleStickerPacks,type StickerPack,type StickerItem} from './stickerCatalogue';

const base=process.env.EXPO_PUBLIC_SUPABASE_URL||'';
type Personal={recent:string[];favorites:string[]};
const emptyPersonal:Personal={recent:[],favorites:[]};
const cacheKey='wantiss.stickers.catalogue.v1';
const personalKey=(owner:string)=>'wantiss.stickers.personal.v1.'+owner;
const readPersonal=(value:string|null):Personal=>{try{const p=JSON.parse(value||'{}');return {recent:Array.isArray(p.recent)?p.recent.filter((x:unknown)=>typeof x==='string').slice(0,100):[],favorites:Array.isArray(p.favorites)?p.favorites.filter((x:unknown)=>typeof x==='string'):[]};}catch{return emptyPersonal;}};
export function StickerArtwork({assetKey,label='Wantiss sticker',size=132}:{assetKey:string;label?:string;size?:number}){
 const [failed,setFailed]=useState(false);
 useEffect(()=>setFailed(false),[assetKey]);
 if(failed)return <Pressable accessibilityRole="button" accessibilityLabel="Retry sticker image" onPress={()=>setFailed(false)} style={{width:size,height:size,justifyContent:'center',alignItems:'center'}}><Text style={{fontSize:11,color:'#827783',textAlign:'center'}}>Sticker unavailable · Retry</Text></Pressable>;
 return <Image accessibilityLabel={label} accessible source={{uri:stickerAssetUrl(base,assetKey)}} onError={()=>setFailed(true)} resizeMode="contain" style={{width:size,height:size}}/>;
}
export function StickerMessage({body}:{body:string}){
 const key=decodeStickerMessage(body);return key?<StickerArtwork assetKey={key}/>:null;
}
export function stickerMessagePreview(body:string){return body.startsWith('[wantiss-voice-v1]')?'Voice message':decodeStickerMessage(body)?'Sticker':body;}

export function WantissStickerPicker({owner,disabled,onSend,renderEmoji,onKeyboard,ink='#302631',surface='#FFFFFF',muted='#827783',dark=false}:{dark?:boolean;owner:string;disabled:boolean;onSend:(assetKey:string)=>Promise<boolean>;renderEmoji?:()=>ReactNode;onKeyboard?:()=>void;ink?:string;surface?:string;muted?:string}){
 const accent=dark?'#F485D2':'#BF008E';
 const {width,height}=useWindowDimensions();
 const [packs,setPacks]=useState<StickerPack[]>([]);
 const [tab,setTab]=useState(renderEmoji?'unicode':'');
 const [filter,setFilter]=useState<'all'|'recent'|'favorites'>('all');
 const [personal,setPersonal]=useState<Personal>(emptyPersonal);
 const personalRef=useRef<Personal>(emptyPersonal),ownerRef=useRef(owner);ownerRef.current=owner;
 const [status,setStatus]=useState<'loading'|'ready'|'error'>('loading');
 const [pending,setPending]=useState(false);const lock=useRef(false);
 const [revision,setRevision]=useState(0);
 useEffect(()=>{
  let active=true;personalRef.current=emptyPersonal;setPersonal(emptyPersonal);
  if(owner)void AsyncStorage.getItem(personalKey(owner)).then(raw=>{if(active){const p=readPersonal(raw);personalRef.current=p;setPersonal(p);}}).catch(()=>{});
  return()=>{active=false;};
 },[owner]);
 useEffect(()=>{
  let alive=true,sequence=0;let timer:ReturnType<typeof setTimeout>|undefined;let controller:AbortController|undefined;
  setPacks([]);setStatus('loading');
  const refresh=async()=>{
   const seq=++sequence;controller?.abort();if(timer)clearTimeout(timer);controller=new AbortController();
   setStatus('loading');timer=setTimeout(()=>controller?.abort(),12000);
   try{
    const {data,error}=await supabase.rpc('wantiss_sticker_catalogue').abortSignal(controller.signal);
    if(error)throw error;
    const catalogue=parseStickerCatalogue(data?.catalogue);
    if(!alive||seq!==sequence)return;
    setPacks(visibleStickerPacks(catalogue));setStatus('ready');
    void AsyncStorage.setItem(cacheKey,JSON.stringify(catalogue)).catch(()=>{});
   }catch{
    if(!alive||seq!==sequence)return;
    setStatus('error');
    try{const cached=await AsyncStorage.getItem(cacheKey);if(alive&&seq===sequence&&cached)setPacks(visibleStickerPacks(parseStickerCatalogue(JSON.parse(cached))));}catch{}
   }finally{if(seq===sequence&&timer)clearTimeout(timer);}
  };
  if(owner)void refresh();else setStatus('error');
  const sub=AppState.addEventListener('change',state=>{if(state==='active'&&owner)void refresh();});
  return()=>{alive=false;sequence++;controller?.abort();if(timer)clearTimeout(timer);sub.remove();};
 },[owner,revision]);
 const selected=packs.find(p=>p.id===tab)||(tab!=='unicode'?packs[0]:undefined);
 const list=selected?(filter==='favorites'?selected.items.filter(i=>personal.favorites.includes(i.assetKey)):filter==='recent'?personal.recent.map(k=>selected.items.find(i=>i.assetKey===k)).filter((i):i is StickerItem=>!!i):selected.items):[];
 const writePersonal=(next:Personal)=>{if(!owner||ownerRef.current!==owner)return;personalRef.current=next;setPersonal(next);void AsyncStorage.setItem(personalKey(owner),JSON.stringify(next)).catch(()=>{});};
 const favorite=(item:StickerItem)=>{const p=personalRef.current;writePersonal({...p,favorites:p.favorites.includes(item.assetKey)?p.favorites.filter(k=>k!==item.assetKey):[...p.favorites,item.assetKey]});};
 const send=async(item:StickerItem)=>{if(lock.current||disabled||status!=='ready')return;lock.current=true;setPending(true);try{if(await onSend(item.assetKey)){const p=personalRef.current;writePersonal({...p,recent:[item.assetKey,...p.recent.filter(k=>k!==item.assetKey)].slice(0,100)});}}finally{lock.current=false;setPending(false);}};
 const columns=selected?.columns||5;const cell=Math.min(76,Math.floor((width-30)/columns));
 const panelHeight=Math.max(130,Math.min(245,height*.29));
 const isUnicode=tab==='unicode'&&!!renderEmoji;
 const tabStyle=(active:boolean)=>({minWidth:54,height:42,alignItems:'center' as const,justifyContent:'center' as const,paddingHorizontal:8,borderRadius:5,backgroundColor:active?(dark?'#50324D':'#F5E4EF'):'transparent'});
 return <View style={{backgroundColor:surface}} testID="wantiss-sticker-picker">
  {isUnicode?renderEmoji?.():<View style={{height:panelHeight}}>
   <View style={{flexDirection:'row',alignItems:'center',paddingHorizontal:10,gap:14,minHeight:29}}>
    {(['all','recent','favorites'] as const).map(f=><Pressable key={f} accessibilityRole="button" accessibilityState={{selected:filter===f}} onPress={()=>setFilter(f)}><Text style={{fontSize:11,color:filter===f?accent:muted}}>{f==='all'?'All':f==='recent'?'Recent':'Favorites'}</Text></Pressable>)}
    {status==='loading'?<ActivityIndicator size="small" color={accent}/>:status==='error'?<Pressable onPress={()=>setRevision(v=>v+1)}><Text style={{color:accent,fontSize:11}}>Offline · Retry</Text></Pressable>:null}
   </View>
   {selected&&list.length?<FlatList key={selected.id+'-'+columns+'-'+filter} data={list} numColumns={columns} keyExtractor={i=>i.id} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:5,paddingBottom:6}} renderItem={({item})=><Pressable accessibilityRole="button" accessibilityLabel={'Send '+item.label} accessibilityHint="Hold to add or remove favorite" disabled={disabled||pending||status!=='ready'} onPress={()=>void send(item)} onLongPress={()=>favorite(item)} style={{flex:0,width:(100/columns)+'%' as `${number}%`,height:cell+7,alignItems:'center',justifyContent:'center',opacity:status==='error'?.65:1}}><StickerArtwork assetKey={item.assetKey} label={item.label} size={cell}/></Pressable>}/>:<View style={{flex:1,justifyContent:'center',alignItems:'center',padding:16}}><Text style={{fontSize:12,color:muted,textAlign:'center'}}>{status==='loading'?'Loading sticker collections…':status==='error'?'Stickers could not be loaded. Try again.':filter==='all'?'No published stickers yet.':filter==='favorites'?'Hold a sticker to add it to Favorites.':'Your recently sent stickers will appear here.'}</Text></View>}
  </View>}
  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={{flexGrow:0,borderTopWidth:.5,borderColor:dark?'#3C3341':'#E9E1E7'}} contentContainerStyle={{alignItems:'center',paddingHorizontal:6,gap:3}}>
   {renderEmoji?<Pressable accessibilityRole="tab" accessibilityLabel="Standard emojis" accessibilityState={{selected:isUnicode}} style={tabStyle(isUnicode)} onPress={()=>setTab('unicode')}><Text style={{fontSize:12,color:ink}}>Emoji</Text></Pressable>:null}
   {packs.map(p=><Pressable key={p.id} accessibilityRole="tab" accessibilityLabel={p.label} accessibilityState={{selected:!isUnicode&&selected?.id===p.id}} style={tabStyle(!isUnicode&&selected?.id===p.id)} onPress={()=>{setTab(p.id);setFilter('all');}}><StickerArtwork assetKey={p.iconKey||p.items[0].assetKey} label={p.label} size={31}/></Pressable>)}
   {status==='error'?<Pressable accessibilityRole="button" onPress={()=>setRevision(v=>v+1)} style={tabStyle(false)}><Text style={{fontSize:11,color:accent}}>Retry</Text></Pressable>:null}
   {onKeyboard?<Pressable accessibilityRole="button" accessibilityLabel="Phone keyboard" style={tabStyle(false)} onPress={onKeyboard}><Text style={{fontSize:11,color:ink}}>Keyboard</Text></Pressable>:null}
  </ScrollView>
 </View>;
}
