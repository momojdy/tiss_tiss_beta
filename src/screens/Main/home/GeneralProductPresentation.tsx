import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,FlatList,Image,Pressable,ScrollView,Share,Text,View,useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {generalMoney,getPublishedGeneralImages,browseGeneralStorefront,readGeneralProductService,type GeneralProductService,type GeneralProduct} from '../../../lib/generalCommerce';
import {ProductChromeIcon,SmallAction,useProductPresentation,ShoppingProductText as Copy,ProductSheetLayer,SectionHeading,ShopLinkIcon,shoppingProductHeroHeight,PRODUCT_SECTION_TAB_HEIGHT} from './discovery/PreviewProductScreen';
import {shoppingShowcaseStyles as showcaseStyles} from './discovery/PreviewMediaScreens';
import {getPreviewPanoramaLayout} from './discovery/previewImmersiveFeed';
import {PreviewImage} from './discovery/PreviewPrimitives';
import {PreviewProductMotion} from './discovery/PreviewProductMediaExtras';
import {shoppingPicksTabs,useShoppingPicksTheme} from './discovery/PreviewProductDeepSections';
import {PreviewMerchantHeader} from './discovery/PreviewMerchantControls';
import {PreviewReturnTopButton} from './discovery/PreviewReturnTopButton';
import {PreviewBookmarkIcon} from './discovery/PreviewBookmarkIcon';
import {ThinMenuIcon} from '../../../shared/quickMenu/ThinMenuIcon';
import {FloatingQuickMenuButton,QUICK_MENU_DOT_SIZES} from '../../../shared/quickMenu/FloatingQuickMenuButton';
import {ShoppingActionMenu} from './ShoppingActionMenu';

function useProductGallery(marketId:string,productId:string,coverOnly=false){
 const [photos,setPhotos]=useState<Awaited<ReturnType<typeof getPublishedGeneralImages>>>();
 useEffect(()=>{
  let active=true;
  getPublishedGeneralImages(marketId,productId,coverOnly).then(assets=>{
   if(active)setPhotos(assets.filter(asset=>asset.url));
  }).catch(()=>{if(active)setPhotos([]);});
  return()=>{active=false;};
 },[marketId,productId,coverOnly]);
 return photos;
}

type Props={
 product:GeneralProduct;
 marketId:string;
 sku:string;
 busy:boolean;
 cartCount:number;
 onSku:(sku:string)=>void;
 onBack:()=>void;
 onStore:()=>void;
 onCart:()=>void;
 onAdd:()=>void;
 onSearch:(query:string)=>void;
 onProduct:(product:GeneralProduct)=>void;
};
type ProductSection='Product'|'Reviews'|'Details'|'Picks';
const sections:readonly ProductSection[]=['Product','Reviews','Details','Picks'];

function PicksCover({marketId,productId,style}:{marketId:string;productId:string;style:React.ComponentProps<typeof PreviewImage>['style']}){
 const photo=useProductGallery(marketId,productId,true)?.[0];
 return photo?.url?<PreviewImage source={{uri:photo.url}} style={style} contentFit="cover" showSkeleton/>:null;
}

function GeneralShopPicks({products,marketId,width,onProduct,onStore}:{products:GeneralProduct[];marketId:string;width:number;onProduct:(product:GeneralProduct)=>void;onStore:()=>void}){
 const {styles,colors}=useShoppingPicksTheme();
 const [tab,setTab]=useState<(typeof shoppingPicksTabs)[number]['id']>('featured');
 const items=tab==='new'?products.filter(item=>item.is_new):tab==='featured'||tab==='all'?products:[];
 const itemWidth=Math.max(76,Math.floor((width-48)/3));
 return <View style={styles.recommendations} testID="general-shop-picks">
  <View style={styles.shopTabRow}>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.shopTabScroll} contentContainerStyle={styles.tabs} accessibilityLabel="Sort shop products">
    {shoppingPicksTabs.map(item=><Pressable key={item.id} accessibilityRole="tab" accessibilityState={{selected:tab===item.id}}
     onPress={()=>setTab(item.id)} style={styles.tab}>
     <Text style={[styles.tabText,tab===item.id&&styles.tabActive]}>{item.label}</Text>
     {tab===item.id?<View style={styles.tabLine}/>:null}
    </Pressable>)}
   </ScrollView>
   <Pressable accessibilityRole="button" accessibilityLabel="Browse shop" onPress={onStore} style={styles.shopTabMore}>
    <Ionicons name="chevron-forward" size={15} color={colors.muted}/>
   </Pressable>
  </View>
  {items.length?<View style={styles.grid}>{items.slice(0,6).map(item=><Pressable key={item.id} accessibilityRole="button"
   accessibilityLabel={'View '+item.title} onPress={()=>onProduct(item)} style={[styles.gridItem,{width:itemWidth}]}>
   <View style={styles.gridImage}><PicksCover marketId={marketId} productId={item.id} style={{width:'100%',height:'100%'}}/></View>
   <Text numberOfLines={2} style={styles.gridName}>{item.title}</Text>
   <View style={styles.priceRow}><Text numberOfLines={1} style={styles.gridPrice}>{generalMoney(item.price_minor,item.currency)}</Text></View>
  </Pressable>)}</View>:<Text style={styles.note}>{tab==='group'?'No active group offers.':tab==='popular'||tab==='rated'?'Shop rankings are unavailable.':'No products available in this selection.'}</Text>}
 </View>;
}

