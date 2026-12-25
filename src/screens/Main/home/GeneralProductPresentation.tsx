import {freshDiscovery,discoveryPage} from '../../../lib/personalizedDiscovery';
import {useDiscoveryReturn} from './useDiscoveryReturn';
import {cropSearchPhoto} from '../../../lib/cropSearchPhoto';
import {isFullVisualCrop,cropsClose,FULL_VISUAL_CROP,type VisualCrop} from '../../../lib/visualCrop';
import {generalShoppingText} from '../../../lib/generalShoppingCopy';
import {useConfirmedWantissLocale,useWantissLanguage} from '../../../lib/wantissLanguage';
import {continuityKey,useContinuityValue} from '../../../lib/shopperContinuity';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Modal,Pressable,ScrollView,Share,Text,View,type ImageStyle,type StyleProp} from 'react-native';
import {generalShareLink} from '../../../lib/generalShare';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {browseGeneralStorefront,discoverGeneralProducts,discoverGeneralShop,generalPhotoSource,getPublishedGeneralImages,readGeneralProductService,readGeneralProductCards,recordGeneralProductView,type GeneralProduct,type GeneralProductService} from '../../../lib/generalCommerce';
import {findGeneralSimilar,findGeneralPhoto,readGeneralCommunity,readGeneralFriendWishlist,readGeneralVariantPhotos,type GeneralCommunity} from '../../../lib/generalCommerce';
import {isGeneralJustIn} from '../../../lib/generalJustIn';
import {GeneralVariantSelector} from './GeneralVariantSelector';
import {buildGeneralVariantGroups,readVariantDraft,chooseGeneralVariant,type GeneralOptionSku} from '../../../lib/generalVariantOptions';
import {generalQuantityMinimum} from '../../../lib/generalQuantityPricing';
import {generalReviewRows,type GeneralPreparedReview,type GeneralReviewAddon} from '../../../lib/generalPurchaseReview';
import {GeneralCommunitySheet} from './GeneralCommunitySheet';
import {GeneralGroupBuyOffers} from './GeneralGroupBuyOffers';
import {fulfillmentCopy,useGeneralFulfillmentPreview} from './GeneralFulfillmentPreview';
import {PreviewProductScreen} from './discovery/PreviewProductScreen';
import {PreviewPurchasePreparation} from './discovery/PreviewPurchasePreparation';
import {PreviewDiscoveryScreen} from './discovery/PreviewMediaScreens';
import {PreviewStorefrontScreen,type CatalogueStoreQuery,type StorefrontResume,validStorefrontResume} from './discovery/PreviewStorefrontScreen';
import {PreviewStoreQuickOptions} from './discovery/PreviewStorefrontOverlays';
import {PreviewCatalogScreen} from './discovery/PreviewBrowseScreens';
import {PreviewImage,colors} from './discovery/PreviewPrimitives';
import {emptyVoucherChoice} from './discovery/previewVoucherModel';
import {formatShoppingPrice,type PreviewProduct,type PreviewSelection} from './discovery/previewTypes';
import type {GeneralShoppingPreferences} from '../../../lib/generalShoppingPreferences';
import {readConnections,type ConnectionPerson} from '../profilePreview/connections';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {useGeneralCover,useGeneralGalleryReader} from './GeneralCoverMedia';
import {GeneralSignatureMenu} from './GeneralSignatureMenu';
import {usePreviewOverlayBack} from './discovery/PreviewNavigationContext';
import {readGeneralSizeGuide,readGeneralGarmentTables,readVerifiedGarmentTables} from '../../../lib/generalSizeGuide';
import {GeneralSizeAssistant} from './GeneralSizeAssistant';
import {GeneralGarmentMeasurements} from './GeneralGarmentMeasurements';
import type {DemoDelivery} from './discovery/previewProductDisclosureModel';

type StoredPhoto=Awaited<ReturnType<typeof getPublishedGeneralImages>>[number];
const none=()=>{};
const voucherChoice=emptyVoucherChoice();

export function useProductGallery(marketId:string,productId:string,coverOnly=false){
 const cover=useGeneralCover(marketId,productId);
 const gallery=useGeneralGalleryReader(marketId);
 const [loaded,setLoaded]=useState<{marketId:string;id:string;photos:StoredPhoto[]}>();
 useEffect(()=>{
  let active=true;
  if(coverOnly)return;
  gallery(productId).then(assets=>{if(active)setLoaded({marketId,id:productId,photos:assets.filter(asset=>asset.url)});}).catch(()=>{});
  return()=>{active=false;};
 },[marketId,productId,coverOnly,gallery]);
 const photos=loaded?.marketId===marketId&&loaded.id===productId?loaded.photos:undefined;
 return !coverOnly&&photos?.length?photos:cover?[cover]:undefined;
}

