import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Image,Pressable,ScrollView,Share,Text,View,useWindowDimensions} from 'react-native';
import {Ionicons} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {generalMoney,getPublishedGeneralImages,type GeneralProduct} from '../../../lib/generalCommerce';
import {ProductChromeIcon,SmallAction,useProductPresentation} from './discovery/PreviewProductScreen';

type Props={
 product:GeneralProduct;
 marketId:string;
 showcase:boolean;
 sku:string;
 busy:boolean;
 onSku:(sku:string)=>void;
 onBack:()=>void;
 onDetails:()=>void;
 onStore:()=>void;
 onCart:()=>void;
 onAdd:()=>void;
 onNext?:()=>void;
};

export function GeneralProductPresentation({product,marketId,showcase,sku,busy,onSku,onBack,onDetails,onStore,onCart,onAdd,onNext}:Props){
 const {styles,colors}=useProductPresentation();
 const insets=useSafeAreaInsets();
 const {width,height}=useWindowDimensions();
 const gallery=useRef<ScrollView>(null);
 const [photos,setPhotos]=useState<Awaited<ReturnType<typeof getPublishedGeneralImages>>>();
 const [index,setIndex]=useState(0);
 const [fullscreen,setFullscreen]=useState(false);
 useEffect(()=>{
  let active=true;
  getPublishedGeneralImages(marketId,product.id).then(assets=>{
   if(active)setPhotos(assets.filter(asset=>asset.url));
  }).catch(()=>{if(active)setPhotos([]);});
  return()=>{active=false;};
 },[marketId,product.id]);
 const heroHeight=fullscreen?height:showcase?Math.max(340,height*0.72):Math.max(330,Math.min(height*0.65,width*1.18));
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
  {!showcase&&!fullscreen&&photos&&photos.length>1?<View style={[styles.verticalVariantRail,{top:insets.top+66}]}>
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
 return <View style={styles.page} testID={showcase?'general-product-showcase':'general-product-detail'}>
  <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{paddingBottom:fullscreen?0:90}}>
   {galleryContent}
   {fullscreen?null:<>
    <View style={[styles.productIntro,showcase&&{flexDirection:'row',alignItems:'center',gap:10}]}>
     {showcase&&photos?.[0]?.url?<Image source={{uri:photos[0].url}} style={{width:48,height:48,borderRadius:6}}/>:null}
     <View style={styles.flex}>
      <View style={styles.priceRow}>
      <View style={styles.priceGroup}><Text style={styles.price}>{price}</Text>
       {product.compare_at_minor!=null&&product.compare_at_minor>(activeSku?.price_minor??product.price_minor)?
        <Text style={styles.referencePrice}>{generalMoney(product.compare_at_minor,product.currency)}</Text>:null}
      </View>
      </View>
      <Text accessibilityRole="header" style={[styles.copy,styles.productTitle]}>{product.title}</Text>
      {!showcase&&!product.skus.some(option=>option.available)?<Text style={styles.rowDetail}>Unavailable</Text>:null}
     </View>
     {showcase?<Pressable accessibilityRole="button" onPress={onDetails} style={styles.smallAction}>
      <Text style={styles.addText}>Details ›</Text>
     </Pressable>:null}
    </View>
    {!showcase?<><View style={styles.fineDivider}/>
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
    </>:onNext?<Pressable accessibilityRole="button" onPress={onNext} style={styles.deliveryRow}>
     <Text style={[styles.copy,styles.accent]}>Next product</Text>
    </Pressable>:null}
   </>}
  </ScrollView>
  <View pointerEvents="box-none" style={[styles.heroHeader,{paddingTop:insets.top}]}>
   <View pointerEvents="box-none" style={styles.heroHeaderRow}>
    {headerButton('back','Go back',fullscreen?()=>setFullscreen(false):onBack)}
    {showcase?<Pressable accessibilityRole="button" onPress={onStore} style={[styles.galleryCounter,{maxWidth:'62%'}]}>
     <Text numberOfLines={1} style={styles.galleryCounterText}>{product.merchant_name}</Text>
    </Pressable>:null}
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
