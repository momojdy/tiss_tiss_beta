import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React, {useState} from 'react';
import {AssetRegistry, Pressable, ScrollView, StyleSheet, Text, View} from 'react-native';
import Svg, {Path} from 'react-native-svg';
import {colors, PreviewImage} from './PreviewPrimitives';
import {formatPreviewPrice, type PreviewProduct} from './previewTypes';
import {compactPreviewAttributes, previewHighlights, type PreviewReview} from './previewProductEnrichment';
import {disclosureQuote, type DemoDiscount} from './previewProductDisclosureModel';

function Arrow({down=false}: {down?:boolean}) {
 const {colors}=useTheme();
  return <Svg width={14} height={14} viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden>
    <Path d={down?'m5 9 7 7 7-7':'m9 5 7 7-7 7'}/>
  </Svg>;
}
export function PreviewProductAttributes({product,onOpen}: {product:PreviewProduct;onOpen:()=>void}) {
 const {styles:s,colors}=useTheme();
  const attributes=compactPreviewAttributes(product);
  if (!attributes.length) return null;
  return <Pressable testID="preview-product-attribute-summary" accessibilityRole="button" accessibilityLabel="View all product attributes" onPress={onOpen} style={s.attributeRow}>
    <Svg width={18} height={18} viewBox="0 0 24 24" fill="none" stroke={colors.ink} strokeWidth={1.4} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden><Path d="M9 5H5v16h14V5h-4M9 3h6v5H9zM8 12h8M8 16h6"/></Svg>
    {attributes.map(spec=><View key={spec.label} style={s.attribute}><Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={s.value}>{spec.value}</Text><Text maxFontSizeMultiplier={1.3} numberOfLines={1} style={s.small}>{spec.label}</Text></View>)}
    <Arrow/>
  </Pressable>;
}
export function PreviewProductHighlights({product,onOpen}: {product:PreviewProduct;onOpen:()=>void}) {
 const {styles:s}=useTheme();
  const body=previewHighlights(product);
  if (!body) return null;
  return <View testID="preview-product-highlights" style={s.highlights}>
    <Text maxFontSizeMultiplier={1.4} numberOfLines={3} style={s.copy}><Text style={s.accent}>Highlights: </Text>{body}</Text>
    <Pressable testID="preview-product-highlights-more" accessibilityRole="button" accessibilityLabel="Learn more about this product" onPress={onOpen} style={s.more}><Text style={s.link}>Learn more</Text><Arrow/></Pressable>
  </View>;
}
export function PreviewReviewPreviews({product,reviews,onPhoto}: {product:PreviewProduct;reviews:readonly PreviewReview[];onPhoto:(reviewId:string,photo:number)=>void}) {
 const {styles:s,colors}=useTheme();
  if (!reviews.length) return <Text style={[s.small,{paddingVertical:8}]}>No customer ratings yet.</Text>;
  return <View testID="preview-product-review-previews">{reviews.slice(0,2).map(row=><View key={row.id} style={s.review}>
    <View style={s.reviewAvatar}><Svg width={17} height={17} viewBox="0 0 24 24" fill="none" stroke={colors.accent} strokeWidth={1.35} strokeLinecap="round"><Path d="M8 8a4 4 0 1 0 8 0 4 4 0 0 0-8 0M4 21v-2a8 8 0 0 1 16 0v2"/></Svg></View>
    <View style={s.grow}><Text style={s.value}>{row.name}</Text><Text numberOfLines={1} style={s.small}>Purchased: {row.purchased}</Text><Text numberOfLines={2} style={s.copy}>{row.body}</Text></View>
    {row.photos.slice(0,1).map(photo=><Pressable key={photo} testID={'preview-review-preview-photo-'+row.id} accessibilityRole="button" accessibilityLabel={'Open review photo from '+row.name} onPress={()=>onPhoto(row.id,photo)}><PreviewImage source={product.images[photo]} style={s.reviewPhoto} showSkeleton/></Pressable>)}
  </View>)}</View>;
}
export function PreviewSuggestedQuestions({questions,onAsk}: {questions:readonly string[];onAsk:(text:string)=>void}) {
 const {styles:s}=useTheme();
  return <ScrollView testID="preview-suggested-questions" horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.questions}>
    {questions.map((question,index)=><Pressable key={question} testID={'preview-suggested-question-'+index} accessibilityRole="button" accessibilityLabel={'Ask: '+question} onPress={()=>onAsk(question)} style={s.question}><Text style={s.small}>{question}</Text><Text style={s.link}>Ask</Text></Pressable>)}
  </ScrollView>;
}
/** Dedicated descriptions win; gallery images are only the offline fallback. Keep original aspect ratios. */
export function PreviewProductDetailImages({product,defer=false}: {product:PreviewProduct;defer?:boolean}) {
 const {styles:s}=useTheme();
  const sources=product.detailImages?.length?product.detailImages:product.images;
  const images=Array.from(new Map(sources.map(source=>[JSON.stringify(source),source])).values());
  return <View testID="preview-product-detail-images" style={s.detailImages}>{images.map((source,index)=>{
    // Read the same Metro dimensions on native and web.
    const asset=typeof source==='number'?AssetRegistry.getAssetByID(source):Array.isArray(source)?source[0]:source;
    const width=asset?.width??0;
    const height=asset?.height??0;
    const ratio=width>0&&height>0?width/height:product.imageRatio>0?product.imageRatio:1;
    if(defer)return <View key={index} style={{width:'100%',aspectRatio:ratio}}/>;
    return <PreviewImage key={index} testID={'preview-product-detail-image-'+index} source={source} contentFit="contain" style={{width:'100%',aspectRatio:ratio}} showSkeleton/>;
  })}</View>;
}
export function PreviewPriceExplanation({product,quantity,discount,onOffers}: {product:PreviewProduct;quantity:number;discount:DemoDiscount;onOffers:()=>void}) {
 const {styles:s}=useTheme();
  const [expanded,setExpanded]=useState(false);
  const quote=disclosureQuote(product.price,product.originalPrice,quantity,discount);
  return <View testID="preview-product-price-explanation" style={s.priceExplanation}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(value=>!value)} style={s.expander}><Text style={s.value}>Price explanation</Text><View style={expanded?s.turn:undefined}><Arrow down/></View></Pressable>
    {expanded?<View style={s.priceBody}>
      <View style={s.priceLine}><Text style={s.small}>Reference total · {quote.count} item(s)</Text><Text style={s.value}>{formatPreviewPrice(quote.before/100)}</Text></View>
      <View style={s.priceLine}><Text style={s.small}>Current item total</Text><Text style={s.value}>{formatPreviewPrice(quote.subtotal/100)}</Text></View>
      <View style={s.priceLine}><Text style={s.small}>Additional offer applied</Text><Text style={s.value}>{formatPreviewPrice(quote.applied/100)}</Text></View>
      <View style={s.priceLine}><Text style={s.value}>Estimated item total</Text><Text style={s.accent}>{formatPreviewPrice(quote.estimate/100)}</Text></View>
      <Text style={s.small}>Reference prices and available offers may differ. Delivery is separate; the offer estimate is not applied at checkout.</Text>
      <Pressable testID="preview-price-explanation-offers" accessibilityRole="button" onPress={onOffers} style={s.more}><Text style={s.link}>View offers</Text><Arrow/></Pressable>
    </View>:null}
  </View>;
}
const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({
  grow:{flex:1,minWidth:0},value:{color:colors.ink,fontSize:12,lineHeight:17,fontWeight:'500'},small:{color:colors.muted,fontSize:11,lineHeight:16},copy:{color:colors.ink,fontSize:12,lineHeight:18},accent:{color:colors.accent,fontSize:12,fontWeight:'500'},link:{color:colors.accent,fontSize:11,lineHeight:17,fontWeight:'500'},
  attributeRow:{flexDirection:'row',alignItems:'center',gap:8,paddingHorizontal:16,paddingVertical:9,borderTopWidth:StyleSheet.hairlineWidth,borderColor:colors.line},
  attribute:{flex:1,minWidth:0,borderRightWidth:StyleSheet.hairlineWidth,borderColor:colors.line,paddingRight:7},
  highlights:{marginHorizontal:16,marginTop:5,marginBottom:10,padding:9,borderRadius:5,backgroundColor:'#FCF2F7'},
  more:{alignSelf:'flex-end',minHeight:28,flexDirection:'row',alignItems:'center',gap:3},
  review:{flexDirection:'row',alignItems:'flex-start',gap:8,paddingVertical:7},reviewAvatar:{width:28,height:28,borderRadius:14,backgroundColor:colors.blush,alignItems:'center',justifyContent:'center'},reviewPhoto:{width:62,height:62,borderRadius:5},
  questions:{gap:5,paddingVertical:6},question:{flexDirection:'row',alignItems:'center',gap:7,backgroundColor:'#F3F5F6',borderRadius:5,paddingHorizontal:8,minHeight:34},
  detailImages:{marginHorizontal:-16,gap:2},priceExplanation:{borderTopWidth:StyleSheet.hairlineWidth,borderColor:colors.line,marginTop:10},
  expander:{minHeight:42,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},turn:{transform:[{rotate:'180deg'}]},priceBody:{gap:6,paddingBottom:6},priceLine:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',gap:5}
});
