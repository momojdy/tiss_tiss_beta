import Entry from './KonsolissStandaloneEntry';
import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Modal,Pressable,View} from 'react-native';
import {supabase} from '../../lib/supabase';
import {useWantissLanguage} from '../../lib/wantissLanguage';
import {CartText} from '../../screens/Main/home/discovery/PreviewCartControls';
import {checkSpace} from './generalSpaceCheck';

const labels={
 en:['Ship with Konsoliss','Book space','View booked space','The warehouse measures your package if the size is unknown.','Could not check space. Try again.','Back to order','Shipping has not been added to this order.'],
 fr:['Expédier avec Konsoliss','Réserver un espace','Voir mon espace réservé','Si les dimensions sont inconnues, l’entrepôt mesurera votre colis.','Vérification impossible. Réessayer.','Retour à la commande','Ce mode d’expédition n’a pas été ajouté à la commande.'],
 ht:['Voye ak Konsoliss','Rezève espas','Gade espas mwen rezève','Si ou pa konnen dimansyon yo, depo a ap mezire pakè a.','Nou pa ka verifye espas la. Eseye ankò.','Retounen nan kòmand lan','Nou poko ajoute livrezon sa a nan kòmand lan.'],
 es:['Enviar con Konsoliss','Reservar espacio','Ver espacio reservado','Si no conoces las dimensiones, el almacén medirá tu paquete.','No se pudo verificar el espacio. Reintentar.','Volver al pedido','Este envío aún no se ha añadido al pedido.'],
 'zh-Hans':['使用 Konsoliss 发货','预订空间','查看已预订空间','如果不知道包裹尺寸，仓库会进行测量。','无法检查空间，请重试。','返回订单','此配送方式尚未添加到订单。'],
};

export default function GeneralSpace({owner,disabled,accent}:{owner:string;disabled:boolean;accent:string}){
 const {locale}=useWantissLanguage(),t=labels[locale];
 const [state,setState]=useState<'idle'|'checking'|'error'|'book_space'|'space_booked'>('idle');
 const [open,setOpen]=useState(false),seq=useRef(0);
 useEffect(()=>()=>{seq.current++},[]);
 const check=async()=>{
  const n=++seq.current;
  setState('checking');
  try{
   const next=await checkSpace(owner,async()=> (await supabase.auth.getUser()).data.user?.id,async()=>await supabase.rpc('konsoliss_general_space_check'));
   if(seq.current===n)setState(next);
  }catch{if(seq.current===n)setState('error')}
 };
 const close=()=>{setOpen(false);setState('idle')};
 return <View style={{gap:6,paddingVertical:6}}>
  <Pressable disabled={disabled||state==='checking'} accessibilityRole="button" onPress={check} style={{flexDirection:'row',gap:8}}>
   <CartText style={{color:accent}}>{state==='error'?t[4]:t[0]+' ›'}</CartText>{state==='checking'?<ActivityIndicator color={accent}/>:null}
  </Pressable>
  {state==='book_space'||state==='space_booked'?<>
   <CartText style={{fontSize:12}}>{t[3]} {t[6]}</CartText>
   <Pressable accessibilityRole="button" disabled={disabled} onPress={()=>setOpen(true)}><CartText style={{color:accent}}>{state==='book_space'?t[1]:t[2]} ›</CartText></Pressable>
  </>:null}
  {open?<Modal visible onRequestClose={close} animationType="slide">
   <View style={{flex:1}}><Entry onBack={close} initialPage={state==='space_booked'?'orders':'book'}/></View>
   <Pressable accessibilityRole="button" onPress={close} style={{alignItems:'center',paddingTop:12,paddingBottom:32,backgroundColor:'#FFFBD4'}}><CartText style={{color:'#A90E02'}}>{t[5]}</CartText></Pressable>
  </Modal>:null}
 </View>;
}