export function GeneralProductPresentation({product,marketId,sku,busy,cartCount,onSku,onBack,onStore,onCart,onAdd,onSearch,onProduct}:Props){
 const {styles,colors}=useProductPresentation();
 const insets=useSafeAreaInsets();
 const {width,height,fontScale}=useWindowDimensions();
 const scroll=useRef<ScrollView>(null);
 const gallery=useRef<ScrollView>(null);
 const sectionOffsets=useRef<Partial<Record<ProductSection,number>>>({});
 const photos=useProductGallery(marketId,product.id);
 const [index,setIndex]=useState(0);
 const [fullscreen,setFullscreen]=useState(false);
 const [dockHeight,setDockHeight]=useState(0);
 const [offset,setOffset]=useState(0);
 const [menu,setMenu]=useState(false);
 const [sheet,setSheet]=useState<'delivery'|'returns'|'options'|'preview'|null>(null);
 const [service,setService]=useState<GeneralProductService|null>();
 const [shop,setShop]=useState<GeneralProduct[]>([]);
 useEffect(()=>{
  let active=true;
  readGeneralProductService(marketId,product.id).then(data=>{if(active)setService(data);}).catch(()=>{if(active)setService(null);});
  browseGeneralStorefront(marketId,product.business_id).then(data=>{if(active)setShop(data);}).catch(()=>{});
  return()=>{active=false;};
 },[marketId,product.id,product.business_id]);
 const heroHeight=fullscreen?height:shoppingProductHeroHeight(height,width,dockHeight);
 const sticky=offset>=Math.max(180,heroHeight-65)&&!fullscreen;
 const stickyTop=insets.top+54;
 const headerInk=sticky?colors.ink:'#fff';
 const stackDock=width<320||fontScale>1.3;
 const activeSection=sections.filter(section=>offset+stickyTop+PRODUCT_SECTION_TAB_HEIGHT+12>=(sectionOffsets.current[section]??Infinity)).sort((a,b)=>(sectionOffsets.current[b]??0)-(sectionOffsets.current[a]??0))[0]??'Product';
 const jump=(section:ProductSection)=>scroll.current?.scrollTo({y:section==='Product'?0:Math.max(0,(sectionOffsets.current[section]??0)-stickyTop-PRODUCT_SECTION_TAB_HEIGHT-8),animated:true});
 const activeSku=product.skus.find(item=>item.id===sku);
 const allowed=!!activeSku?.available&&!busy;
 const price=generalMoney(activeSku?.price_minor??product.price_minor,product.currency);
 const share=()=>{void Share.share({message:product.title+' · '+price}).catch(()=>{});};
 const delivery=service===undefined?'Checking delivery availability…':service?.delivery_available?'Delivery areas available':service?.pickup_available?'Store pickup available':'Delivery is unavailable for this product';
 const move=(position:number)=>{
  setIndex(position);
  gallery.current?.scrollTo({x:position*width,animated:true});
 };
 const back=()=>{
  if(menu){setMenu(false);return;}
  if(sheet){setSheet(null);return;}
  if(fullscreen){setFullscreen(false);return;}
  onBack();
 };
 const headerButton=(name:'back'|'share'|'cart',label:string,onPress:()=>void)=>
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
   style={({pressed})=>[styles.heroHeaderButton,sticky&&styles.heroHeaderButtonPlain,pressed&&styles.pressed]}>
   <ProductChromeIcon name={name} color={headerInk}/>
   {name==='cart'&&cartCount>0?<View style={styles.headerCount}><Copy style={styles.countText}>{cartCount>99?'99+':cartCount}</Copy></View>:null}
  </Pressable>;
 return <View style={styles.page} testID="general-product-detail">
  <ScrollView ref={scroll} showsVerticalScrollIndicator={false} scrollEventThrottle={64}
   onScroll={event=>setOffset(event.nativeEvent.contentOffset.y)}
   contentContainerStyle={[styles.scrollContent,{paddingBottom:fullscreen?0:24+dockHeight}]}>
   <View style={[styles.gallery,{height:heroHeight,backgroundColor:colors.soft}]}>
    {photos?.length?<ScrollView ref={gallery} horizontal pagingEnabled directionalLockEnabled
     showsHorizontalScrollIndicator={false} scrollEventThrottle={64}
     onScroll={event=>setIndex(Math.max(0,Math.min(photos.length-1,Math.round(event.nativeEvent.contentOffset.x/width))))}
     onLayout={()=>gallery.current?.scrollTo({x:index*width,animated:false})}>
     {photos.map((photo,i)=><Pressable key={photo.id} accessibilityRole="button" accessibilityLabel={'Open product photo '+(i+1)+' of '+photos.length}
      onPress={()=>{move(i);setFullscreen(true);}} disabled={fullscreen} style={{width,height:heroHeight}}>
      <PreviewImage source={{uri:photo.url!}} accessibilityLabel={product.title+', photo '+(i+1)}
       style={{width,height:heroHeight}} contentFit={fullscreen?'contain':'cover'} showSkeleton/>
     </Pressable>)}
    </ScrollView>:<View style={{flex:1,alignItems:'center',justifyContent:'center'}}>
     {photos?<Copy>Photos unavailable</Copy>:<ActivityIndicator color={colors.accent}/>}
    </View>}
    {!fullscreen?<View pointerEvents="none" style={[styles.galleryBadge,{top:insets.top+66}]}>
     <Ionicons name="sparkles-outline" color={colors.ink} size={12}/><Copy style={styles.galleryBadgeText}>{product.category}</Copy>
    </View>:null}
    {photos?.length?<View style={styles.galleryTools}>
     {!fullscreen&&photos.length>1?<Pressable accessibilityRole="button" accessibilityLabel="Open motion photo preview" onPress={()=>setSheet('preview')} style={styles.galleryCounter}>
      <Ionicons name="play-outline" size={14} color="#fff"/><Copy style={styles.galleryCounterText}>Preview</Copy>
     </Pressable>:null}
     <Pressable accessibilityRole="button" accessibilityLabel={fullscreen?'Close full gallery':'Open full gallery'}
      onPress={()=>setFullscreen(current=>!current)} style={styles.galleryCounter}>
      <Ionicons name={fullscreen?'contract-outline':'expand-outline'} size={13} color="#fff"/>
      <Copy maxFontSizeMultiplier={1.2} style={styles.galleryCounterText}>{index+1} / {photos.length}</Copy>
     </Pressable>
    </View>:null}
    {!fullscreen&&photos&&photos.length>1?<View style={[styles.verticalVariantRail,{top:insets.top+66}]}>
     <ScrollView nestedScrollEnabled bounces={false} showsVerticalScrollIndicator={false} contentContainerStyle={styles.variantRailContent}>
      {photos.map((photo,i)=><Pressable key={photo.id} style={styles.variantRailItem} accessibilityRole="button"
       accessibilityLabel={'Show photo '+(i+1)} accessibilityState={{selected:i===index}} onPress={()=>move(i)}>
       <View style={[styles.variantImageFrame,i===index&&styles.variantImageSelected]}>
        <PreviewImage source={{uri:photo.url!}} style={styles.variantThumb}/>
       </View>
       <Copy numberOfLines={1} maxFontSizeMultiplier={1.2} style={styles.variantRailLabel}>{i===0?'Photos':i+1}</Copy>
      </Pressable>)}
     </ScrollView>
    </View>:null}
   </View>
   {!fullscreen?<View>
    <View style={styles.productIntro}>
     <View style={styles.priceRow}><View style={styles.priceGroup}>
      <Copy maxFontSizeMultiplier={1.35} style={styles.price}>{price}</Copy>
      {product.compare_at_minor!=null&&product.compare_at_minor>(activeSku?.price_minor??product.price_minor)?
       <Copy style={styles.referencePrice}>{generalMoney(product.compare_at_minor,product.currency)}</Copy>:null}
     </View></View>
     <Copy accessibilityRole="header" numberOfLines={2} style={styles.productTitle}>{product.title}</Copy>
     {!product.skus.some(option=>option.available)?<Copy style={styles.rowDetail}>Unavailable</Copy>:null}
    </View>
    <View style={styles.fineDivider}/>
    <Pressable accessibilityRole="button" accessibilityLabel="View delivery and shipping details" onPress={()=>setSheet('delivery')} style={styles.deliveryRow}>
     <Ionicons name="car-outline" size={17} color={colors.ink}/>
     <View style={styles.flex}><Copy style={[styles.rowTitle,styles.deliveryGreen]}>Delivery address</Copy>
      <Copy numberOfLines={1} style={[styles.rowDetail,styles.deliveryGreen]}>{delivery}</Copy></View>
     <Ionicons name="chevron-forward" size={15} color={colors.muted}/>
    </Pressable>
    <View style={styles.insetDivider}/>
    <Pressable accessibilityRole="button" onPress={()=>setSheet('returns')} style={styles.guaranteeRow}>
     <Ionicons name="shield-checkmark-outline" size={17} color={colors.ink}/>
     <Copy style={[styles.rowTitle,styles.flex]}>Service guarantees</Copy>
     <Copy style={styles.rowDetail}>Returns · Refunds</Copy><Ionicons name="chevron-forward" size={15} color={colors.muted}/>
    </Pressable>
    <View style={styles.insetDivider}/>
    <Pressable accessibilityRole="button" accessibilityLabel="Choose product options" onPress={()=>setSheet('options')} style={styles.infoRow}>
     <Ionicons name="options-outline" size={18} color={colors.ink}/>
     <View style={styles.flex}><Copy style={styles.rowTitle}>Your selection</Copy>
      <Copy style={styles.rowDetail}>{activeSku?activeSku.name+' · Qty 1':'Choose an option'}</Copy>
     </View>
     <View style={styles.selectionThumbs}>{photos?.slice(0,2).map(photo=><PreviewImage key={photo.id} source={{uri:photo.url!}} style={styles.selectionThumb}/>)}</View>
     <Ionicons name="chevron-forward" size={16} color={colors.muted}/>
    </Pressable>
    <View onLayout={event=>{sectionOffsets.current.Reviews=heroHeight+event.nativeEvent.layout.y;}} style={[styles.section,styles.feedbackSection]}>
     <SectionHeading title="Reviews"/><Copy style={styles.rowDetail}>Reviews are unavailable for this listing.</Copy>
    </View>
    <View style={[styles.section,styles.shopSection]}>
     <View style={styles.shopIdentityRow}>
      <Pressable accessibilityRole="button" accessibilityLabel={'Visit '+product.merchant_name} onPress={onStore} style={styles.sellerRow}>
       <View style={[styles.sellerAvatar,{backgroundColor:colors.cream}]}><ShopLinkIcon name="shop" size={26} color={colors.ink}/></View>
       <View style={styles.flex}><Copy style={styles.sellerName}>{product.merchant_name}</Copy></View>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Follow shop, unavailable" accessibilityState={{disabled:true}} disabled style={styles.shopFollow}>
       <Copy style={styles.shopFollowText}>+ Follow</Copy>
      </Pressable>
     </View>
     <View style={styles.shopLinks}>
      <Pressable accessibilityRole="button" onPress={onStore} style={styles.shopLink}><ShopLinkIcon name="shop"/><Copy style={styles.shopLinkText}>Visit shop</Copy></Pressable>
      <View style={styles.shopLinkDivider}/>
      <Pressable accessibilityRole="button" onPress={onStore} style={styles.shopLink}><ShopLinkIcon name="bag"/><Copy style={styles.shopLinkText}>All products</Copy></Pressable>
     </View>
    </View>
    <View onLayout={event=>{sectionOffsets.current.Picks=heroHeight+event.nativeEvent.layout.y;}}>
     <GeneralShopPicks products={shop} marketId={marketId} width={width} onProduct={onProduct} onStore={onStore}/>
    </View>
    <View onLayout={event=>{sectionOffsets.current.Details=heroHeight+event.nativeEvent.layout.y;}} style={styles.section}>
     <SectionHeading title="Product details"/><Copy style={styles.description}>{product.description}</Copy>
    </View>
   </View>:null}
  </ScrollView>
  {sticky?<View style={[styles.sectionTabs,styles.stickySectionTabs,{top:stickyTop}]} accessibilityRole="tablist">
   {sections.map(section=><Pressable key={section} accessibilityRole="tab" accessibilityState={{selected:activeSection===section}}
    style={styles.sectionTab} onPress={()=>jump(section)}>
    <Copy maxFontSizeMultiplier={1.35} style={[styles.tabText,activeSection===section&&styles.tabSelected]}>{section}</Copy>
    {activeSection===section?<View style={styles.tabUnderline}/>:null}
   </Pressable>)}
  </View>:null}
  <View pointerEvents="box-none" style={[styles.heroHeader,{paddingTop:insets.top},sticky&&styles.heroHeaderScrolled]}>
   <View pointerEvents="box-none" style={styles.heroHeaderRow}>
    {headerButton('back','Go back',back)}
    {sticky?<Pressable accessibilityRole="button" accessibilityLabel="Search products" onPress={()=>onSearch(product.title)} style={styles.heroHeaderSearch}>
     <ProductChromeIcon name="search" color={colors.muted}/><Copy numberOfLines={1} style={styles.heroHeaderSearchText}>{product.title}</Copy>
    </Pressable>:<View style={styles.heroHeaderSpacer}/>}
    {!fullscreen?<>
     {headerButton('share','Share product',share)}{headerButton('cart','Open cart',onCart)}
     <Pressable accessibilityRole="button" accessibilityLabel="Open product quick menu" onPress={()=>setMenu(true)}
      style={[styles.heroHeaderButton,styles.heroHeaderDots,sticky&&styles.heroHeaderButtonPlain]}>
      {QUICK_MENU_DOT_SIZES.map(size=><View key={size} pointerEvents="none" style={{width:size,height:size,borderRadius:size/2,backgroundColor:headerInk}}/>)}
     </Pressable>
    </>:null}
   </View>
  </View>
  {!fullscreen?<View pointerEvents="box-none" style={styles.floatingDock}>
   <View onLayout={event=>setDockHeight(event.nativeEvent.layout.height)} pointerEvents="box-none"
    style={[styles.dock,{paddingBottom:Math.max(8,insets.bottom)}]}>
    <View style={[styles.dockPill,stackDock&&styles.dockStack]}>
     <View style={[styles.dockUtilities,stackDock&&styles.dockUtilitiesWide]}>
      <SmallAction icon="shop" label="Shop" onPress={onStore}/>
      <SmallAction icon="save" label="Save"/>
      <SmallAction icon="support" label="Message"/>
     </View>
     <View style={[styles.dockButtons,stackDock&&styles.dockButtonsStack]}>
      <Pressable accessibilityRole="button" accessibilityState={{disabled:busy||!product.skus.some(option=>option.available)}}
       disabled={busy||!product.skus.some(option=>option.available)} onPress={()=>setSheet('options')} style={styles.addButton}>
       <Copy maxFontSizeMultiplier={1.3} style={styles.addText}>Add to cart</Copy>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Buy now, checkout unavailable" accessibilityState={{disabled:true}} disabled style={styles.buyButton}>
       <Copy maxFontSizeMultiplier={1.3} style={styles.buyText}>Buy now</Copy>
      </Pressable>
     </View>
    </View>
   </View>
  </View>:null}
  {offset>heroHeight+240&&!fullscreen&&!sheet&&!menu?<PreviewReturnTopButton bottom={dockHeight+18} onPress={()=>jump('Product')}/>:null}
  {sheet?<ProductSheetLayer title={sheet==='delivery'?'Delivery address':sheet==='returns'?'Service guarantees':sheet==='preview'?'Preview':'Your selection'}
   onClose={()=>setSheet(null)} maxHeight={Math.max(240,Math.min(height*.87,height-insets.top-24))} bottomInset={insets.bottom}
   footer={sheet==='options'?<Pressable accessibilityRole="button" accessibilityState={{disabled:!allowed}} disabled={!allowed}
    onPress={()=>{setSheet(null);onAdd();}} style={[styles.addButton,!allowed&&{opacity:.52}]}><Copy style={styles.addText}>Add to cart</Copy></Pressable>:undefined}>
   {sheet==='delivery'?<Copy>{delivery}{service?.pickup_available&&service.delivery_available?' · Store pickup available':''}</Copy>:null}
   {sheet==='returns'?<Copy>{service?.return_window_days!=null?'Return window: '+service.return_window_days+' days.':'Return and refund details are unavailable.'}</Copy>:null}
   {sheet==='preview'&&photos?.length?<PreviewProductMotion product={{images:photos.map(photo=>({uri:photo.url!}))}} start={index}
    onPhoto={i=>{move(i);setSheet(null);setFullscreen(true);}}/>:null}
   {sheet==='options'?product.skus.map(option=><Pressable key={option.id} accessibilityRole="radio"
    accessibilityState={{checked:sku===option.id}} onPress={()=>onSku(option.id)} style={[styles.guaranteeRow,sku===option.id&&{backgroundColor:colors.blush}]}>
     <Copy style={[styles.rowTitle,styles.flex]}>{option.name}</Copy>
     <Copy style={styles.rowDetail}>{generalMoney(option.price_minor,product.currency)}{option.available?'':' · Unavailable'}</Copy>
    </Pressable>):null}
  </ProductSheetLayer>:null}
  {menu?<ShoppingActionMenu onClose={()=>setMenu(false)} actions={[
   {label:'Shop',icon:'storefront-outline',onPress:onStore},{label:'Cart',icon:'cart-outline',onPress:onCart},{label:'Share',icon:'share-variant-outline',onPress:share},
  ]}/>:null}
 </View>;
}

