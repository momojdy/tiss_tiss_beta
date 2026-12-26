import React,{useEffect,useMemo,useState} from 'react';
import {ActivityIndicator,Modal,Pressable,ScrollView,View} from 'react-native';
import {Image} from 'expo-image';
import Svg,{Path} from 'react-native-svg';
import {supabase} from '../../lib/supabase';
import {Tx} from './KonsolissContent';
const BUCKET='konsoliss-warehouse-evidence';
type Photo={id:string;kind:string;path:string;state:string;published_at:string|null};
const copy={
 en:['Package photos','Receipt','Verification','Before repacking','After repacking','Return handover','No warehouse photos yet','Photos unavailable. Refresh.','Close'],
 fr:['Photos du colis','Réception','Vérification','Avant reconditionnement','Après reconditionnement','Remise au transporteur','Aucune photo pour le moment','Photos indisponibles. Actualisez.','Fermer'],
 ht:['Foto pake a','Resepsyon','Verifikasyon','Anvan re-anbalaj','Apre re-anbalaj','Remiz pou retou','Poko gen foto nan depo','Foto yo pa disponib. Rafrechi.','Fèmen'],
 es:['Fotos del paquete','Recepción','Verificación','Antes del reembalaje','Después del reembalaje','Entrega de devolución','Todavía no hay fotos','Fotos no disponibles. Actualiza.','Cerrar'],
 'zh-Hans':['包裹照片','入库','验货','重新打包前','重新打包后','退货交接','暂无仓库照片','照片暂不可用，请刷新。','关闭'],
} as const;
const kinds=['receipt','verification','repack_before','repack_after','handover'];
export const PHOTO_BUCKET=BUCKET;
export const isWarehousePieceId=(s:unknown):s is string=>typeof s==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
// Evidence is optional at intake. Only show the disclosure when actual published photos exist.
export function WarehousePhotoDisclosure({photoCount,locale,colors,children}:{photoCount:number;locale:string;colors:{tx:string;mu:string;bd:string};children:React.ReactNode}){
 const l=copy[locale as keyof typeof copy]||copy.en;
 const [expanded,setExpanded]=useState(false);
 if(photoCount<=0)return null;
 return <View style={{borderTopWidth:.5,borderColor:colors.bd}}>
  <Pressable accessibilityRole="button" accessibilityLabel={l[0]+' · '+photoCount} accessibilityState={{expanded}} onPress={()=>setExpanded(v=>!v)} style={{minHeight:36,flexDirection:'row',alignItems:'center',gap:7}}>
   <Svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke={colors.mu} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"><Path d="M3 5h18v14H3zM3 16l5-5 4 4 3-3 6 5M15 9h.01"/></Svg>
   <Tx style={{fontSize:12,color:colors.tx,flex:1}}>{l[0]+' · '+photoCount}</Tx><Svg width={15} height={15} viewBox="0 0 24 24" fill="none" stroke={colors.mu} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"><Path d={expanded?'m6 15 6-6 6 6':'m6 9 6 6 6-6'}/></Svg>
  </Pressable>
  {expanded?children:null}
 </View>;
}
// Signed URLs are short-lived and held only in component state, never saved to local storage.
export function useWarehousePhotoUrls(paths:readonly string[],accountId:string|null|undefined){
 const key=useMemo(()=>[...new Set(paths.filter(Boolean))].sort().join('\n'),[paths]);
 const scope=(accountId||'')+'|'+key;
 const [result,setResult]=useState<{scope:string;urls:Record<string,string>}>({scope:'',urls:{}});
 useEffect(()=>{
  let alive=true;
  if(!accountId||!key)return;
  const refresh=async()=>{try{
   const {data:auth}=await supabase.auth.getUser();if(!alive||auth.user?.id!==accountId)return;
   const {data,error}=await supabase.storage.from(BUCKET).createSignedUrls(key.split('\n'),300);
   const {data:after}=await supabase.auth.getUser();
   if(!alive||after.user?.id!==accountId)return;
   const urls:Record<string,string>={};if(!error)for(const item of data||[])if(item.path&&item.signedUrl)urls[item.path]=item.signedUrl;
   setResult({scope,urls});
  }catch{if(alive)setResult({scope,urls:{}})}};
  void refresh();const timer=setInterval(()=>void refresh(),240000);
  return()=>{alive=false;clearInterval(timer)};
 },[scope,key,accountId]);
 return result.scope===scope?result.urls:{};
}
export function WarehousePhotoGallery({pieceId,photoCount,accountId,locale,colors}:{pieceId:string;photoCount:number;accountId:string|null|undefined;locale:string;colors:{bg:string;tx:string;mu:string;ac:string;bd:string;tint:string}}){
 const l=copy[locale as keyof typeof copy]||copy.en;
 const [result,setResult]=useState<{scope:string;photos:Photo[];error:boolean}>({scope:'',photos:[],error:false});
 const [view,setView]=useState<string|null>(null);
 const scope=(accountId||'')+'|'+pieceId+'|'+photoCount;
 useEffect(()=>{let alive=true;setView(null);if(!accountId)return;
  const refresh=async()=>{try{
   const {data,error}=await supabase.rpc('konsoliss_warehouse_photos',{p_piece:pieceId,p_admin:false});
   const {data:auth}=await supabase.auth.getUser();
   if(alive&&auth.user?.id===accountId)setResult({scope,photos:error?[]:(data as Photo[]||[]).filter(p=>p.state==='ready'),error:!!error});
  }catch{if(alive)setResult({scope,photos:[],error:true})}};
  void refresh();const timer=setInterval(()=>void refresh(),30000);return()=>{alive=false;clearInterval(timer)};
 },[scope,pieceId,accountId]);
 const photos=result.scope===scope?result.photos:[];
 const paths=useMemo(()=>photos.map(p=>p.path),[photos]);
 const urls=useWarehousePhotoUrls(paths,accountId);
 return <View style={{gap:8,paddingBottom:8}}>
  {result.scope!==scope?<ActivityIndicator color={colors.ac}/>:result.error?<Tx style={{fontSize:11,color:colors.ac}}>{l[7]}</Tx>:!photos.length?<Tx style={{fontSize:11,color:colors.mu}}>{l[6]}</Tx>:<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:9}}>
   {photos.map(p=><Pressable key={p.id} accessibilityRole="button" accessibilityLabel={l[kinds.indexOf(p.kind)+1]||l[0]} disabled={!urls[p.path]} onPress={()=>setView(p.path)} style={{width:126,gap:5}}>
    {urls[p.path]?<Image source={{uri:urls[p.path]}} cachePolicy="none" contentFit="cover" style={{width:126,height:108,borderRadius:7,backgroundColor:colors.tint}}/>:<View style={{width:126,height:108,backgroundColor:colors.tint,alignItems:'center',justifyContent:'center'}}><Tx style={{fontSize:10,color:colors.mu,textAlign:'center',padding:5}}>{l[7]}</Tx></View>}
    <Tx style={{fontSize:10,color:colors.mu}}>{l[kinds.indexOf(p.kind)+1]||l[0]}</Tx>
   </Pressable>)}
  </ScrollView>}
  <Modal visible={!!view&&!!urls[view]} transparent animationType="fade" onRequestClose={()=>setView(null)}>
   <View style={{flex:1,backgroundColor:'#17100F',justifyContent:'center',padding:16}}>
    <Pressable onPress={()=>setView(null)} accessibilityRole="button" style={{padding:12,alignSelf:'flex-end'}}><Tx style={{color:'#FFFBD4',fontSize:15}}>{l[8]}</Tx></Pressable>
    {view&&urls[view]?<Image source={{uri:urls[view]}} cachePolicy="none" contentFit="contain" style={{width:'100%',height:'70%'}}/>:null}
   </View>
  </Modal>
 </View>;
}