export function useGeneralVariantRows(product:GeneralProduct,marketId:string,photos:readonly StoredPhoto[]|undefined){
 const [links,setLinks]=useState<{sku_id:string;media_id:string}[]>([]);
 useEffect(()=>{let current=true;readGeneralVariantPhotos(marketId,product.id).then(rows=>{if(current)setLinks(rows);}).catch(()=>{});return()=>{current=false;};},[marketId,product.id]);
 return useMemo(()=>product.skus.map(sku=>{
  const index=photos?.findIndex(photo=>photo.id===links.find(row=>row.sku_id===sku.id)?.media_id)??-1;
  return {id:sku.id,name:sku.name,priceMinor:sku.price_minor,regularMinor:sku.regular_price_minor??sku.price_minor,
   stock:sku.stock??0,available:sku.available,optionValues:sku.option_values,displayOptionValues:sku.display_option_values,displayName:sku.display_name,sharedStock:sku.shared_stock,photoIndex:index>=0?index:undefined};
 }),[product.skus,links,photos]);
}
const variantPicker=(product:PreviewProduct,variants:readonly GeneralOptionSku[],disabled=false)=>
 (selection:PreviewSelection,onChange:(value:PreviewSelection)=>void)=><GeneralVariantSelector product={product} variants={variants} selection={selection} onChange={onChange} disabled={disabled}/>;

export function asShoppingProduct(product:GeneralProduct,photos:readonly StoredPhoto[]=[]):PreviewProduct{
 const specs=[{label:'Collection',value:product.display_category??product.category}];
 const weight=product.weight_grams;
 if(weight&&weight>0)specs.push({label:'Weight',value:weight+' g'});
 if(product.skus.length>1){
  const groups=buildGeneralVariantGroups(product.skus.map(sku=>({id:sku.id,name:sku.name,available:sku.available,stock:sku.stock??0,priceMinor:sku.price_minor,optionValues:sku.option_values,displayOptionValues:sku.display_option_values,displayName:sku.display_name})));
  for(const group of groups)specs.push({label:group.label,value:group.id==='variant'?group.choices.length+' variants':group.choices.length>10?group.choices.length+' options':group.choices.map(choice=>choice.displayLabel??choice.label).join(' · ')});
 }
 specs.push({label:'Seller',value:product.merchant_name});
 const images=photos.flatMap(photo=>photo.url?[generalPhotoSource(photo)]:[]);
 return {id:product.id,catalogue:true,currency:product.currency,title:product.title,description:product.description,
  subtitle:product.description.split('\n')[0]??'',category:product.category,tags:[],specs,
  isNew:isGeneralJustIn(product),price:product.price_minor/100,originalPrice:product.compare_at_minor!=null?product.compare_at_minor/100:undefined,
  color:colors.cream,images,imageRatio:images[0]?.height?images[0].width/images[0].height:1,
  sellerId:product.business_id,sellerName:product.merchant_name,sourceLabel:product.display_category??product.category,
  delivery:'',rating:0,reviewCount:0,soldLabel:product.delivered_units&&product.delivered_units>0?product.delivered_units+' delivered':'',options:[]};
}

function GeneralCover({marketId,productId,style}:{marketId:string;productId:string;style:StyleProp<ImageStyle>}){
 const photo=useGeneralCover(marketId,productId);
 return photo?.url?<PreviewImage source={generalPhotoSource(photo)} contentFit="cover" style={style} showSkeleton/>:
  <View style={[style,{backgroundColor:colors.soft}]} />;
}

export function useGeneralCartVariantPhotos(marketId:string,items:readonly {product_id:string;sku_id:string}[]){
 const ids=[...new Set(items.map(row=>row.product_id))].sort().join(';');
 const [photos,setPhotos]=useState<Record<string,StoredPhoto>>({});
 useEffect(()=>{
  let active=true;setPhotos({});
  if(!ids)return;
  // Only products with explicit SKU media mappings need a gallery request.
  Promise.all(ids.split(';').map(async id=>{
   try{
    const links=await readGeneralVariantPhotos(marketId,id);
    if(!links.length)return [];
    const gallery=await getPublishedGeneralImages(marketId,id);
    return links.flatMap(link=>{const photo=gallery.find(item=>item.id===link.media_id&&item.url);return photo?[[link.sku_id,photo] as const]:[];});
   }catch{return [];}
  })).then(rows=>{if(active)setPhotos(Object.fromEntries(rows.flat()));});
  return()=>{active=false;};
 },[marketId,ids]);
 return photos;
}

export function useCover(marketId:string){
 return useCallback((productId:string,style:StyleProp<ImageStyle>)=>
  <GeneralCover marketId={marketId} productId={productId} style={style}/>,[marketId]);
}



