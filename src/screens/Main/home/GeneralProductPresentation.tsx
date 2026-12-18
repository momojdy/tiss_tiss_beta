import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {Share,View,type ImageStyle,type StyleProp} from 'react-native';
import {browseGeneralStorefront,discoverGeneralProducts,discoverGeneralShop,getPublishedGeneralImages,readGeneralProductService,type GeneralProduct,type GeneralProductService} from '../../../lib/generalCommerce';
import {PreviewProductScreen} from './discovery/PreviewProductScreen';
import {PreviewDiscoveryScreen} from './discovery/PreviewMediaScreens';
import {PreviewStorefrontScreen,type CatalogueStoreQuery} from './discovery/PreviewStorefrontScreen';
import {PreviewCatalogScreen} from './discovery/PreviewBrowseScreens';
import {PreviewImage,colors} from './discovery/PreviewPrimitives';
import {emptyVoucherChoice} from './discovery/previewVoucherModel';
import {formatShoppingPrice,type PreviewProduct,type PreviewSelection} from './discovery/previewTypes';
import {ShoppingActionMenu} from './ShoppingActionMenu';

type StoredPhoto=Awaited<ReturnType<typeof getPublishedGeneralImages>>[number];
const none=()=>{};
const voucherChoice=emptyVoucherChoice();
const emptyDelivery={addresses:[],selectedId:null};

function useProductGallery(marketId:string,productId:string,coverOnly=false){
 const [photos,setPhotos]=useState<StoredPhoto[]>();
 useEffect(()=>{
  let active=true;
  getPublishedGeneralImages(marketId,productId,coverOnly).then(assets=>{if(active)setPhotos(assets.filter(asset=>asset.url));})
   .catch(()=>{if(active)setPhotos([]);});
  return()=>{active=false;};
 },[marketId,productId,coverOnly]);
 return photos;
}

function asShoppingProduct(product:GeneralProduct,photos:readonly StoredPhoto[]=[]):PreviewProduct{
 const specs=[{label:'Collection',value:product.category}];
 const weight=product.weight_grams;
 if(weight&&weight>0)specs.push({label:'Weight',value:weight+' g'});
 if(product.skus.length>1)specs.push({label:'Options',value:product.skus.map(sku=>sku.name).join(' · ')});
 specs.push({label:'Seller',value:product.merchant_name});
 const images=photos.flatMap(photo=>photo.url?[{uri:photo.url,width:photo.width,height:photo.height}]:[]);
 return {id:product.id,catalogue:true,currency:product.currency,title:product.title,description:product.description,
  subtitle:product.description.split('\n')[0]??'',category:product.category,tags:[],specs,
  isNew:product.is_new,price:product.price_minor/100,originalPrice:product.compare_at_minor!=null?product.compare_at_minor/100:undefined,
  color:colors.cream,images,imageRatio:images[0]?.height?images[0].width/images[0].height:1,
  sellerId:product.business_id,sellerName:product.merchant_name,sourceLabel:product.category,
  delivery:'',rating:0,reviewCount:0,soldLabel:'',options:[]};
}

function GeneralCover({marketId,productId,style}:{marketId:string;productId:string;style:StyleProp<ImageStyle>}){
 const photo=useProductGallery(marketId,productId,true)?.[0];
 return photo?.url?<PreviewImage source={{uri:photo.url}} contentFit="cover" style={style} showSkeleton/>:
  <View style={[style,{backgroundColor:colors.soft}]} />;
}

function useCover(marketId:string){
 return useCallback((productId:string,style:StyleProp<ImageStyle>)=>
  <GeneralCover marketId={marketId} productId={productId} style={style}/>,[marketId]);
}

function share(product:PreviewProduct){
 void Share.share({message:product.title+' · '+formatShoppingPrice(product)}).catch(()=>{});
}

