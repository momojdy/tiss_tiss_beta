import React,{useContext,useState} from 'react';
import {Pressable,View} from 'react-native';
import Account from '../../shared/checkout/CheckoutPaymentAccount';
import {KonsolissHeader} from './hub/KonsolissHub';
import {KonsolissContentContext,Tx} from './KonsolissContent';
import {usePaletteDocument} from '../../shared/featurePalette/useFeaturePalette';
import {originIndicator,originColors} from '../../shared/featurePalette/contract';

export default function KonsolissPaymentAccount(props:React.ComponentProps<typeof Account>){
 const {copy}=useContext(KonsolissContentContext);
 const [menu,setMenu]=useState(false);
 const {t,onBack}=props,dark=t.bg.toUpperCase()!=='#FFFBD4';
 const palette=usePaletteDocument();
 const stripe=originIndicator(palette,'konsoliss',dark?'dark':'light','notificationIndicator',originColors.konsoliss!);
 return <Account {...props} renderAccountHeader={(title,refresh)=><>
  <KonsolissHeader t={t} dark={dark} stripe={stripe} back={onBack} backLabel={copy['a11y.back']} menuLabel={copy['a11y.quickMenu']} onMenu={()=>setMenu(v=>!v)}
   title={<Tx style={{fontSize:17,color:t.tx,fontWeight:'400'}}>{copy['konso.accountTitle']||title}</Tx>}/>
  {menu?<View style={{backgroundColor:t.inp}}>
   <Pressable accessibilityRole="button" onPress={()=>{setMenu(false);refresh();}} style={{padding:16}}>
    <Tx style={{fontSize:14,color:t.tx}}>{copy['sourcing.flow.refresh']}</Tx>
   </Pressable>
  </View>:null}
 </>}/>;
}