export function GeneralProductPresentation({product,marketId,cartCount,busy,active,initialPhoto,initialSku,preferences,delivery:accountDelivery,onDelivery,onBack,onStore,onCart,onPrepare,onProduct,onSearch,onHome,onSaved,onOffers,onWatch,onHidden,onSelectionRemember,onPreferenceError,onSave,onBuy,onMessage}:{
 product:GeneralProduct; marketId:string;cartCount:number;busy:boolean;active:boolean;initialPhoto:number;initialSku?:string;preferences:GeneralShoppingPreferences;delivery:DemoDelivery;onDelivery:(value:DemoDelivery)=>void;
 onBack:()=>void;onStore:(pane:'home'|'catalog')=>void;onCart:()=>void;onPrepare:(selection:PreviewSelection)=>void;
 onSave:()=>void;onBuy:(selection:PreviewSelection)=>void;onMessage:()=>void;
 onProduct:(product:GeneralProduct)=>void;onSearch:(query:string)=>void;onHome:()=>void;onSaved:()=>void;onOffers:(sku:string)=>void;onWatch?:(sku:string)=>void;onHidden?:()=>void;onSelectionRemember?:(selection:PreviewSelection)=>void;onPreferenceError:()=>void;
}){
 useEffect(()=>{
  if(active)void recordGeneralProductView(marketId,product.id).catch(()=>{});
 },[active,marketId,product.id]);
 const photos=useProductGallery(marketId,product.id);
 const variants=useGeneralVariantRows(product,marketId,photos);
 const cover=useCover(marketId);
 const [community,setCommunity]=useState<GeneralCommunity>();
 const [communityMode,setCommunityMode]=useState<'reviews'|'questions'>();
 const [service,setService]=useState<GeneralProductService|null>();
 const [shop,setShop]=useState<GeneralProduct[]>([]);
 const [selection,setSelection]=useState<PreviewSelection>(()=>({options:{sku:(product.skus.find(row=>row.id===initialSku)??(product.skus.length===1?product.skus[0]:undefined))?.id??''},quantity:1,mediaIndex:initialPhoto}));
 useEffect(()=>{
  let current=true;
  readGeneralCommunity(marketId,product.id).then(data=>{if(current)setCommunity(data);}).catch(()=>{});
  readGeneralProductService(marketId,product.id).then(data=>{if(current)setService(data);}).catch(()=>{if(current)setService(null);});
  browseGeneralStorefront(marketId,product.business_id,0,7).then(data=>{if(current)setShop(data);}).catch(()=>{});
  return()=>{current=false;};
 },[marketId,product.id,product.business_id]);
 const rememberSelection=useRef(onSelectionRemember);rememberSelection.current=onSelectionRemember;
 useEffect(()=>{if(active)rememberSelection.current?.(selection);},[active,selection]);
 const sizeGroups=useMemo(()=>buildGeneralVariantGroups(variants),[variants]);
 const sizeIndex=sizeGroups.findIndex(group=>group.id.toLowerCase()==='size');
 const sizeGroup=sizeGroups[sizeIndex];
 const {locale}=useWantissLanguage();
 // The canonical source remains stable when buyer display translations change.
 const sizeSource=product.source_description??product.description;
 const sizeGuide=useMemo(()=>readGeneralSizeGuide(sizeSource,sizeGroup?.choices.map(choice=>choice.label)??[]),[sizeSource,sizeGroup]);
 const garmentTables=useMemo(()=>{
  if(!sizeGroup)return [];
  const sizes=sizeGroup.choices.map(choice=>choice.label);
  const evidence=service?.product_id===product.id?readVerifiedGarmentTables(service.size_evidence,sizes):[];
  return evidence.length?evidence:readGeneralGarmentTables(sizeSource,sizes);
 },[sizeSource,sizeGroup,service,product.id]);
 const sizeChoices=sizeGroup?.choices.filter(choice=>!!chooseGeneralVariant(variants,sizeGroups,readVariantDraft(sizeGroups,selection.options),sizeIndex,choice.id)?.sku)??[];
 const selectedSize=sizeGroup?.choices.find(choice=>choice.skuIds.includes(selection.options.sku))?.label;
 const chooseSize=(label:string)=>{
  const choice=sizeChoices.find(item=>item.label===label);
  if(!choice)return;
  const result=chooseGeneralVariant(variants,sizeGroups,readVariantDraft(sizeGroups,selection.options),sizeIndex,choice.id);
  if(result?.sku)setSelection(previous=>({...previous,options:result.options,quantity:Math.min(previous.quantity,result.sku!.stock),mediaIndex:result.sku!.photoIndex??previous.mediaIndex}));
 };
 const listing=useMemo(()=>asShoppingProduct({...product,weight_grams:service?.weight_grams??product.weight_grams},photos),
  [product,service?.weight_grams,photos]);
 const shopPicks=useMemo(()=>shop.slice(0,6).map(row=>asShoppingProduct(row)),[shop]);
 const related=useMemo(()=>shop.filter(row=>row.id!==product.id).slice(0,6).map(row=>asShoppingProduct(row)),[product.id,shop]);
 const similarRows=useRef(new Map<string,GeneralProduct>());
 const similarSearches=useRef<{mediaId:string;crop:VisualCrop;request:Promise<Awaited<ReturnType<typeof findGeneralPhoto>>>}[]>([]);
 const loadSimilar=useCallback(async(photoIndex:number,crop?:VisualCrop)=>{
  const media=photos?.filter(photo=>!!photo.url)[photoIndex];
  if(!media)throw Error('GENERAL_VISUAL_SOURCE_UNAVAILABLE');
  const scope=marketId+':'+product.id+':'+media.id;
  const selected=crop??FULL_VISUAL_CROP;
  let entry=similarSearches.current.find(item=>item.mediaId===scope&&cropsClose(item.crop,selected));
  if(!entry){
   const request=(async()=>{
    if(crop&&!isFullVisualCrop(crop)){
   const fresh=(await getPublishedGeneralImages(marketId,product.id)).find(photo=>photo.id===media.id);
   if(!fresh?.url)throw Error('GENERAL_VISUAL_SOURCE_UNAVAILABLE');
     return findGeneralPhoto(marketId,await cropSearchPhoto(fresh.url,crop),product.id);
    }
    return findGeneralSimilar(marketId,product.id,media.id);
   })();
   entry={mediaId:scope,crop:selected,request};
   similarSearches.current=[entry,...similarSearches.current].slice(0,8);
   void request.catch(()=>{similarSearches.current=similarSearches.current.filter(item=>item.request!==request);});
  }
  const result=await entry.request;
  const {indexPending}=result,rows=result.products.filter(row=>row.id!==product.id);
  const otherSellers=(result.otherSellers??rows).filter(row=>row.id!==product.id&&row.business_id!==product.business_id);
  for(const row of [...rows,...otherSellers])similarRows.current.set(row.id,row);
  return {products:rows.map(row=>asShoppingProduct(row)),otherSellers:otherSellers.map(row=>asShoppingProduct(row)),indexPending};
 },[marketId,product.id,photos]);
 const fulfillment=useGeneralFulfillmentPreview(marketId,product.id,accountDelivery.selectedId);
 const delivery=fulfillmentCopy(fulfillment.options);
 const returns=service?.return_window_days!=null?service.return_window_days+'-day return window':'Return details unavailable';
 return <><PreviewProductScreen product={listing} active={active} selection={selection} onSelectionChange={setSelection}
  saved={preferences.saved.includes(product.id)} cartCount={cartCount} following={preferences.followed.includes(product.business_id)}
  onToggleFollow={()=>void preferences.toggleFollow(product.business_id).catch(onPreferenceError)} joinedGroupIds={[]} previewCommitmentsUsdCents={0}
  onPreviewJoinGroup={none} delivery={accountDelivery} deliveryConfirmed={!!accountDelivery.selectedId} onDeliveryChange={onDelivery}
  voucherChoice={voucherChoice} onVoucherChoice={none}
  catalogue={{quantityPriceTiers:product.quantity_price_tiers,quantityScope:product.quantity_price_scope,quantityMinimum:product.quantity_minimum_order,quantityLocale:locale,groupBuy:product.quantity_price_tiers?.length||generalQuantityMinimum(product.quantity_price_tiers,product.quantity_minimum_order)>1?undefined:<GeneralGroupBuyOffers marketId={marketId} product={product} active={active} skuId={selection.options.sku}/>,sizeGuide:sizeGuide||garmentTables.length?<>{garmentTables.length>0?<GeneralGarmentMeasurements tables={garmentTables} locale={locale}/>:null}{sizeGuide?<GeneralSizeAssistant locale={locale} guide={sizeGuide} available={sizeChoices.map(choice=>choice.label)} selected={selectedSize} onChoose={chooseSize}/>:null}</>:undefined,community,onCommunity:setCommunityMode,shop:shopPicks,related,cover,similar:{load:loadSimilar,cover,onProduct:id=>{const row=similarRows.current.get(id);if(row)onProduct(row);}},delivery,returns,busy,photosLoading:!photos,preferencesReady:preferences.ready,
   variants:variants.map(sku=>({...sku,price:sku.priceMinor/100})),renderOptions:variantPicker(listing,variants,busy),
   wishlistPrivacy:preferences.ready&&preferences.saved.includes(product.id)?()=>Alert.alert('Wishlist privacy','Share only this saved product with accepted Wantiss friends? Your address and collection names remain private.',[{text:'Cancel',style:'cancel'},{text:'Keep private',onPress:()=>void preferences.shareWithFriends(product.id,false).catch(onPreferenceError)},{text:'Share with friends',onPress:()=>void preferences.shareWithFriends(product.id,true).catch(onPreferenceError)}]):undefined,
   menu:close=><GeneralSignatureMenu close={close} testPrefix="general-product" contextActions={[
    ...(selection.options.sku?[{label:'Compare sellers',onPress:()=>onOffers(selection.options.sku)},...(onWatch?[{label:'Price, stock & promotion alerts',onPress:()=>onWatch(selection.options.sku)}]:[])]:[]),
    ...(onHidden?[{label:'Hidden products',onPress:onHidden}]:[])
   ]}/>}}
  actions={{onBack,onSearch,onCart,onShop:()=>onStore('home'),onShopProducts:()=>onStore('catalog'),onExitHome:onHome,
   onProduct:id=>{const match=shop.find(row=>row.id===id);if(match&&match.id!==product.id)onProduct(match);},
   onGroupProduct:none,onCompareOffers:()=>{if(selection.options.sku)onOffers(selection.options.sku);},onMessage,onLive:none,onSaved,onToggleFavorite:onSave,onConfigureCart:(_id,value)=>onPrepare(value),onAddToCart:none,onBuy:(_id,value)=>onBuy(value)}}/>{communityMode?<GeneralCommunitySheet marketId={marketId} productId={product.id} mode={communityMode} onClose={()=>setCommunityMode(undefined)} onChanged={setCommunity}/>:null}</>;
}