type ShowcaseProps={
 products:GeneralProduct[];
 initialProduct:GeneralProduct;
 marketId:string;
 onBack:()=>void;
 onDetails:(product:GeneralProduct)=>void;
 onStore:(product:GeneralProduct)=>void;
 onCart:()=>void;
 cartCount:number;
 onMore?:()=>void;
};

function ShowcaseProduct({product,marketId,width,entryHeight,mediaHeight,detailHeight,onDetails}:{
 product:GeneralProduct;
 marketId:string;
 width:number;
 entryHeight:number;
 mediaHeight:number;
 detailHeight:number;
 onDetails:(product:GeneralProduct)=>void;
}){
 const photos=useProductGallery(marketId,product.id);
 const [page,setPage]=useState(0);
 const available=product.skus.some(option=>option.available);
 const c=showcaseStyles;
 return <View style={{width,height:entryHeight,paddingBottom:8}} testID={'general-showcase-product-'+product.id}>
  <View style={{flex:1,borderRadius:8,overflow:'hidden',backgroundColor:'#fff'}}>
   <View style={{width,height:mediaHeight,backgroundColor:'#F4F0EC'}}>
    {photos?.length?<ScrollView horizontal pagingEnabled directionalLockEnabled nestedScrollEnabled
     showsHorizontalScrollIndicator={false} onMomentumScrollEnd={event=>setPage(Math.round(event.nativeEvent.contentOffset.x/width))}>
     {photos.map((photo,index)=><Pressable key={photo.id} accessibilityRole="button"
      accessibilityLabel={product.title+', photo '+(index+1)+'. View details.'} onPress={()=>onDetails(product)}>
      <Image source={{uri:photo.url??undefined}} style={{width,height:mediaHeight}} resizeMode="cover"/>
     </Pressable>)}
    </ScrollView>:<View style={{flex:1,justifyContent:'center',alignItems:'center'}}>
     {photos?<Text>Photos unavailable</Text>:<ActivityIndicator color="#BF008E"/>}
    </View>}
    {photos&&photos.length>1?<View pointerEvents="none" style={c.panoramaProgress}>
     {photos.map((photo,index)=><View key={photo.id} style={[c.panoramaProgressSegment,index===page&&c.panoramaProgressSelected]}/>)}
    </View>:null}
   </View>
   <View style={[c.panoramaInfo,{height:detailHeight}]}>
    <View style={c.panoramaSummary}>
     {photos?.[0]?.url?<Image source={{uri:photos[0].url}} style={c.panoramaThumb}/>:null}
     <View style={c.panoramaIdentity}>
      <View style={c.panoramaPriceRow}>
       <Text style={c.panoramaPrice}>{generalMoney(product.price_minor,product.currency)}</Text>
       {product.compare_at_minor!=null&&product.compare_at_minor>product.price_minor?
        <Text style={c.panoramaOldPrice}>{generalMoney(product.compare_at_minor,product.currency)}</Text>:null}
      </View>
      <Text numberOfLines={1} style={c.panoramaTitle}>{product.title}</Text>
     </View>
     <Pressable accessibilityRole="button" onPress={()=>onDetails(product)} style={c.panoramaDetails}>
      <Text style={c.panoramaDetailsText}>Details</Text>
      <Ionicons name="chevron-forward" color="#BF008E" size={15}/>
     </Pressable>
    </View>
    <View style={c.panoramaActions}>
     <Pressable accessibilityRole="button" accessibilityLabel="Message shop, unavailable" accessibilityState={{disabled:true}} disabled style={c.panoramaActionIcon}>
      <ThinMenuIcon name="message-circle" color="#4A324B"/><Text style={c.panoramaActionLabel}>Message</Text>
     </Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel="Save product, unavailable" accessibilityState={{disabled:true}} disabled style={c.panoramaActionIcon}>
      <PreviewBookmarkIcon saved={false} color="#4A324B"/><Text style={c.panoramaActionLabel}>Save</Text>
     </Pressable>
     <Pressable accessibilityRole="button" disabled={!available} accessibilityState={{disabled:!available}}
      onPress={()=>onDetails(product)} style={c.panoramaAdd}>
      <Text style={c.panoramaButtonText}>Add to cart</Text>
     </Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel="Buy now, checkout unavailable"
      disabled accessibilityState={{disabled:true}} style={c.panoramaBuy}>
      <Text style={c.panoramaButtonText}>Buy now</Text>
     </Pressable>
    </View>
   </View>
  </View>
 </View>;
}

