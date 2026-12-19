import React,{useCallback,useEffect,useMemo,useState} from 'react';
import {ActivityIndicator,Alert,FlatList,Linking,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {Image} from 'expo-image';
import {readFootprints,removeFootprints,rememberLiveFootprint} from '../../../lib/searchFootprint';
import {FOOTPRINT_KINDS,footprintDay,groupFootprints,type Footprint,type FootprintKind} from '../../../lib/footprintModel';
import {browseGeneralStorefront,generalMoney,readGeneralProductCards,type GeneralProduct} from '../../../lib/generalCommerce';
import {isFavsStreamUrl,watchFavsStream} from '../../../lib/generalFavs';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {F_INTER,MAGENTA} from './homeConstants';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';
import {useGeneralCover} from './GeneralCoverMedia';
import {GeneralSignatureMenu,type GeneralQuickAction} from './GeneralSignatureMenu';
import {usePreviewOverlayBack} from './discovery/PreviewNavigationContext';

type Channel='categories'|'favShops'|'saved';
type Entry={entry:Footprint;products:GeneralProduct[];label:string};
type Row={key:string;day?:string;items:Entry[]};
type Props={ownerId:string;marketId:string;dark:boolean;active:boolean;onBack:()=>void;onProduct:(product:GeneralProduct)=>void;onShop:(product:GeneralProduct)=>void;onChannel:(channel:Channel)=>void;onSimilar:(product:GeneralProduct)=>void;onSave?: (ids:readonly string[])=>Promise<unknown>;onQuickAction:(action:GeneralQuickAction)=>void};
const channelNames:Record<Channel,string>={categories:'Categories',favShops:'Followed shops',saved:'Saved products'};
const tabNames={en:['Products','Shops','Channels','Live','Articles','Videos'],fr:['Produits','Boutiques','Rubriques','Direct','Articles','Vidéos'],ht:['Pwodwi','Boutik','Seksyon','An dirèk','Atik','Videyo'],es:['Productos','Tiendas','Secciones','En vivo','Artículos','Videos'],'zh-Hans':['商品','店铺','频道','直播','图文','视频']};
const localDate=(day:string)=>new Date(day+'T12:00:00');
const dateKey=(date:Date)=>footprintDay(date.getTime());
const monthStart=(date:Date)=>new Date(date.getFullYear(),date.getMonth(),1);
const isChannel=(id:string):id is Channel=>Object.prototype.hasOwnProperty.call(channelNames,id);
function Cover({product,marketId,background}:{product:GeneralProduct;marketId:string;background:string}){
 const url=useGeneralCover(marketId,product.id)?.url;
 return <View style={{width:'100%',aspectRatio:1,backgroundColor:background,borderRadius:5,overflow:'hidden',alignItems:'center',justifyContent:'center'}}>
  {url?<Image source={{uri:url}} style={{width:'100%',height:'100%'}} contentFit="cover" recyclingKey={product.id}/>:<MaterialCommunityIcons name="image-outline" size={26} color="#9e9399"/>}
 </View>;
}
export function GeneralFootprints(props:Props){
 const {ownerId,marketId,dark,active,onBack,onProduct,onShop,onChannel,onSimilar,onSave,onQuickAction}=props;
 const {locale}=useWantissLanguage(),insets=useSafeAreaInsets();
 const [kind,setKind]=useState<FootprintKind>('products'),[entries,setEntries]=useState<Partial<Record<FootprintKind,Entry[]>>>({}),[history,setHistory]=useState<Footprint[]>([]),[error,setError]=useState(false),[loading,setLoading]=useState(true),[attempt,setAttempt]=useState(0);
 const [managing,setManaging]=useState(false),[selected,setSelected]=useState<string[]>([]),[busy,setBusy]=useState(false),[searching,setSearching]=useState(false),[query,setQuery]=useState(''),[calendar,setCalendar]=useState(false),[day,setDay]=useState<string>(),[month,setMonth]=useState(()=>monthStart(new Date())),[menu,setMenu]=useState(false);
 const ink=dark?MAIN_DARK.ink:'#242424',bg=dark?MAIN_DARK.background:'#fff',muted=dark?'#b6aab9':'#77727b',line=dark?'#49414d':'#e9e0e4',soft=dark?'#30272d':'#FBEAF0',accent=dark?'#ed9aba':MAGENTA;
 const ts={fontFamily:F_INTER,color:ink,fontWeight:'400' as const},label={...ts,fontSize:12},retry=()=>setAttempt(n=>n+1);
 useEffect(()=>{setEntries({});setHistory([]);setSelected([]);setDay(undefined);},[ownerId,marketId]);
 useEffect(()=>{
  if(!active)return;
  const controller=new AbortController();let alive=true;
  setLoading(true);setError(false);
  const timer=setTimeout(()=>{if(alive){alive=false;controller.abort();setLoading(false);setError(true);setEntries(previous=>({...previous,[kind]:undefined}));}},kind==='shops'?90000:18000);
  void (async()=>{
   const records=await readFootprints(ownerId,marketId),filtered=records.filter(row=>row.kind===kind);
   let found:Entry[]=[];
   if(kind==='products'){
    const ids=filtered.map(x=>x.id),products=await readGeneralProductCards(marketId,ids,controller.signal),byId=new Map(products.map(p=>[p.id,p]));
    found=filtered.flatMap(entry=>{const product=byId.get(entry.id);return product?[{entry,products:[product],label:product.title}]:[];});
   }else if(kind==='shops'){
    for(let i=0;i<filtered.length;i+=4){
     if(!alive)return;
     const batch=await Promise.all(filtered.slice(i,i+4).map(async entry=>{
      const result=await browseGeneralStorefront(marketId,entry.id,0,3);
      const products=result.filter(p=>p.business_id===entry.id).slice(0,3);
      return products.length?{entry,products,label:products[0].merchant_name}:null;
     }));
     for(const row of batch)if(row)found.push(row);
     if(alive){setHistory(records);setEntries(previous=>({...previous,[kind]:[...found]}));}
    }
   }else if(kind==='channels'){
    found=filtered.flatMap(entry=>isChannel(entry.id)?[{entry,products:[],label:channelNames[entry.id]}]:[]);
   }else if(kind==='live'){
    // Do not persist a signed stream URL or display an unvalidated seller identity.
    found=filtered.map(entry=>({entry,products:[],label:'Previously watched broadcast'}));
   }
   if(alive){setHistory(records);setEntries(previous=>({...previous,[kind]:found}));setSelected(previous=>previous.filter(id=>found.some(x=>x.entry.id===id)));}
  })().catch(()=>{if(alive){setError(true);setEntries(previous=>({...previous,[kind]:undefined}));}}).finally(()=>{clearTimeout(timer);if(alive)setLoading(false);});
  return()=>{alive=false;controller.abort();clearTimeout(timer);};
 },[ownerId,marketId,kind,active,attempt]);
 const closeLayer=useCallback(()=>{
  if(menu){setMenu(false);return true;}if(calendar){setCalendar(false);return true;}if(searching){setSearching(false);setQuery('');return true;}if(managing){if(!busy){setManaging(false);setSelected([]);}return true;}return false;
 },[menu,calendar,searching,managing,busy]);
 usePreviewOverlayBack(closeLayer);
 const switchTab=(next:FootprintKind)=>{if(busy||next===kind)return;setKind(next);setSelected([]);setManaging(false);setQuery('');setSearching(false);setCalendar(false);setDay(undefined);setError(false);setLoading(true);};
 const dates=useMemo(()=>new Set(history.filter(x=>x.kind===kind&&x.viewedAt!==null).map(x=>footprintDay(x.viewedAt))),[history,kind]);
 const visible=useMemo(()=>(entries[kind]??[]).filter(row=>(!day||footprintDay(row.entry.viewedAt)===day)&&(!query.trim()||(row.label+' '+row.products.map(p=>p.merchant_name+' '+p.category).join(' ')).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()))),[entries,kind,day,query]);
 const rows=useMemo(()=>{
  const result:Row[]=[];for(const group of groupFootprints(visible)){
   result.push({key:'day:'+group.day,day:group.day,items:group.items});
   const width=kind==='products'?3:1;
   for(let i=0;i<group.items.length;i+=width){const items=group.items.slice(i,i+width);result.push({key:'items:'+items.map(x=>x.entry.id).join(':'),items});}
  }return result;
 },[visible,kind]);
 const selection=new Set(selected),visibleIds=visible.map(x=>x.entry.id),all=visibleIds.length>0&&visibleIds.every(id=>selection.has(id));
 const toggle=(ids:string[])=>{if(busy||loading)return;setSelected(previous=>{const next=new Set(previous),remove=ids.every(id=>next.has(id));ids.forEach(id=>remove?next.delete(id):next.add(id));return [...next];});};
 const deleteSelected=(ids?:readonly string[])=>Alert.alert(ids?'Remove selected footprints?':'Clear this history?','This removes browsing history on this device only.',[{text:'Cancel',style:'cancel'},{text:'Remove',style:'destructive',onPress:()=>{
  setBusy(true);void removeFootprints(ownerId,marketId,kind,ids).then(()=>{setSelected([]);setEntries(prev=>({...prev,[kind]:(prev[kind]??[]).filter(x=>ids&&!ids.includes(x.entry.id))}));setHistory(prev=>prev.filter(x=>x.kind!==kind||(ids&&!ids.includes(x.id))));retry();}).catch(()=>Alert.alert('Footprints','Could not remove history. Try again.')).finally(()=>setBusy(false));
 }}]);
 const open=(item:Entry)=>{
  if(busy||loading)return;
  if(managing){toggle([item.entry.id]);return;}
  if(item.entry.kind==='products'&&item.products[0])onProduct(item.products[0]);
  else if(item.entry.kind==='shops'&&item.products[0])onShop(item.products[0]);
  else if(item.entry.kind==='channels'&&isChannel(item.entry.id))onChannel(item.entry.id);
  else if(item.entry.kind==='live'&&!busy){
   setBusy(true);void watchFavsStream(marketId,item.entry.id).then(url=>{if(!isFavsStreamUrl(url))throw Error('Invalid stream');return Linking.openURL(url);}).then(()=>rememberLiveFootprint(ownerId,marketId,item.entry.id)).then(retry).catch(()=>Alert.alert('Broadcast unavailable','This broadcast may have ended.')).finally(()=>setBusy(false));
  }
 };
 const save=()=>{if(!onSave||!selected.length||busy||loading)return;setBusy(true);void onSave(selected).then(()=>{setSelected([]);setManaging(false);Alert.alert('Saved','Selected products were saved.');}).catch(()=>Alert.alert('Footprints','Could not save selected products.')).finally(()=>setBusy(false));};
 const icon=(name:React.ComponentProps<typeof MaterialCommunityIcons>['name'],accessibilityLabel:string,onPress:()=>void)=> <Pressable accessibilityRole="button" accessibilityLabel={accessibilityLabel} onPress={onPress} hitSlop={4} style={{width:40,height:44,alignItems:'center',justifyContent:'center'}}><MaterialCommunityIcons name={name} size={23} color={ink}/></Pressable>;
 const tick=(checked:boolean)=><MaterialCommunityIcons name={checked?'check-circle':'circle-outline'} size={22} color={checked?accent:muted}/>;
 const dateLabel=(key:string)=>key==='earlier'?'Earlier':key===dateKey(new Date())?'Today':localDate(key).toLocaleDateString(locale,{month:'long',day:'numeric',year:'numeric'});
 const renderItem=({item}: {item:Row})=>{
  if(item.day){const ids=item.items.map(x=>x.entry.id);return <View style={{paddingHorizontal:12,paddingTop:15,paddingBottom:9,flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}><Text style={{...ts,fontSize:14}}>{dateLabel(item.day)}</Text>{managing&&<Pressable accessibilityRole="checkbox" accessibilityLabel={'Select '+dateLabel(item.day)} accessibilityState={{checked:ids.every(id=>selection.has(id))}} onPress={()=>toggle(ids)}>{tick(ids.every(id=>selection.has(id)))}</Pressable>}</View>;}
  if(kind==='products')return <View style={{flexDirection:'row',paddingHorizontal:8,gap:6,paddingBottom:14}}>{item.items.map(row=>{
   const product=row.products[0],checked=selection.has(row.entry.id);return <View key={row.entry.id} style={{flex:1,minWidth:0}}><Pressable accessibilityRole={managing?'checkbox':'button'} accessibilityState={managing?{checked}:undefined} accessibilityLabel={product.title} onPress={()=>open(row)}><Cover product={product} marketId={marketId} background={soft}/>{managing&&<View style={{position:'absolute',top:4,right:4,backgroundColor:bg,borderRadius:12}}>{tick(checked)}</View>}<Text numberOfLines={2} style={{...label,marginTop:5,minHeight:30}}>{product.title}</Text><Text numberOfLines={1} style={{...ts,fontSize:13,color:accent}}>{generalMoney(product.price_minor,product.currency)}</Text></Pressable>{!managing&&<Pressable accessibilityRole="button" accessibilityLabel={'Find similar '+product.title} onPress={()=>onSimilar(product)} style={{alignSelf:'flex-end',minHeight:32,minWidth:36,alignItems:'center',justifyContent:'center'}}><MaterialCommunityIcons name="image-search-outline" size={18} color={muted}/></Pressable>}</View>;
  })}{Array.from({length:3-item.items.length},(_,i)=><View key={'spacer'+i} style={{flex:1}}/>)}</View>;
  const row=item.items[0],checked=selection.has(row.entry.id);return <View style={{paddingHorizontal:12,paddingVertical:9,borderBottomWidth:.5,borderColor:line}}><Pressable accessibilityRole={managing?'checkbox':'button'} accessibilityState={managing?{checked}:undefined} onPress={()=>open(row)} style={{flexDirection:'row',alignItems:'center',minHeight:44,gap:10}}>{managing?tick(checked):<MaterialCommunityIcons name={kind==='shops'?'storefront-outline':kind==='live'?'play-circle-outline':'view-grid-outline'} size={25} color={accent}/>}<Text style={{...ts,flex:1,fontSize:14}} numberOfLines={2}>{row.label}</Text>{!managing&&<MaterialCommunityIcons name="chevron-right" color={muted} size={21}/>}</Pressable>{kind==='shops'&&<View style={{flexDirection:'row',gap:7,marginTop:6}}>{row.products.map(p=><Pressable key={p.id} accessibilityRole="button" accessibilityLabel={p.title} style={{width:'31%',maxWidth:132}} onPress={()=>managing?toggle([row.entry.id]):onProduct(p)}><Cover product={p} marketId={marketId} background={soft}/><Text numberOfLines={1} style={{...label,color:accent,marginTop:4}}>{generalMoney(p.price_minor,p.currency)}</Text></Pressable>)}</View>}</View>;
 };
 const start=monthStart(month),count=new Date(month.getFullYear(),month.getMonth()+1,0).getDate(),offset=start.getDay();
 return <View style={{flex:1,backgroundColor:bg,paddingBottom:insets.bottom}}>
  <View style={{height:100,paddingTop:insets.top,justifyContent:'flex-end',backgroundColor:soft}}><View style={{height:48,flexDirection:'row',alignItems:'center',paddingHorizontal:5}}>
   {icon('chevron-left','Back',()=>{if(!closeLayer())onBack();})}<Text style={{...ts,flex:1,fontSize:15}} numberOfLines={1}>Footprints{history.some(x=>x.kind===kind)?' ('+history.filter(x=>x.kind===kind).length+')':''}</Text>
   {icon('magnify','Search history',()=>{setSearching(s=>!s);setQuery('');setCalendar(false);})}{icon('calendar-month-outline','Filter by date',()=>{setCalendar(s=>!s);setMenu(false);})}
   <Pressable accessibilityRole="button" onPress={()=>{setManaging(m=>!m);setSelected([]);setCalendar(false);}} disabled={busy} style={{paddingHorizontal:7,height:44,justifyContent:'center'}}><Text style={{...label,fontSize:13,color:accent}}>{managing?'Done':'Manage'}</Text></Pressable>
   {icon('dots-horizontal','More actions',()=>{setMenu(true);setCalendar(false);})}
  </View></View>
  <View style={{borderBottomWidth:.5,borderColor:line}}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:8,minWidth:'100%'}}>{FOOTPRINT_KINDS.map((tab,i)=><Pressable key={tab} accessibilityRole="tab" accessibilityState={{selected:kind===tab}} onPress={()=>switchTab(tab)} style={{paddingHorizontal:12,minHeight:46,alignItems:'center',justifyContent:'center',borderBottomWidth:kind===tab?2:0,borderColor:accent,flexGrow:1}}><Text style={{...ts,fontSize:13,color:kind===tab?accent:muted}}>{tabNames[locale]?.[i]??tabNames.en[i]}</Text></Pressable>)}</ScrollView></View>
  {searching&&<View style={{flexDirection:'row',alignItems:'center',backgroundColor:soft,margin:10,borderRadius:12,paddingHorizontal:10}}><MaterialCommunityIcons name="magnify" size={20} color={muted}/><TextInput autoFocus value={query} onChangeText={setQuery} placeholder="Search footprints" placeholderTextColor={muted} style={{...ts,flex:1,minHeight:42,paddingHorizontal:8,fontSize:14}}/>{icon('close','Clear search',()=>setQuery(''))}</View>}
  {day&&<Pressable accessibilityRole="button" accessibilityLabel="Show all dates" onPress={()=>setDay(undefined)} style={{paddingHorizontal:12,paddingVertical:8,flexDirection:'row',gap:6,alignItems:'center'}}><Text style={{...label,color:accent}}>{dateLabel(day)}</Text><MaterialCommunityIcons name="close-circle-outline" color={accent} size={17}/></Pressable>}
  {calendar&&<View style={{backgroundColor:bg,borderBottomWidth:.5,borderColor:line,padding:10}}><View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>{icon('chevron-left','Previous month',()=>setMonth(m=>new Date(m.getFullYear(),m.getMonth()-1,1)))}<Text style={{...ts,fontSize:14}}>{month.toLocaleDateString(locale,{month:'long',year:'numeric'})}</Text>{icon('chevron-right','Next month',()=>setMonth(m=>new Date(m.getFullYear(),m.getMonth()+1,1)))}</View><View style={{flexDirection:'row',flexWrap:'wrap'}}>{Array.from({length:7},(_,i)=><Text key={'weekday'+i} style={{...label,color:muted,width:'14.2857%',textAlign:'center',paddingVertical:5}}>{new Date(2024,0,7+i).toLocaleDateString(locale,{weekday:'short'})}</Text>)}{Array.from({length:offset+count},(_,i)=>{const d=i-offset+1,key=dateKey(new Date(month.getFullYear(),month.getMonth(),d));return d<1?<View key={'blank'+i} style={{width:'14.2857%'}}/>:<Pressable key={key} accessibilityRole="button" accessibilityLabel={dateLabel(key)} accessibilityState={{selected:day===key}} onPress={()=>{setDay(key);setCalendar(false);}} style={{width:'14.2857%',height:38,alignItems:'center',justifyContent:'center',backgroundColor:day===key?soft:bg,borderRadius:8}}><Text style={{...label,color:dates.has(key)?accent:ink}}>{d}</Text><View style={{width:4,height:4,borderRadius:2,backgroundColor:dates.has(key)?accent:'transparent',marginTop:2}}/></Pressable>})}</View><Pressable accessibilityRole="button" onPress={()=>{setDay(undefined);setCalendar(false);}} style={{padding:10,alignSelf:'center'}}><Text style={{...label,color:accent}}>All dates</Text></Pressable></View>}
  {error&&<View style={{padding:12,flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:soft}}><Text style={{...label,flex:1}}>Could not refresh footprints.</Text><Pressable accessibilityRole="button" onPress={retry}><Text style={{...label,color:accent}}>Retry</Text></Pressable></View>}
  <View style={{flex:1}}><FlatList key={kind} data={rows} keyExtractor={item=>item.key} renderItem={renderItem} contentContainerStyle={{flexGrow:1,paddingBottom:10}} keyboardShouldPersistTaps="handled" refreshing={loading&&!!entries[kind]} onRefresh={retry} initialNumToRender={8} windowSize={7} ListFooterComponent={loading&&rows.length>0?<ActivityIndicator style={{padding:12}} color={accent}/>:null} ListEmptyComponent={<View style={{flex:1,alignItems:'center',justifyContent:'center',padding:30,gap:10}}>{loading?<View accessibilityLabel="Loading footprints" style={{alignSelf:'stretch',gap:9}}>{Array.from({length:kind==='products'?3:4},(_,i)=><View key={i} style={{flexDirection:'row',gap:7}}>{Array.from({length:kind==='products'?3:kind==='shops'?3:2},(_,j)=><View key={j} style={{flex:1,aspectRatio:kind==='products'?1:kind==='shops'?1.45:1.8,backgroundColor:soft,borderRadius:5}}/>)}</View>)}</View>:<><MaterialCommunityIcons name="history" size={42} color={muted}/><Text style={{...ts,fontSize:14,textAlign:'center'}}>{error?'History could not load':query||day?'No matching footprints':kind==='articles'||kind==='videos'?'No media history is available yet':'No footprints yet'}</Text>{!error&&!query&&!day&&(kind==='articles'||kind==='videos')&&<Text style={{...label,color:muted,textAlign:'center'}}>Wantiss does not currently record visits for this media type.</Text>}</>}</View>}/>{calendar&&<Pressable accessibilityRole="button" accessibilityLabel="Close calendar" onPress={()=>setCalendar(false)} style={{position:'absolute',top:0,bottom:0,left:0,right:0,backgroundColor:'rgba(30,20,25,0.18)'}}/>}</View>
  {managing&&<View style={{paddingHorizontal:12,paddingVertical:8,backgroundColor:soft,flexDirection:'row',alignItems:'center',gap:12,borderTopWidth:.5,borderColor:line}}><Pressable accessibilityRole="checkbox" accessibilityState={{checked:all,disabled:!visibleIds.length||busy}} disabled={!visibleIds.length||busy} onPress={()=>toggle(visibleIds)} style={{flex:1,flexDirection:'row',alignItems:'center',gap:5,minHeight:44}}>{tick(all)}<Text style={label}>All ({selected.length})</Text></Pressable>{kind==='products'&&onSave&&<Pressable accessibilityRole="button" disabled={!selected.length||busy||loading} onPress={save} style={{opacity:selected.length&&!busy?1:.4,paddingVertical:12}}><Text style={{...label,color:accent}}>Save</Text></Pressable>}<Pressable accessibilityRole="button" disabled={!selected.length||busy||loading} onPress={()=>deleteSelected(selected)} style={{opacity:selected.length&&!busy?1:.4,backgroundColor:accent,borderRadius:20,paddingVertical:10,paddingHorizontal:17}}><Text style={{...label,color:'#fff'}}>Delete</Text></Pressable><Pressable accessibilityRole="button" disabled={busy||loading||!history.some(x=>x.kind===kind)} onPress={()=>deleteSelected()} style={{opacity:history.some(x=>x.kind===kind)&&!busy?1:.4,paddingVertical:10}}><Text style={label}>Clear</Text></Pressable></View>}
  {menu&&<GeneralSignatureMenu testPrefix="footprints" close={()=>setMenu(false)} onAction={action=>{setMenu(false);onQuickAction(action);}}/>}
 </View>;
}