export function GeneralShowcase({products,initialProduct,marketId,active,onBack,onDetails,onStore,onCart,onMore,onHome,cartCount,preferences,onSaved,onSave,onBuy,onMessage,onPreferenceError,onHide,onHidden,onCompare,onWatch,resumeProductId,resumePhoto,onRemember,offers=false}:{
 products:GeneralProduct[];initialProduct:GeneralProduct;marketId:string;active:boolean;cartCount:number;preferences:GeneralShoppingPreferences;offers?:boolean;onSaved:()=>void;onPreferenceError:()=>void;
 onBack:()=>void;onDetails:(product:GeneralProduct,photo:number,adding?:boolean)=>void;
 onSave:(product:GeneralProduct)=>void;onBuy:(product:GeneralProduct,selection?:PreviewSelection,photo?:number)=>void;onMessage:(product:GeneralProduct)=>void;
 resumeProductId?:string;resumePhoto?:number;onRemember?:(id:string,photo:number)=>void;
 onHide?:(product:GeneralProduct)=>void;onHidden?:()=>void;onCompare?:(product:GeneralProduct)=>void;onWatch?:(product:GeneralProduct)=>void;onStore:(product:GeneralProduct)=>void;onCart:()=>void;onMore?:()=>void;onHome:()=>void;
}){
 const startup=useRef(resumeProductId??initialProduct.id);
 const current=useRef(startup.current);
 useEffect(()=>{if(active)void recordGeneralProductView(marketId,current.current).catch(()=>{});},[active,marketId]);
 const positions=useRef(new Map<string,number>([[startup.current,resumePhoto??0]]));
 const entries=useMemo(()=>products.some(product=>product.id===initialProduct.id)?products:[initialProduct,...products],[products,initialProduct]);
 const cards=useMemo(()=>entries.map(product=>asShoppingProduct(product)),[entries]);
 const mode=offers?'offers':'showcase';
 const gallery=useGeneralGalleryReader(marketId);
 const loadPhotos=useCallback(async(id:string)=>asShoppingProduct(initialProduct,await gallery(id)).images,[gallery,initialProduct]);
 const open=(id:string,adding=false)=>{const product=entries.find(item=>item.id===id);if(product)onDetails(product,positions.current.get(id)??0,adding);};
 const withListing=(id:string,act:(product:GeneralProduct)=>void)=>{const product=entries.find(item=>item.id===id);if(product)act(product);};
 const shop=(sellerId:string)=>{const product=entries.find(item=>item.business_id===sellerId);if(product)onStore(product);};
 const openListingShop=(id:string)=>{const product=entries.find(item=>item.id===id);if(product)onStore(product);};
 return <PreviewDiscoveryScreen initialProductId={startup.current} mode={mode} screenActive={active} favorites={preferences.saved} followedSellerIds={preferences.followed} cartCount={cartCount}
  onBack={onBack} onShop={shop} onCart={onCart} onProduct={id=>open(id)} onQuickAdd={id=>open(id,true)} onExitHome={onHome}
  onGroupBuy={none} onMessage={id=>withListing(id,onMessage)} onQuickBuy={id=>withListing(id,product=>onBuy(product,undefined,positions.current.get(id)))} onToggleFavorite={id=>withListing(id,onSave)} onToggleFollow={id=>void preferences.toggleFollow(id).catch(onPreferenceError)} onCompareOffers={none} onLive={none}
  catalogue={{products:cards,loadPhotos,onMore,preferencesReady:preferences.ready,onShop:openListingShop,initialPhoto:id=>positions.current.get(id)??0,onPhoto:(id,index)=>{positions.current.set(id,index);if(active&&current.current===id)onRemember?.(id,index);},onCurrentProduct:id=>{if(current.current!==id){current.current=id;if(active)void recordGeneralProductView(marketId,id).catch(()=>{});onRemember?.(id,positions.current.get(id)??0);}},
   canAdd:id=>entries.some(product=>product.id===id),
   menu:(listing,close)=><GeneralSignatureMenu close={close} testPrefix="general-showcase" contextActions={[
     ...(onHide?[{label:'Not interested',onPress:()=>withListing(listing.id,onHide)}]:[]),
     ...(onCompare?[{label:'Compare sellers',onPress:()=>withListing(listing.id,onCompare)}]:[]),
     ...(onWatch?[{label:'Price, stock & promotion alerts',onPress:()=>withListing(listing.id,onWatch)}]:[]),
     ...(onHidden?[{label:'Hidden products',onPress:onHidden}]:[])
    ]}/>}}/>;
}

