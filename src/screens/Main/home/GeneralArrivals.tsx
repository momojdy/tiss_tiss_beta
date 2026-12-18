import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,View} from 'react-native';
import {generalMoney,getPublishedGeneralImages,readGeneralArrivals,type GeneralProduct,type GeneralArrivalsPage} from '../../../lib/generalCommerce';
import {nearShoppingEnd} from '../../../lib/shoppingScroll';
import {PreviewEmpty,PreviewImage} from './discovery/PreviewPrimitives';
import {ShoppingArrivalCard,ShoppingArrivalsLayout,useShoppingStorefrontTheme} from './discovery/PreviewStorefrontScreen';
import {ShoppingActionMenu} from './ShoppingActionMenu';
import {usePreviewOverlayBack} from './discovery/PreviewNavigationContext';

function ArrivalPhoto({market,id}:{market:string;id:string}){
 const [url,setUrl]=useState<string>();
 useEffect(()=>{
  let active=true;
  getPublishedGeneralImages(market,id,true).then(([cover])=>{if(active)setUrl(cover?.url??undefined);}).catch(()=>{});
  return()=>{active=false;};
 },[market,id]);
 return url?<PreviewImage style={{width:'100%',height:'100%'}} contentFit="cover" source={{uri:url}} showSkeleton/>:null;
}

export function GeneralArrivals({marketId,active,onBack,onCart,onProduct,onQuick,onSaved}:{marketId:string;active:boolean;onBack:()=>void;onCart:()=>void;onSaved?:()=>void;onProduct:(product:GeneralProduct,items:GeneralProduct[])=>void;onQuick:(product:GeneralProduct)=>void}){
 const {styles,colors}=useShoppingStorefrontTheme();
 const [page,setPage]=useState<GeneralArrivalsPage>();
 const [days,setDays]=useState<NonNullable<GeneralArrivalsPage['days']>>([]);
 const [selected,setSelected]=useState<string>();
 const [loading,setLoading]=useState(true);
 const [failure,setFailure]=useState(false);
 const [menu,setMenu]=useState(false);
 const operation=useRef(0);
 const pending=useRef(false);
 const offset=useRef(0);
 const load=useCallback(async(day?:string,more=false)=>{
  if(more&&pending.current)return;
  const version=++operation.current;
  pending.current=true;
  const from=more?offset.current:0;
  if(!more){setSelected(day);setPage(undefined);}
  setLoading(true);setFailure(false);
  try{
   let result=await readGeneralArrivals(marketId,day,from);
   const latest=!day&&!more&&!result.products.length?result.days?.find(row=>row.count>0)?.day:undefined;
   if(latest&&operation.current===version)result=await readGeneralArrivals(marketId,latest);
   if(operation.current!==version)return;
   offset.current=from+result.products.length;
   if(result.days)setDays(result.days);
   setSelected(result.day);
   setPage(previous=>more&&previous?.day===result.day?{...result,products:[...previous.products,...result.products.filter(p=>!previous.products.some(row=>row.id===p.id))]}:result);
  }catch{if(operation.current===version)setFailure(true);}
  finally{if(operation.current===version){pending.current=false;setLoading(false);}}
 },[marketId]);
 useEffect(()=>{void load();return()=>{operation.current++;};},[load]);
 const latest=days.find(day=>day.count>0)?.day;
 const count=days.find(day=>day.day===selected)?.count??0;
 const rows=page?.products??[];
 const more=!!page&&offset.current<count;
 usePreviewOverlayBack(useCallback(()=>{
  if(!active||!menu)return false;
  setMenu(false);return true;
 },[active,menu]));
 return <ShoppingArrivalsLayout live days={days.map(day=>day.day)} selectedDay={selected??''}
  count={day=>days.find(row=>row.day===day)?.count??0} selectDay={day=>{if(day!==selected)void load(day);}}
  onBack={()=>menu?setMenu(false):onBack()} onCart={onCart} onMenu={()=>setMenu(true)}
  onScroll={event=>{if(active&&more&&!failure&&nearShoppingEnd(event.nativeEvent))void load(selected,true);}}
  content={<>
   {rows.length?<View style={styles.grid}>{rows.map(product=><ShoppingArrivalCard key={product.id} id={product.id}
    title={product.title} price={generalMoney(product.price_minor,product.currency)} merch="New arrival"
    isNew={!!product.is_new} photo={<ArrivalPhoto id={product.id} market={marketId}/>}
    onOpen={()=>onProduct(product,rows)} onQuick={()=>onQuick(product)} quickUnavailable={!product.skus.some(sku=>sku.available)}/>)}</View>:null}
   {loading?<ActivityIndicator color={colors.accent}/>:failure?
    <PreviewEmpty title="Couldn't load arrivals" message="Try loading this date again." actionLabel="Retry" onAction={()=>void load(selected,rows.length>0)}/>:
    !rows.length?<PreviewEmpty title="No new finds on this date" message="Choose another day to explore new products."
      actionLabel="See latest arrivals" onAction={latest&&latest!==selected?()=>void load(latest):undefined}/>:null}
  </>}
  overlay={menu?<ShoppingActionMenu onClose={()=>setMenu(false)} actions={[
   {label:'Home',icon:'home-outline',onPress:onBack},{label:'Cart',icon:'cart-outline',onPress:onCart},
   ...(onSaved?[{label:'Saved',icon:'heart-outline' as const,onPress:onSaved}]:[]),
  ]}/>:null}/>;
}