export function GeneralProductPresentation({product,marketId,cartCount,busy,active,initialPhoto,initiallyAdding,onBack,onStore,onCart,onAdd,onProduct,onSearch,onHome}:{
 product:GeneralProduct; marketId:string;cartCount:number;busy:boolean;active:boolean;initialPhoto:number;initiallyAdding?:boolean;
 onBack:()=>void;onStore:(pane:'home'|'catalog')=>void;onCart:()=>void;onAdd:(id:string,quantity:number)=>Promise<void>;
 onProduct:(product:GeneralProduct)=>void;onSearch:(query:string)=>void;onHome:()=>void;
}){
 const photos=useProductGallery(marketId,product.id);
 const cover=useCover(marketId);
 const [service,setService]=useState<GeneralProductService|null>();
 const [shop,setShop]=useState<GeneralProduct[]>([]);
 const [selection,setSelection]=useState<PreviewSelection>(()=>({options:{sku:(product.skus.find(row=>row.available)??product.skus[0])?.id??''},quantity:1,mediaIndex:initialPhoto}));
 useEffect(()=>{
  let current=true;
  readGeneralProductService(marketId,product.id).then(data=>{if(current)setService(data);}).catch(()=>{if(current)setService(null);});
  browseGeneralStorefront(marketId,product.business_id,0,7).then(data=>{if(current)setShop(data);}).catch(()=>{});
  return()=>{current=false;};
 },[marketId,product.id,product.business_id]);
 const listing=useMemo(()=>asShoppingProduct({...product,weight_grams:service?.weight_grams??product.weight_grams},photos),
  [product,service?.weight_grams,photos]);
 const shopPicks=useMemo(()=>shop.slice(0,6).map(row=>asShoppingProduct(row)),[shop]);
 const related=useMemo(()=>shop.filter(row=>row.id!==product.id).slice(0,6).map(row=>asShoppingProduct(row)),[product.id,shop]);
 const delivery=service===undefined?'Checking delivery availability…':
  service?.delivery_available?service.pickup_available?'Delivery and store pickup available':'Delivery areas available':
  service?.pickup_available?'Store pickup available':'Delivery is unavailable for this product';
 const returns=service?.return_window_days!=null?service.return_window_days+'-day return window':'Return details unavailable';
 return <PreviewProductScreen product={listing} active={active} selection={selection} onSelectionChange={setSelection}
  saved={false} cartCount={cartCount} following={false} onToggleFollow={none} joinedGroupIds={[]} previewCommitmentsUsdCents={0}
  onPreviewJoinGroup={none} delivery={emptyDelivery} deliveryConfirmed={false} onDeliveryChange={none}
  voucherChoice={voucherChoice} onVoucherChoice={none}
  catalogue={{shop:shopPicks,related,cover,delivery,returns,busy,photosLoading:!photos,initiallyAdding,add:onAdd,
   variants:product.skus.map(sku=>({...sku,price:sku.price_minor/100})),
   menu:close=><ShoppingActionMenu onClose={close} actions={[
    {label:'Shop',icon:'storefront-outline',onPress:()=>onStore('home')},
    {label:'Cart',icon:'cart-outline',onPress:onCart},
    {label:'Share',icon:'share-variant-outline',onPress:()=>share(listing)},
   ]}/>}}
  actions={{onBack,onSearch,onCart,onShop:()=>onStore('home'),onShopProducts:()=>onStore('catalog'),onExitHome:onHome,
   onProduct:id=>{const match=shop.find(row=>row.id===id);if(match&&match.id!==product.id)onProduct(match);},
   onGroupProduct:none,onCompareOffers:none,onMessage:none,onLive:none,onToggleFavorite:none,onAddToCart:none,onBuy:none}}/>;
}

export function GeneralShowcase({products,initialProduct,marketId,active,onBack,onDetails,onStore,onCart,onMore,onHome,cartCount}:{
 products:GeneralProduct[];initialProduct:GeneralProduct;marketId:string;active:boolean;cartCount:number;
 onBack:()=>void;onDetails:(product:GeneralProduct,photo:number,adding?:boolean)=>void;
 onStore:(product:GeneralProduct)=>void;onCart:()=>void;onMore?:()=>void;onHome:()=>void;
}){
 const positions=useRef(new Map<string,number>());
 const entries=useMemo(()=>products.some(product=>product.id===initialProduct.id)?products:[initialProduct,...products],[products,initialProduct]);
 const cards=useMemo(()=>entries.map(product=>asShoppingProduct(product)),[entries]);
 const loadPhotos=useCallback(async(id:string)=>asShoppingProduct(initialProduct,await getPublishedGeneralImages(marketId,id)).images,[marketId,initialProduct]);
 const open=(id:string,adding=false)=>{const product=entries.find(item=>item.id===id);if(product)onDetails(product,positions.current.get(id)??0,adding);};
 const shop=(sellerId:string)=>{const product=entries.find(item=>item.business_id===sellerId);if(product)onStore(product);};
 const openListingShop=(id:string)=>{const product=entries.find(item=>item.id===id);if(product)onStore(product);};
 return <PreviewDiscoveryScreen initialProductId={initialProduct.id} screenActive={active} favorites={[]} followedSellerIds={[]} cartCount={cartCount}
  onBack={onBack} onShop={shop} onCart={onCart} onProduct={id=>open(id)} onQuickAdd={id=>open(id,true)} onExitHome={onHome}
  onGroupBuy={none} onMessage={none} onQuickBuy={none} onToggleFavorite={none} onToggleFollow={none} onCompareOffers={none} onLive={none}
  catalogue={{products:cards,loadPhotos,onMore,onShop:openListingShop,initialPhoto:id=>positions.current.get(id)??0,onPhoto:(id,index)=>{positions.current.set(id,index);},
   canAdd:id=>entries.find(product=>product.id===id)?.skus.some(option=>option.available)??false,
   menu:(listing,close)=><ShoppingActionMenu onClose={close} actions={[
    {label:'Shop',icon:'storefront-outline',onPress:()=>openListingShop(listing.id)},
    {label:'Cart',icon:'cart-outline',onPress:onCart},
    {label:'Share',icon:'share-variant-outline',onPress:()=>share(listing)},
   ]}/>}}/>;
}