export function GeneralShowcase({products,initialProduct,marketId,onBack,onDetails,onStore,onCart,onMore,cartCount}:ShowcaseProps){
 const [menu,setMenu]=useState(false);
 const {width}=useWindowDimensions();
 const [viewport,setViewport]=useState(0);
 const insets=useSafeAreaInsets();
 const entries=products.some(product=>product.id===initialProduct.id)?products:[initialProduct,...products];
 const initialIndex=entries.findIndex(product=>product.id===initialProduct.id);
 const [index,setIndex]=useState(initialIndex);
 const active=entries[index]??initialProduct;
 const panorama=getPreviewPanoramaLayout(viewport);
 return <View testID="general-product-showcase" style={{flex:1,backgroundColor:'#181818'}}
  onLayout={event=>setViewport(Math.round(event.nativeEvent.layout.height))}>
  {viewport>0?<FlatList data={entries} keyExtractor={product=>product.id} initialScrollIndex={initialIndex}
   getItemLayout={(_,itemIndex)=>({length:panorama.entryHeight,offset:panorama.entryHeight*itemIndex,index:itemIndex})}
   snapToInterval={panorama.entryHeight} snapToAlignment="start" decelerationRate="fast" nestedScrollEnabled directionalLockEnabled
   initialNumToRender={2} windowSize={5} showsVerticalScrollIndicator={false} scrollEventThrottle={64}
   onEndReached={onMore} onEndReachedThreshold={0.5}
   onScroll={event=>setIndex(Math.max(0,Math.min(entries.length-1,Math.round(event.nativeEvent.contentOffset.y/panorama.entryHeight))))}
   renderItem={({item})=><ShowcaseProduct product={item} marketId={marketId} width={width}
    entryHeight={panorama.entryHeight} mediaHeight={panorama.mediaHeight} detailHeight={panorama.detailHeight}
    onDetails={onDetails}/>}/>:null}
  <PreviewMerchantHeader product={{sellerName:active.merchant_name}} context="Showcase" following={false} cartCount={cartCount}
   onBack={onBack} onShop={()=>onStore(active)} onCart={onCart}/>
  {menu?<ShoppingActionMenu onClose={()=>setMenu(false)} actions={[
   {label:'Shop',icon:'storefront-outline',onPress:()=>onStore(active)},{label:'Cart',icon:'cart-outline',onPress:onCart},
   {label:'Share',icon:'share-variant-outline',onPress:()=>{void Share.share({message:active.title+' · '+generalMoney(active.price_minor,active.currency)}).catch(()=>{});}},
  ]}/>:<FloatingQuickMenuButton top={insets.top+6} right={9} background="rgba(255,255,255,0.96)" color="#BF008E"
   onPress={()=>setMenu(true)}/>}
 </View>;
}
