import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,AppState,BackHandler,Pressable,RefreshControl,ScrollView,Switch,View} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {supabase} from '../../lib/supabase';
import {Tx} from './KonsolissContent';
import KonsolissLoadItemsPreview from './KonsolissLoadItemsPreview';
import {usePaletteDocument} from '../../shared/featurePalette/useFeaturePalette';
import {originIndicator,originColors} from '../../shared/featurePalette/contract';
export type LoadBucket='ready'|'processing'|'payment'|'allocated'|'incoming'|'returning'|'paused';
export type LoadDestination={pieceId?:string;orderId?:string;page?:'form'|'details'|'list';loadBucket?:LoadBucket};
type Booking={id:string;created_at:string;country:string;region:string;shipping_mode:string;delivery:string;purchased_cbm:number;used_cbm:number;remaining_cbm:number;automatic:boolean;tracking_due_at:string|null;buckets:Partial<Record<LoadBucket,{count:number;cbm:number}>>};
type Palette={bg:string;tx:string;mu:string;ac:string;tint:string;bd:string;gr:string;inp:string};
const words={
 en:['Load Items','Purchased space','Remaining space','Ready for consolidation','Warehouse processing','Awaiting payment','Allocated to container','Incoming','Returning to supplier','On hold','Automatic consolidation','Eligible goods are queued automatically. Warehouse confirms physical loading.','Consolidation paused','No active bookings','Book space','Choose booking','Tracking deadline','Additional space required','Packages','Try again','Unable to load bookings','Warehouse','Back','More','Space attributed'],
 fr:['Charger les articles','Espace acheté','Espace restant','Prêts pour consolidation','Traitement en entrepôt','En attente de paiement','Affectés au conteneur','En cours','Retour au fournisseur','En attente','Consolidation automatique','Les colis admissibles sont mis en file automatiquement. L’entrepôt confirme le chargement.','Consolidation en pause','Aucune réservation active','Réserver de l’espace','Choisir une réservation','Date limite de suivi','Espace supplémentaire requis','Colis','Réessayer','Impossible de charger les réservations','Entrepôt','Retour','Plus','Espace attribué'],
 ht:['Chaje atik','Espas achte','Espas ki rete','Pare pou konsolidasyon','Tretman nan depo','Ap tann peman','Asiyen nan kontenè','Pake k ap vini','Retou bay founisè','An poz','Konsolidasyon otomatik','Pake ki kalifye antre nan liy otomatikman. Depo konfime chajman an.','Konsolidasyon an poz','Pa gen rezèvasyon aktif','Rezève espas','Chwazi rezèvasyon','Dat limit swivi','Plis espas nesesè','Pake','Eseye ankò','Pa ka chaje rezèvasyon yo','Depo','Retounen','Plis','Espas atribye'],
 es:['Cargar artículos','Espacio comprado','Espacio restante','Listo para consolidar','Procesamiento en almacén','Pendiente de pago','Asignado al contenedor','Entrantes','Devolución al proveedor','En espera','Consolidación automática','Los paquetes aptos entran en cola automáticamente. El almacén confirma la carga.','Consolidación pausada','Sin reservas activas','Reservar espacio','Elegir reserva','Fecha límite de seguimiento','Espacio adicional necesario','Paquetes','Reintentar','No se pudieron cargar las reservas','Almacén','Atrás','Más','Espacio atribuido'],
 'zh-Hans':['装载货物','已购空间','剩余空间','可集运','仓库处理中','待付款','已分配集装箱','待入库','退回供应商','暂停','自动集运','符合条件的包裹自动排队。仓库确认实际装载。','集运已暂停','暂无有效预订','预订空间','选择预订','物流截止日期','需要额外空间','包裹','重试','无法加载预订','仓库','返回','更多','已分配空间']
};
const keys=['title','purchased','remaining','ready','processing','payment','allocated','incoming','returning','paused','automatic','automaticHint','pausedHint','empty','book','choose','deadline','excess','packages','retry','error','warehouse','back','more','used'];
const buckets:LoadBucket[]=['ready','processing','payment','allocated','incoming','returning','paused'];
const fmt=(n:number)=>Number(n).toFixed(3);
export default function KonsolissLoadItems({t,dark,locale,copy,account,onBack,onBook,onWarehouse,onShipment,onMenu}:{t:Palette;dark:boolean;locale:string;copy:Record<string,string>;account:string|null|undefined;onBack:()=>void;onBook:()=>void;onWarehouse:(d:LoadDestination)=>void;onShipment:(id:string)=>void;onMenu:()=>void}){
 const insets=useSafeAreaInsets(),palette=usePaletteDocument(),stripe=originIndicator(palette,'konsoliss',dark?'dark':'light','notificationIndicator',originColors.konsoliss!);
 const language=locale in words?locale as keyof typeof words:'en',l=(i:number)=>copy['loadItems.'+keys[i]]||words[language][i];
 const [showSamples,setShowSamples]=useState(false);
 const [rows,setRows]=useState<Booking[]>([]),[selected,setSelected]=useState<string|null>(null),[expanded,setExpanded]=useState(false),[busy,setBusy]=useState(true),[saving,setSaving]=useState(false),[error,setError]=useState(false);
 const seq=useRef(0),alive=useRef(true),lock=useRef(false);
 const refresh=useCallback(async(silent=false)=>{if(lock.current)return;const n=++seq.current;if(!silent)setBusy(true);setError(false);try{
 const auth=await supabase.auth.getUser();if(!account||auth.error||auth.data.user?.id!==account)throw Error('account');
 const {data,error}=await supabase.rpc('konsoliss_my_load_items');const after=await supabase.auth.getUser();if(n!==seq.current||!alive.current)return;if(error||!Array.isArray(data)||after.error||after.data.user?.id!==account)throw Error('load');
 const result=data as Booking[];setRows(result);setSelected(old=>result.some(b=>b.id===old)?old:result[0]?.id??null);
 }catch{if(alive.current&&n===seq.current)setError(true)}finally{if(alive.current&&n===seq.current)setBusy(false)}},[account]);
 useEffect(()=>{alive.current=true;setRows([]);setSelected(null);void refresh();const timer=setInterval(()=>{if(AppState.currentState==='active')void refresh(true)},15000);const app=AppState.addEventListener('change',s=>{if(s==='active')void refresh(true)});const sub=supabase.auth.onAuthStateChange((_,session)=>{if(session?.user.id!==account){seq.current++;setRows([]);setSelected(null);setBusy(false);setError(true)}});return()=>{alive.current=false;seq.current++;clearInterval(timer);app.remove();sub.data.subscription.unsubscribe()}},[refresh,account]);
 useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',()=>{onBack();return true});return()=>sub.remove()},[onBack]);
 const b=rows.find(x=>x.id===selected);
 const toggle=async(value:boolean)=>{if(!b||lock.current||busy)return;lock.current=true;seq.current++;setSaving(true);setError(false);try{const a=await supabase.auth.getUser();if(a.error||a.data.user?.id!==account)throw Error('account');const {data,error}=await supabase.rpc('konsoliss_set_automatic_consolidation',{p_order:b.id,p_automatic:value});const after=await supabase.auth.getUser();if(error||data!==value||after.error||after.data.user?.id!==account)throw Error('save');}catch{if(alive.current)setError(true)}finally{lock.current=false;if(alive.current){setSaving(false);void refresh(true)}}};
 const txt=(v:string,size=13,color=t.tx,weight:'400'|'500'='400')=><Tx style={{fontSize:size,lineHeight:size*1.4,color,fontWeight:weight}}>{v}</Tx>;
 const arrow=(back=false)=><Svg width={back?22:15} height={back?22:15} viewBox="0 0 24 24" fill="none"><Path d={back?'m15 5-7 7 7 7':'m9 5 7 7-7 7'} stroke={back?t.ac:t.mu} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round"/></Svg>;
 const rule={borderBottomWidth:.5,borderBottomColor:t.bd};
 const action=(v:string,fn:()=>void)=><Pressable accessibilityRole="button" onPress={fn} style={{paddingVertical:12,alignSelf:'flex-start'}}>{txt(v,14,t.ac,'500')}</Pressable>;
 const title=(x:Booking)=>{let country=x.country;try{country=new Intl.DisplayNames([language],{type:'region'}).of(x.country)||x.country}catch{}return (x.shipping_mode==='FCL'?'FCL':'LCL')+' · '+country+' · '+x.region};
 return <View style={{flex:1,backgroundColor:t.bg,paddingBottom:insets.bottom}}>
 <View testID="konsoliss-load-items-header" style={{height:100,paddingBottom:12,paddingHorizontal:16,flexDirection:'row',alignItems:'flex-end',gap:10}}>
 <Pressable accessibilityRole="button" accessibilityLabel={l(22)} onPress={onBack} hitSlop={10}>{arrow(true)}</Pressable><View style={{flex:1}}>{txt(l(0),17,t.tx,'500')}</View>
 <Pressable accessibilityRole="button" accessibilityLabel={l(23)} onPress={onMenu} style={{width:49,height:42,borderRadius:22,backgroundColor:dark?'#6B1D16':'#A90E02',flexDirection:'row',alignItems:'center',justifyContent:'center',gap:3}}>{[5,7,10].map(n=><View key={n} style={{width:n,height:n,borderRadius:n/2,backgroundColor:'#FFFBD4'}}/>)}</Pressable></View>
 <View style={{height:20,backgroundColor:stripe}}/>
 <View style={{paddingHorizontal:18,paddingVertical:9,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:0.5,borderBottomColor:t.bd}}><Tx style={{fontSize:11,color:t.mu}}>{showSamples?'20 temporary UI samples — no backend writes':'Customer warehouse data'}</Tx><Pressable accessibilityRole="button" accessibilityLabel={showSamples?'Show live Load Items':'Preview 20 sample items'} onPress={()=>setShowSamples(v=>!v)} style={{paddingVertical:6,paddingHorizontal:10,borderRadius:9,backgroundColor:t.tint}}><Tx style={{fontSize:12,color:t.ac,fontWeight:'600'}}>{showSamples?'Back to live':'Preview 20 items'}</Tx></Pressable></View>
 {showSamples?<KonsolissLoadItemsPreview t={{bg:t.bg,tx:t.tx,mu:t.mu,ac:t.ac,card:t.inp,bd:t.bd}} onClose={()=>setShowSamples(false)} onWarehouse={()=>onWarehouse({page:'list'})}/>:<ScrollView refreshControl={<RefreshControl refreshing={busy} onRefresh={()=>void refresh()} tintColor={t.ac}/>} contentContainerStyle={{paddingHorizontal:18,paddingVertical:16,gap:14}}>
 {error?<>{txt(l(20),12,t.ac)}{action(l(19),()=>void refresh())}</>:null}
 {!b?busy?<ActivityIndicator color={t.ac}/>:!error?<>{txt(l(13),15)}{action(l(14),onBook)}</>:null:<>
 <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(x=>!x)} style={{flexDirection:'row',alignItems:'center',gap:10,...rule,paddingBottom:12}}><View style={{flex:1}}>{txt(title(b),15,t.tx,'500')}{txt(b.id.slice(0,8),11,t.mu)}</View>{arrow()}</Pressable>
 {expanded?rows.map(x=><Pressable key={x.id} accessibilityRole="button" onPress={()=>{setSelected(x.id);setExpanded(false)}} style={{paddingVertical:10,...rule}}>{txt(title(x)+' · '+x.id.slice(0,8),13,x.id===b.id?t.ac:t.tx)}</Pressable>):null}
 <View style={{flexDirection:'row',gap:12}}><View style={{flex:1}}>{txt(l(1),12,t.mu)}{txt(fmt(b.purchased_cbm)+' CBM',21,t.ac,'500')}</View><View style={{flex:1}}>{txt(l(2),12,t.mu)}{txt(fmt(b.remaining_cbm)+' CBM',21,t.gr,'500')}</View></View>
 <View style={{height:8,borderRadius:4,backgroundColor:t.tint,overflow:'hidden'}}><View style={{height:8,width:(Math.min(1,Math.max(0,b.used_cbm/b.purchased_cbm))*100)+'%',backgroundColor:t.ac,borderRadius:4}}/></View>
 {txt(l(24)+' · '+fmt(b.used_cbm)+' CBM',12,t.mu)}{b.tracking_due_at?txt(l(16)+' · '+new Date(b.tracking_due_at).toLocaleDateString(language),12,t.mu):null}
 {b.used_cbm>b.purchased_cbm?<>{txt(l(17)+' · '+fmt(b.used_cbm-b.purchased_cbm)+' CBM',13,t.ac)}{action(l(14),onBook)}</>:null}
 {buckets.map((k,i)=>{const n=b.buckets[k]||{count:0,cbm:0};return <Pressable key={k} accessibilityRole="button" onPress={()=>k==='allocated'?onShipment(b.id):onWarehouse({orderId:b.id,page:'list',loadBucket:k})} style={{flexDirection:'row',alignItems:'center',gap:8,paddingVertical:12,...rule}}><View style={{flex:1}}>{txt(l(3+i),14,k==='ready'?t.gr:k==='payment'?t.ac:t.tx)}{txt(n.count+' '+l(18),11,t.mu)}</View>{txt(fmt(n.cbm)+' CBM',12)}{arrow()}</Pressable>})}
 <View style={{flexDirection:'row',alignItems:'center',gap:10}}><View style={{flex:1}}>{txt(l(10),14,t.tx,'500')}{txt(b.automatic?l(11):l(12),11,t.mu)}</View><Switch accessibilityLabel={l(10)} value={b.automatic} disabled={saving||busy} onValueChange={v=>void toggle(v)} trackColor={{false:t.tint,true:t.gr}}/></View>
 </>}
 </ScrollView>}</View>;
}