export function GeneralStorefront({product,marketId,ownerId,pane,cartCount,active,preferences,onBack,onProduct,onPrepare,onCart,onHome,onSaved,onMessage,onPreferenceError,onSave}:{
 product:GeneralProduct;marketId:string;ownerId?:string;pane:'home'|'catalog';cartCount:number;active:boolean;
 preferences:GeneralShoppingPreferences;onBack:()=>void;onProduct:(product:GeneralProduct)=>void;onPrepare:(product:GeneralProduct)=>void;onMessage:()=>void;onCart:()=>void;onHome:()=>void;onSaved:()=>void;onPreferenceError:()=>void;onSave:(product:GeneralProduct)=>void;
}){
 const locale=useConfirmedWantissLocale();
 const cover=useCover(marketId);
 const resume=useContinuityValue<StorefrontResume|undefined>(ownerId?continuityKey(ownerId,marketId,'storefront-'+product.business_id):undefined,undefined,validStorefrontResume);
 const loaded=useRef(new Map<string,GeneralProduct>());
 const load=useCallback(async(query:CatalogueStoreQuery,offset:number)=>{
  const page=await discoverGeneralShop(marketId,product.business_id,query,offset);
  return {count:page.shop_count,days:page.days,items:page.products.map((row,index)=>{
   loaded.current.set(row.id,row);
   return {product:asShoppingProduct(row),section:row.category,day:row.first_published_at?.slice(0,10)??'',sold:0,ordinal:offset+index};
  })};
 },[marketId,product.business_id,locale]);
 if(ownerId&&!resume.ready)return <ActivityIndicator color={colors.accent} style={{flex:1}}/>;
 return <PreviewStorefrontScreen sellerId={product.business_id} initialPane={pane} initialQuery={product.title} active={active}
  favorites={preferences.saved} following={preferences.followed.includes(product.business_id)} cartCount={cartCount} onBack={onBack} onCart={onCart} onExitHome={onHome}
  onProduct={id=>{const row=loaded.current.get(id);if(row)onProduct(row);}} onToggleFavorite={id=>{const row=loaded.current.get(id);if(row&&preferences.ready)onSave(row);}} onToggleFollow={()=>void preferences.toggleFollow(product.business_id).catch(onPreferenceError)} onMessage={onMessage} onAddToCart={none}
  catalogue={{resume:resume.value,remember:resume.set,onSaved,menu:close=><GeneralSignatureMenu close={close} testPrefix="general-store"/>,onPrepare:id=>{const row=loaded.current.get(id);if(row)onPrepare(row);},preferencesReady:preferences.ready,seller:product.merchant_name,cover,load,share:()=>{void Share.share({message:product.merchant_name+' · Wantiss\n'+generalShareLink('shop',product.business_id)}).catch(()=>{});}}}/>;
}

