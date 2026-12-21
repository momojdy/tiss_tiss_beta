import {generalShoppingText} from '../../../lib/generalShoppingCopy';
import {useConfirmedWantissLocale,useWantissLanguage} from '../../../lib/wantissLanguage';
import React,{useCallback,useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Text,View} from 'react-native';
import {generalMoney,readGeneralArrivals,type GeneralProduct,type GeneralArrivalsPage} from '../../../lib/generalCommerce';
import {isGeneralJustIn} from '../../../lib/generalJustIn';
import {generalCardFacts,generalCardTitle} from '../../../lib/generalCardFacts';
import {displayedComparison} from '../../../lib/marketSearch';
import {searchArrivalDate,generalEngagementLabel} from './MarketSearchPresentation';
import {nearShoppingEnd} from '../../../lib/shoppingScroll';
import {PreviewEmpty,PreviewImage} from './discovery/PreviewPrimitives';
import {ShoppingArrivalCard,ShoppingArrivalsLayout,useShoppingStorefrontTheme} from './discovery/PreviewStorefrontScreen';
import {GeneralSignatureMenu} from './GeneralSignatureMenu';
import {usePreviewOverlayBack} from './discovery/PreviewNavigationContext';
import {useGeneralCover} from './GeneralCoverMedia';

function ArrivalPhoto({market,id}:{market:string;id:string}){
 const url=useGeneralCover(market,id)?.url;
 return url?<PreviewImage style={{width:'100%',height:'100%'}} contentFit="cover" source={{uri:url}} showSkeleton/>:null;
}

function ArrivalFacts({product}:{product:GeneralProduct}){
 const {locale}=useWantissLanguage();
 const {colors}=useShoppingStorefrontTheme(),facts=generalCardFacts(product);
 const saving=Math.max(0,displayedComparison(product)-product.price_minor),engagement=generalEngagementLabel(product,locale);
 return <View style={{gap:2}}>
  {saving>0?<Text style={{fontSize:10,fontWeight:'400',color:colors.accent}}>{generalShoppingText('Save {amount}',locale,{amount:generalMoney(saving,product.currency)})}</Text>:null}
  {engagement||facts.availableOptions>1?<Text style={{fontSize:10,fontWeight:'400',color:colors.muted}}>{engagement??''}{facts.availableOptions>1?(engagement?' · ':'')+generalShoppingText('{count} options',locale,{count:facts.availableOptions}):''}</Text>:null}
  {facts.optionLabels.length>0?<Text numberOfLines={1} style={{fontSize:10,fontWeight:'400',color:colors.muted}}>{(facts.colors.length?facts.colors:facts.optionLabels).join(' · ')}</Text>:null}
 </View>;
}

export function GeneralArrivals({marketId,active,onBack,onCart,onProduct,onQuick}:{marketId:string;active:boolean;onBack:()=>void;onCart:()=>void;onSaved?:()=>void;onProduct:(product:GeneralProduct,items:GeneralProduct[])=>void;onQuick:(product:GeneralProduct)=>void}){
 const locale=useConfirmedWantissLocale();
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
 },[marketId,locale]);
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
    title={generalCardTitle(product)} price={generalMoney(product.price_minor,product.currency)} merch={product.merchant_name}
    publishedLabel={searchArrivalDate(product,locale)} liveDetails={<ArrivalFacts product={product}/>}
    isNew={isGeneralJustIn(product)} photo={<ArrivalPhoto id={product.id} market={marketId}/>}
    onOpen={()=>onProduct(product,rows)} onQuick={()=>onQuick(product)} quickUnavailable={!product.skus.some(sku=>sku.available)}/>)}</View>:null}
   {loading?<ActivityIndicator color={colors.accent}/>:failure?
    <PreviewEmpty title={generalShoppingText("Couldn't load arrivals",locale)} message={generalShoppingText("Try loading this date again.",locale)} actionLabel={generalShoppingText("Retry",locale)} onAction={()=>void load(selected,rows.length>0)}/>:
    !rows.length?<PreviewEmpty title={generalShoppingText("No new finds on this date",locale)} message={generalShoppingText("Choose another day to explore new products.",locale)}
      actionLabel={generalShoppingText("See latest arrivals",locale)} onAction={latest&&latest!==selected?()=>void load(latest):undefined}/>:null}
  </>}
  overlay={menu?<GeneralSignatureMenu close={()=>setMenu(false)} testPrefix="general-arrivals"/>:null}/>;
}
