import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,FlatList,Image,Pressable,ScrollView,Share,Text,View,useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {generalMoney,getPublishedGeneralImages,type GeneralProduct} from '../../../lib/generalCommerce';
import {ProductChromeIcon,SmallAction,useProductPresentation} from './discovery/PreviewProductScreen';
import {shoppingShowcaseStyles as showcaseStyles} from './discovery/PreviewMediaScreens';
import {getPreviewPanoramaLayout} from './discovery/previewImmersiveFeed';

function useProductGallery(marketId:string,productId:string){
 const [photos,setPhotos]=useState<Awaited<ReturnType<typeof getPublishedGeneralImages>>>();
 useEffect(()=>{
  let active=true;
  getPublishedGeneralImages(marketId,productId).then(assets=>{
   if(active)setPhotos(assets.filter(asset=>asset.url));
  }).catch(()=>{if(active)setPhotos([]);});
  return()=>{active=false;};
 },[marketId,productId]);
 return photos;
}

type Props={
 product:GeneralProduct;
 marketId:string;
 sku:string;
 busy:boolean;
 onSku:(sku:string)=>void;
 onBack:()=>void;
 onStore:()=>void;
 onCart:()=>void;
 onAdd:()=>void;
};

export function GeneralProductPresentation({product,marketId,sku,busy,onSku,onBack,onStore,onCart,onAdd}:Props){
 const {styles,colors}=useProductPresentation();
 const insets=useSafeAreaInsets();
 const {width,height}=useWindowDimensions();
 const gallery=useRef<ScrollView>(null);
 const photos=useProductGallery(marketId,product.id);
 const [index,setIndex]=useState(0);
 const [fullscreen,setFullscreen]=useState(false);
 const heroHeight=fullscreen?height:Math.max(330,Math.min(height*0.65,width*1.18));
 const activeSku=product.skus.find(item=>item.id===sku);
 const allowed=!!activeSku?.available&&!busy;
 const price=generalMoney(activeSku?.price_minor??product.price_minor,product.currency);
 const move=(position:number)=>{
  setIndex(position);
  gallery.current?.scrollTo({x:position*width,animated:true});
 };
 const headerButton=(name:'back'|'share'|'cart',label:string,onPress:()=>void)=>
  <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.heroHeaderButton}>
   <ProductChromeIcon name={name} color="#fff"/>
  </Pressable>;
 const galleryContent=<View style={[styles.gallery,{height:heroHeight,backgroundColor:colors.soft}]}>
  {photos?.length?<ScrollView ref={gallery} horizontal pagingEnabled directionalLockEnabled
   showsHorizontalScrollIndicator={false} onMomentumScrollEnd={e=>setIndex(Math.round(e.nativeEvent.contentOffset.x/width))}>
   {photos.map((photo,i)=><Image key={photo.id} source={{uri:photo.url??undefined}}
    accessibilityLabel={product.title+', photo '+(i+1)} style={{width,height:heroHeight}}
    resizeMode={fullscreen?'contain':'cover'}/>)}
  </ScrollView>:<View style={{flex:1,alignItems:'center',justifyContent:'center'}}>
   {photos?<Text style={styles.copy}>Photos unavailable</Text>:<ActivityIndicator color={colors.accent}/>}
  </View>}
  {!fullscreen&&photos&&photos.length>1?<View style={[styles.verticalVariantRail,{top:insets.top+66}]}>
   <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.variantRailContent}>
    {photos.map((photo,i)=><Pressable key={photo.id} style={styles.variantRailItem} accessibilityRole="button"
     accessibilityLabel={'Show photo '+(i+1)} accessibilityState={{selected:i===index}} onPress={()=>move(i)}>
     <View style={[styles.variantImageFrame,i===index&&styles.variantImageSelected]}>
      <Image source={{uri:photo.url??undefined}} style={styles.variantThumb}/>
     </View>
     <Text style={styles.variantRailLabel}>{i===0?'Photos':i+1}</Text>
    </Pressable>)}
   </ScrollView>
  </View>:null}
  {photos?.length?<View style={styles.galleryTools}>
   <Pressable accessibilityRole="button" accessibilityLabel={fullscreen?'Close full gallery':'Open full gallery'}
    onPress={()=>setFullscreen(value=>!value)} style={styles.galleryCounter}>
    <Ionicons name={fullscreen?'contract-outline':'expand-outline'} size={14} color="#fff"/>
    <Text style={styles.galleryCounterText}>{index+1} / {photos.length}</Text>
   </Pressable>
  </View>:null}
 </View>;
 return <View style={styles.page} testID="general-product-detail">
  <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:fullscreen?0:90}}>
   {galleryContent}
   {fullscreen?null:<>
    <View style={styles.productIntro}>
     <View style={styles.priceGroup}><Text style={styles.price}>{price}</Text>
      {product.compare_at_minor!=null&&product.compare_at_minor>(activeSku?.price_minor??product.price_minor)?
       <Text style={styles.referencePrice}>{generalMoney(product.compare_at_minor,product.currency)}</Text>:null}
     </View>
     <Text accessibilityRole="header" style={[styles.copy,styles.productTitle]}>{product.title}</Text>
     {!product.skus.some(option=>option.available)?<Text style={styles.rowDetail}>Unavailable</Text>:null}
    </View>
    <View style={styles.fineDivider}/>
    <Pressable accessibilityRole="button" onPress={onStore} style={styles.deliveryRow}>
     <Ionicons name="storefront-outline" size={19} color={colors.ink}/>
     <Text style={[styles.copy,styles.rowTitle,{flex:1}]}>{product.merchant_name}</Text>
     <Ionicons name="chevron-forward" size={16} color={colors.muted}/>
    </Pressable>
    {product.skus.length>1?<View style={styles.section}>
     <Text style={[styles.copy,styles.rowTitle]}>Options</Text>
     <View style={{flexDirection:'row',flexWrap:'wrap',gap:8,marginTop:8}}>
      {product.skus.map(option=><Pressable key={option.id} accessibilityRole="radio" accessibilityState={{checked:sku===option.id}}
       onPress={()=>onSku(option.id)} style={[styles.galleryCounter,{backgroundColor:sku===option.id?colors.blush:colors.soft}]}>
       <Text style={[styles.copy,sku===option.id&&styles.accent]}>{option.name}</Text>
      </Pressable>)}
     </View>
    </View>:null}
    {!!product.description?<View style={styles.section}>
     <Text accessibilityRole="header" style={[styles.copy,styles.productTitle]}>Product details</Text>
     <Text style={[styles.copy,{marginTop:8}]}>{product.description}</Text>
    </View>:null}
   </>}
  </ScrollView>
  <View pointerEvents="box-none" style={[styles.heroHeader,{paddingTop:insets.top}]}>
   <View pointerEvents="box-none" style={styles.heroHeaderRow}>
    {headerButton('back','Go back',fullscreen?()=>setFullscreen(false):onBack)}
    <View style={styles.heroHeaderSpacer}/>
    {!fullscreen?<>
     {headerButton('share','Share product',()=>{void Share.share({message:product.title+' · '+price}).catch(()=>{});})}
     {headerButton('cart','Open cart',onCart)}
    </>:null}
   </View>
  </View>
  {!fullscreen?<View style={[styles.floatingDock,styles.dock,{paddingBottom:Math.max(8,insets.bottom)}]}>
   <View style={styles.dockPill}>
    <SmallAction icon="shop" label="Shop" onPress={onStore}/>
    <View style={styles.dockButtons}>
     <Pressable accessibilityRole="button" accessibilityState={{disabled:!allowed}} disabled={!allowed} onPress={onAdd}
      style={[styles.addButton,!allowed&&{opacity:0.65}]}>
      <Text style={styles.addText}>Add to cart</Text>
     </Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel="Buy now, checkout unavailable" accessibilityState={{disabled:true}} disabled
      style={[styles.buyButton,{opacity:0.52}]}>
      <Text style={styles.buyText}>Buy now</Text>
     </Pressable>
    </View>
   </View>
  </View>:null}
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
     <Pressable accessibilityRole="button" disabled={!available} accessibilityState={{disabled:!available}}
      onPress={()=>onDetails(product)} style={[c.panoramaAdd,!available&&{opacity:0.55}]}>
      <Text style={c.panoramaButtonText}>Add to cart</Text>
     </Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel="Buy now, checkout unavailable"
      disabled accessibilityState={{disabled:true}} style={[c.panoramaBuy,{opacity:0.55}]}>
      <Text style={c.panoramaButtonText}>Buy now</Text>
     </Pressable>
    </View>
   </View>
  </View>
 </View>;
}

export function GeneralShowcase({products,initialProduct,marketId,onBack,onDetails,onStore,onCart,onMore}:ShowcaseProps){
 const {styles}=useProductPresentation();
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
  <View pointerEvents="box-none" style={[styles.heroHeader,{paddingTop:insets.top}]}>
   <View pointerEvents="box-none" style={styles.heroHeaderRow}>
    <Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={onBack} style={styles.heroHeaderButton}>
     <ProductChromeIcon name="back" color="#fff"/>
    </Pressable>
    <Pressable accessibilityRole="button" onPress={()=>onStore(active)} style={[styles.galleryCounter,{maxWidth:'60%'}]}>
     <Text numberOfLines={1} style={styles.galleryCounterText}>{active.merchant_name}</Text>
    </Pressable>
    <View style={styles.heroHeaderSpacer}/>
    <Pressable accessibilityRole="button" accessibilityLabel="Open cart" onPress={onCart} style={styles.heroHeaderButton}>
     <ProductChromeIcon name="cart" color="#fff"/>
    </Pressable>
   </View>
  </View>
 </View>;
}
