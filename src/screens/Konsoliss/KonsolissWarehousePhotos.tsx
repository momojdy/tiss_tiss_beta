import React,{useEffect,useMemo,useState} from 'react';
import {ActivityIndicator,Modal,Pressable,ScrollView,View} from 'react-native';
import {Image} from 'expo-image';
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
 return <View style={{gap:8,paddingVertical:10,borderTopWidth:.5,borderColor:colors.bd}}>
  <Tx style={{fontSize:13,color:colors.tx}}>{l[0]}</Tx>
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