export function GeneralSearchCatalogue({query,marketId,active,onBack,onProduct,saved,onToggleSave,excludeId,visualProductId,categoryId,categoryTitle}:{
 query:string;marketId:string;active:boolean;onBack:()=>void;onProduct:(product:GeneralProduct)=>void;
 saved:readonly string[];onToggleSave?:(product:GeneralProduct)=>void;excludeId?:string;visualProductId?:string;categoryId?:string;categoryTitle?:string;
}){
 const locale=useConfirmedWantissLocale();
 const cover=useCover(marketId);
 const [products,setProducts]=useState<GeneralProduct[]>([]);
 const [pending,setPending]=useState(true),[more,setMore]=useState(true),[error,setError]=useState(false);
 const offset=useRef(0),running=useRef(false),version=useRef(0),categoryOrder=useRef<string[]|undefined>(undefined);
 const load=useCallback(()=>{
  if(running.current)return;
  running.current=true;
  const request=version.current;
  setPending(true);setError(false);
  (async()=>{
   if(categoryId&&!visualProductId){
    const result=categoryOrder.current?await discoveryPage(marketId,categoryOrder.current,offset.current):await freshDiscovery(marketId,categoryId);
    if(version.current===request){if('ids' in result&&Array.isArray(result.ids))categoryOrder.current=result.ids;offset.current=result.next;setMore(result.more);}
    return result.rows;
   }
   return visualProductId?(await findGeneralSimilar(marketId,visualProductId)).products:discoverGeneralProducts(marketId,{query,offset:offset.current});
  })().then(rows=>{
   if(version.current!==request)return;
   if(!categoryId||visualProductId)offset.current+=rows.length;
   setProducts(previous=>visualProductId?rows.filter(row=>row.id!==excludeId):[...previous,...rows.filter(row=>row.id!==excludeId&&!previous.some(item=>item.id===row.id))]);
   if(!categoryId||visualProductId)setMore(!visualProductId&&rows.length===30);
  }).catch(()=>{if(version.current===request)setError(true);}).finally(()=>{
   if(version.current===request){running.current=false;setPending(false);}
  });
 },[marketId,query,excludeId,visualProductId,categoryId,locale]);
 useEffect(()=>{offset.current=0;categoryOrder.current=undefined;setProducts([]);setMore(true);load();return()=>{version.current++;running.current=false;};},[load]);
 useDiscoveryReturn(active&&!!categoryId&&!visualProductId,()=>{version.current++;running.current=false;categoryOrder.current=undefined;offset.current=0;setProducts([]);setMore(true);load();});
 const cards=useMemo(()=>products.map(row=>asShoppingProduct(row)),[products]);
 return <PreviewCatalogScreen title={categoryTitle??(visualProductId?(generalShoppingText('Similar photos',locale)):excludeId?generalShoppingText('Related products by text',locale):generalShoppingText('Results for “{query}”',locale,{query}))} query={query} favorites={saved} onBack={onBack} onToggleFavorite={id=>{const row=products.find(item=>item.id===id);if(row)onToggleSave?.(row);}}
  onProduct={id=>{const row=products.find(item=>item.id===id);if(row)onProduct(row);}}
  catalogue={{products:cards,cover,pending,more,error,fixedCategory:!!categoryId,canSave:!!onToggleSave,onMore:()=>{if(active&&(more||error))load();}}}/>;
}

export function GeneralQuickCartOptions({product,marketId,selection,onBack,onSave}:{
 product:GeneralProduct;marketId:string;selection:PreviewSelection;onBack:()=>void;onSave:(selection:PreviewSelection)=>Promise<void>;
}){
 const photos=useProductGallery(marketId,product.id);
 const variants=useGeneralVariantRows(product,marketId,photos);
 const listing=asShoppingProduct(product,photos);
 const {locale}=useWantissLanguage();
 const {bottom}=useSafeAreaInsets();
 const close=()=>{onBack();return true;};
 usePreviewOverlayBack(close);
 return <PreviewStoreQuickOptions product={listing} initial={selection} bottom={bottom} onClose={onBack} onAdd={onSave}
  variants={variants} quantityTiers={product.quantity_price_tiers} quantityScope={product.quantity_price_scope} quantityMinimum={product.quantity_minimum_order} quantityLocale={locale} renderOptions={variantPicker(listing,variants)}/>;
}

