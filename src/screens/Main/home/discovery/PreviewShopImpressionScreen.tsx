import React,{useState} from 'react';
import {View} from 'react-native';
import {PreviewChatSubscreen,type ChatPage} from './PreviewSellerChatSettings';
import {PreviewChatQuickMenu,type ChatQuickMenuPage} from './PreviewChatQuickMenu';
import {usePreviewOverlayBack} from './PreviewNavigationContext';
import type {PreviewProduct} from './previewTypes';
import type {PreviewChatSession} from './previewSellerChatModel';

/** One seller-scoped performance destination, entered only through the product shop metrics. */
export function PreviewShopImpressionScreen({product,session,following,onBack,onProduct,onHome,onSaved,onMessage}:{
 product:PreviewProduct;session:PreviewChatSession;following:boolean;
 onBack:()=>void;onProduct:(id:string)=>void;onHome:()=>void;onSaved:()=>void;onMessage:(sellerId:string)=>void;
}){
 const [pages,setPages]=useState<ChatPage[]>(['impression']);
 const [menu,setMenu]=useState<ChatQuickMenuPage|null>(null);
 const handleBack=()=>{
  if(menu){setMenu(menu==='menu'?null:'menu');return true;}
  if(pages.length>1){setPages(previous=>previous.slice(0,-1));return true;}
  return false;
 };
 usePreviewOverlayBack(handleBack);
 return <View style={{flex:1}} testID="preview-shop-performance">
  <View style={{flex:1}} accessibilityElementsHidden={!!menu} importantForAccessibility={menu?'no-hide-descendants':'auto'}>
   <PreviewChatSubscreen key={pages[pages.length-1]} page={pages[pages.length-1]} product={product} session={session} following={following}
    onBack={()=>{if(!handleBack())onBack();}} onOpen={page=>setPages(previous=>[...previous,page])}
    onJump={()=>{}} onProduct={onProduct} onState={()=>{}} onQuickMenu={()=>setMenu('menu')}/>
  </View>
  {menu?<PreviewChatQuickMenu page={menu} session={session} sellerId={product.sellerId} reducedMotion={false}
   onClose={()=>setMenu(null)} onBack={()=>setMenu('menu')} onSeller={id=>{setMenu(null);onMessage(id);}}
   onAction={action=>{if(action==='home'){setMenu(null);onHome();}else if(action==='saved'){setMenu(null);onSaved();}else setMenu(action);}}/>:null}
 </View>;
}