export function GeneralStorefront({product,marketId,pane,cartCount,active,onBack,onProduct,onCart,onHome}:{
 product:GeneralProduct;marketId:string;pane:'home'|'catalog';cartCount:number;active:boolean;
 onBack:()=>void;onProduct:(product:GeneralProduct)=>void;onCart:()=>void;onHome:()=>void;
}){
 const cover=useCover(marketId);
 const loaded=useRef(new Map<string,GeneralProduct>());
 const load=useCallback(async(query:CatalogueStoreQuery,offset:number)=>{
  const page=await discoverGeneralShop(marketId,product.business_id,query,offset);
  return {count:page.shop_count,days:page.days,items:page.products.map((row,index)=>{
   loaded.current.set(row.id,row);
   return {product:asShoppingProduct(row),section:row.category,day:row.first_published_at?.slice(0,10)??'',sold:0,ordinal:offset+index};
  })};
 },[marketId,product.business_id]);
 return <PreviewStorefrontScreen sellerId={product.business_id} initialPane={pane} initialQuery={product.title} active={active}
  favorites={[]} following={false} cartCount={cartCount} onBack={onBack} onCart={onCart} onExitHome={onHome}
  onProduct={id=>{const row=loaded.current.get(id);if(row)onProduct(row);}} onToggleFavorite={none} onToggleFollow={none} onMessage={none} onAddToCart={none}
  catalogue={{seller:product.merchant_name,cover,load,share:()=>{void Share.share({message:product.merchant_name+' · Wantiss'}).catch(()=>{});}}}/>;
}

export function GeneralSearchCatalogue({query,marketId,active,onBack,onProduct}:{
 query:string;marketId:string;active:boolean;onBack:()=>void;onProduct:(product:GeneralProduct)=>void;
}){
 const cover=useCover(marketId);
 const [products,setProducts]=useState<GeneralProduct[]>([]);
 const [pending,setPending]=useState(true),[more,setMore]=useState(true),[error,setError]=useState(false);
 const offset=useRef(0),running=useRef(false),version=useRef(0);
 const load=useCallback(()=>{
  if(running.current)return;
  running.current=true;
  const request=version.current;
  setPending(true);setError(false);
  discoverGeneralProducts(marketId,{query,offset:offset.current}).then(rows=>{
   if(version.current!==request)return;
   offset.current+=rows.length;
   setProducts(previous=>[...previous,...rows.filter(row=>!previous.some(item=>item.id===row.id))]);
   setMore(rows.length===30);
  }).catch(()=>{if(version.current===request)setError(true);}).finally(()=>{
   if(version.current===request){running.current=false;setPending(false);}
  });
 },[marketId,query]);
 useEffect(()=>{load();return()=>{version.current++;running.current=false;};},[load]);
 const cards=useMemo(()=>products.map(row=>asShoppingProduct(row)),[products]);
 return <PreviewCatalogScreen title={query} query={query} favorites={[]} onBack={onBack} onToggleFavorite={none}
  onProduct={id=>{const row=products.find(item=>item.id===id);if(row)onProduct(row);}}
  catalogue={{products:cards,cover,pending,more,error,onMore:()=>{if(active&&more)load();}}}/>;
}