export function GeneralPurchasePreparation({product,marketId,selection,editing,purchaseReview,checkoutAvailable,delivery:accountDelivery,onDelivery,onBack,onSave}:{
 product:GeneralProduct;marketId:string;selection:PreviewSelection;editing:boolean;purchaseReview?:boolean;checkoutAvailable?:boolean;delivery:DemoDelivery;onDelivery:(value:DemoDelivery)=>void;onBack:()=>void;
 onSave?:(selection:PreviewSelection,review?:GeneralPreparedReview)=>Promise<void>;
}){
 const photos=useProductGallery(marketId,product.id);
 const fulfillment=useGeneralFulfillmentPreview(marketId,product.id,accountDelivery.selectedId);
 const variants=useGeneralVariantRows(product,marketId,photos);
 const listing=asShoppingProduct(product,photos);
 const {locale}=useWantissLanguage();
 const delivery=fulfillmentCopy(fulfillment.options);
 const [addons,setAddons]=useState<GeneralReviewAddon[]>([]);
 const [addonsLoading,setAddonsLoading]=useState(!!purchaseReview),[addonsError,setAddonsError]=useState(false);
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  if(!purchaseReview)return;
  let current=true;setAddonsLoading(true);setAddonsError(false);
  freshDiscovery(marketId).then(async ({rows})=>{
   const eligible=rows.filter(row=>row.id!==product.id&&row.currency===product.currency&&row.skus.length===1&&generalQuantityMinimum(row.quantity_price_tiers,row.quantity_minimum_order)<=1&&row.skus[0].available&&(row.skus[0].stock??0)>0).slice(0,12);
   const result=await Promise.all(eligible.map(async row=>{
    const item=generalReviewRows(row,[{options:{sku:row.skus[0].id},quantity:1,mediaIndex:0}])[0];
    const photos=await getPublishedGeneralImages(marketId,row.id,true).catch(()=>[]);
    return {item,product:asShoppingProduct(row,photos)};
   }));if(current)setAddons(result.filter(row=>!!row.item));
  }).catch(()=>{if(current)setAddonsError(true);}).finally(()=>{if(current)setAddonsLoading(false);});
  return()=>{current=false;};
 },[marketId,product.id,product.currency,purchaseReview,attempt]);
 return <PreviewPurchasePreparation product={listing} selection={selection} delivery={accountDelivery} onDelivery={onDelivery}
  onBack={onBack} onContinue={none} intent={purchaseReview?'buy':'cart'} voucherChoice={voucherChoice} onVoucherChoice={none}
  catalogue={{marketId,variants,quantityPriceTiers:product.quantity_price_tiers,quantityScope:product.quantity_price_scope,quantityMinimum:product.quantity_minimum_order,quantityLocale:locale,renderOptions:variantPicker(listing,variants),delivery,editing,purchaseReview,checkoutAvailable,save:onSave,addons,addonsLoading,addonsError,retryAddons:()=>setAttempt(n=>n+1)}}/>;
}

export function useGeneralSavedProducts(marketId:string,ids:readonly string[]){
 const locale=useConfirmedWantissLocale();
 const key=ids.join(';');
 const pageKey=JSON.stringify([marketId,locale,key]);
 const [result,setResult]=useState<{key:string;products:GeneralProduct[];error?:boolean}>();
 const [attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let current=true;
  if(key)readGeneralProductCards(marketId,key.split(';')).then(products=>{if(current)setResult({key:pageKey,products});})
   .catch(()=>{if(current)setResult({key:pageKey,products:[],error:true});});
  return()=>{current=false;};
 },[marketId,key,pageKey,attempt]);
 const page=result?.key===pageKey?result:undefined;
 return {products:page?.products??[],pending:!!key&&!page,error:!!page?.error,retry:()=>setAttempt(value=>value+1)};
}

export function GeneralSavedCatalogue({marketId,ownerId,saved,collections,onBack,onProduct,onToggleSave,onManage}:{
 marketId:string;ownerId?:string;saved:ReturnType<typeof useGeneralSavedProducts>;collections:Record<string,string[]>;onBack:()=>void;onProduct:(product:GeneralProduct)=>void;onToggleSave:(id:string)=>void;onManage?:(collection:string)=>void;
}){
 const {locale}=useWantissLanguage();
 const t=(s:string)=>generalShoppingText(s,locale);
 const cover=useCover(marketId);
 const selectionMemory=useContinuityValue<string>(ownerId?continuityKey(ownerId,marketId,'saved-collection'):undefined,'',(value):value is string=>typeof value==='string'&&value.length<=40);
 const collection=selectionMemory.value,selectCollection=selectionMemory.set;
 const [friends,setFriends]=useState(false);
 const {colors:theme}=useCommerceTheme({},colors);
 const names=[...new Set(saved.products.flatMap(row=>collections[row.id]??[]))];
 const selection=names.includes(collection)?collection:'';
 const products=saved.products.filter(row=>!selection||collections[row.id]?.includes(selection)).map(row=>asShoppingProduct(row));
 return <View style={{flex:1}}>
  <PreviewCatalogScreen title={selection||t('Saved products')} favorites={products.map(row=>row.id)} onBack={onBack}
  onProduct={id=>{const row=saved.products.find(item=>item.id===id);if(row)onProduct(row);}} onToggleFavorite={onToggleSave}
  catalogue={{products,cover,pending:saved.pending,more:false,error:saved.error,onMore:saved.retry,canSave:true}}/>
  <View style={{flexDirection:'row',alignItems:'center',justifyContent:'space-between'}}>
   <Pressable accessibilityRole="button" onPress={()=>setFriends(true)} style={{paddingHorizontal:16,minHeight:44,justifyContent:'center'}}><Text style={{color:theme.accent}}>{t('Friends’ wishlists')}</Text></Pressable>
   {onManage?<Pressable accessibilityRole="button" onPress={()=>onManage(selection)} style={{paddingHorizontal:16,minHeight:44,justifyContent:'center'}}><Text style={{color:theme.accent,fontSize:13}}>{t('Manage')}</Text></Pressable>:null}
  </View>
  {friends?<GeneralFriendWishlists marketId={marketId} onClose={()=>setFriends(false)} onProduct={row=>{setFriends(false);onProduct(row);}}/>:null}
  {names.length?<View style={{paddingHorizontal:12,paddingVertical:6}} accessibilityLabel={t("Saved collections")}>
   <ScrollView horizontal showsHorizontalScrollIndicator={false}>
    {['',...names].map(name=><Pressable key={name} accessibilityRole="button" accessibilityState={{selected:selection===name}}
     onPress={()=>selectCollection(name)} style={{minHeight:44,justifyContent:'center',paddingHorizontal:12}}>
     <Text style={{color:selection===name?colors.accent:colors.ink}}>{name||t('All saved')}</Text>
    </Pressable>)}
   </ScrollView>
  </View>:null}
 </View>;
}