// Deliberately illustrated sample evidence, never presented as a real warehouse photo.
export function WarehouseSamplePhoto({variant=0}:{variant?:number}){
 const colors=['#D49A60','#BA8050','#D4B28B','#B78459'];
 return <View style={{flex:1,width:'100%',backgroundColor:'#E9DFC8',alignItems:'center',justifyContent:'center'}}>
  <Svg width="90%" height="90%" viewBox="0 0 120 100">
   <Path d="M12 80 66 94 109 77 58 66Z" fill="#5B422D" opacity={.13}/>
   <Path d="M18 29 63 14 104 29 61 47Z" fill="#E9C495"/>
   <Path d="M18 29 61 47 61 87 18 69Z" fill={colors[variant%colors.length]}/>
   <Path d="M61 47 104 29 104 69 61 87Z" fill="#AD7444"/>
   <Path d="M43 21 83 37 77 40 37 24Z" fill="#F2DBAD"/>
   <Path d="M61 47 61 87M18 29 61 47 104 29" stroke="#89613B" strokeWidth={.7} fill="none"/>
   <Path d="M27 46 43 53 43 65 27 58Z" fill="#F8F2E5"/>
   <Path d="M29 50 40 55M29 53 40 58M29 56 39 61" stroke="#9C8E77" strokeWidth={.8}/>
  </Svg>
 </View>;
}
export function WarehouseSampleGallery({photoCount,locale,colors,verified,repacked,returned}:{photoCount:number;locale:string;colors:{tx:string;mu:string;bd:string};verified:boolean;repacked:boolean;returned:boolean}){
 const l=copy[locale as keyof typeof copy]||copy.en;
 const [view,setView]=useState<number|null>(null);
 const stages=[0,...(verified?[1]:[]),...(repacked?[2,3]:[]),...(returned?[4]:[])].slice(0,photoCount);while(stages.length<photoCount)stages.push(stages.length+5);
 return <View style={{gap:8,paddingBottom:8}}>
  {!stages.length?<Tx style={{fontSize:11,color:colors.mu}}>{l[6]}</Tx>:<ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:9}}>
   {stages.map(i=><Pressable key={i} accessibilityRole="button" accessibilityLabel={l[(i%5)+1]} onPress={()=>setView(i)} style={{width:126,gap:5}}>
    <View style={{width:126,height:108,borderRadius:7,overflow:'hidden'}}><WarehouseSamplePhoto variant={i}/></View><Tx style={{fontSize:10,color:colors.mu}}>{l[(i%5)+1]}</Tx>
   </Pressable>)}
  </ScrollView>}
  <Modal visible={view!==null} transparent animationType="fade" onRequestClose={()=>setView(null)}>
   <View style={{flex:1,backgroundColor:'#17100F',justifyContent:'center',padding:16}}>
    <Pressable accessibilityRole="button" onPress={()=>setView(null)} style={{padding:12,alignSelf:'flex-end'}}><Tx style={{color:'#FFFBD4',fontSize:15}}>{l[8]}</Tx></Pressable>
    <View style={{width:'100%',height:'65%',borderRadius:8,overflow:'hidden'}}><WarehouseSamplePhoto variant={view||0}/></View>
    <Tx style={{fontSize:12,color:'#FFFBD4',paddingVertical:10,textAlign:'center'}}>{view===null?'':l[(view%5)+1]}</Tx>
   </View>
  </Modal>
 </View>;
}