function GeneralFriendWishlists({marketId,onClose,onProduct}:{marketId:string;onClose:()=>void;onProduct:(product:GeneralProduct)=>void}){
 const locale=useConfirmedWantissLocale();
 const t=(s:string)=>generalShoppingText(s,locale);
 const {colors:theme}=useCommerceTheme({},colors),insets=useSafeAreaInsets();
 const [people,setPeople]=useState<ConnectionPerson[]>([]),[friend,setFriend]=useState<ConnectionPerson>(),[products,setProducts]=useState<GeneralProduct[]>([]),[offset,setOffset]=useState(0),[more,setMore]=useState(false),[pending,setPending]=useState(true),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 const cover=useCover(marketId);
 useEffect(()=>{let valid=true;setPending(true);setFailed(false);if(friend){setProducts([]);readGeneralFriendWishlist(marketId,friend.id).then(ids=>readGeneralProductCards(marketId,ids)).then(rows=>{if(valid)setProducts(rows);}).catch(()=>{if(valid)setFailed(true);}).finally(()=>{if(valid)setPending(false);});}
 else readConnections('friends',offset).then(page=>{if(valid){setPeople(page.people);setMore(page.hasMore);}}).catch(()=>{if(valid)setFailed(true);}).finally(()=>{if(valid)setPending(false);});return()=>{valid=false;};},[marketId,friend,offset,attempt,locale]);
 return <Modal visible animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}><View style={{flex:1,backgroundColor:theme.surface,paddingTop:insets.top}}>
 <View style={{flexDirection:'row',justifyContent:'space-between',alignItems:'center',padding:16,borderBottomWidth:.5,borderBottomColor:theme.line}}><Text style={{color:theme.ink,fontSize:18}}>{friend?friend.name||t('Friend'):t('Friends’ wishlists')}</Text><Pressable onPress={()=>friend?setFriend(undefined):onClose()} accessibilityRole="button"><Text style={{color:theme.accent}}>{t(friend?'Back':'Close')}</Text></Pressable></View>
 <ScrollView contentContainerStyle={{padding:16,paddingBottom:insets.bottom+16,gap:8}}>{pending?<Text style={{color:theme.muted}}>{t('Loading…')}</Text>:failed?<Pressable onPress={()=>setAttempt(a=>a+1)}><Text style={{color:theme.muted}}>{t('Could not load wishlist. Tap to retry.')}</Text></Pressable>:friend?products.length?products.map(row=><Pressable key={row.id} accessibilityRole="button" onPress={()=>onProduct(row)} style={{flexDirection:'row',gap:12,alignItems:'center',paddingVertical:8,borderBottomWidth:.5,borderBottomColor:theme.line}}>{cover(row.id,{width:56,height:56,borderRadius:6})}<View style={{flex:1}}><Text style={{color:theme.ink}} numberOfLines={2}>{row.title}</Text><Text style={{color:theme.muted}}>{formatShoppingPrice(asShoppingProduct(row))}</Text></View></Pressable>):<Text style={{color:theme.muted}}>{t('No shared products.')}</Text>:<>
  {people.length?people.map(person=><Pressable key={person.id} accessibilityRole="button" onPress={()=>setFriend(person)} style={{paddingVertical:14,borderBottomWidth:.5,borderBottomColor:theme.line}}><Text style={{color:theme.ink}}>{person.name||t('Wantiss friend')}</Text></Pressable>):<Text style={{color:theme.muted}}>{t('No friends yet.')}</Text>}
  {offset>0?<Pressable onPress={()=>setOffset(v=>Math.max(0,v-40))}><Text style={{color:theme.accent,paddingVertical:10}}>{t('Previous')}</Text></Pressable>:null}{more?<Pressable onPress={()=>setOffset(v=>v+40)}><Text style={{color:theme.accent,paddingVertical:10}}>{t('Next')}</Text></Pressable>:null}
 </>}</ScrollView></View></Modal>;
}
