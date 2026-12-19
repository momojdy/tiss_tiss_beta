import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React,{useState} from 'react';
import {Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions,type NativeScrollEvent,type NativeSyntheticEvent} from 'react-native';
import Svg,{Circle,Path} from 'react-native-svg';
import {colors,PreviewImage} from './PreviewPrimitives';
import {formatPreviewPrice,formatShoppingPrice,getPreviewHomeOffer,type PreviewProduct} from './previewTypes';
import {followingProducts,type FollowingPost} from './previewFollowingModel';
import {F_INTER} from '../homeConstants';

export type FollowingGlyph='eye'|'heart'|'comment'|'close'|'down'|'shop'|'gift'|'star'|'unfollow'|'feedback'|'chevron'|'play'|'up';
const paths:Record<FollowingGlyph,string>={
 eye:'M2 12s3.7-7 10-7 10 7 10 7-3.7 7-10 7S2 12 2 12z',
 heart:'M20.8 4.7a5.5 5.5 0 0 0-7.8 0L12 5.8l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.5a5.5 5.5 0 0 0 0-7.8z',
 comment:'M20.5 11a8.5 8.5 0 0 1-8.5 8.5 9 9 0 0 1-3.6-.8L4 20l1.1-4A8.5 8.5 0 1 1 20.5 11z',
 close:'m6 6 12 12M18 6 6 18',down:'m6 9 6 6 6-6',up:'m6 10 6-6 6 6M12 4v16',
 shop:'M3 9l2-5h14l2 5v3a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0V9zm0 0h18M5 15v6h14v-6M10 21v-5h4v5',
 gift:'M3 8h18v4H3zM5 12v9h14v-9M12 8v13M12 8S4 8 6 4c2-3 6 4 6 4s4-7 6-4c2 4-6 4-6 4z',
 star:'m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-3-5.6 3 1.1-6.2L3 9.6l6.2-.9L12 3z',
 unfollow:'M11 20 3.7 12a5 5 0 0 1 7-7l1.3 1.5L13.3 5a5 5 0 0 1 7.7 5.8M14 17h8',
 feedback:'M12 21 3.7 12a5 5 0 0 1 7-7L12 6.5 13.3 5a5 5 0 0 1 7 7L12 21zm0-12v4m0 3h.01',
 chevron:'m9 5 7 7-7 7',play:'m9 5 12 7-12 7z',
};
export function FollowingIcon({name,size=19,color,filled=false}:{name:FollowingGlyph;size?:number;color?:string;filled?:boolean}){
 const {colors}=useTheme();color=color??colors.muted;
 return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={1.25} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Path d={paths[name]} fill={filled?color:'none'}/>{name==='eye'?<Circle cx={12} cy={12} r={2.8}/>:null}</Svg>;
}
export function FollowingDots(){return <View style={{flexDirection:'row',alignItems:'center',gap:3}}>{[5,7,10].map(size=><View key={size} style={{width:size,height:size,borderRadius:size/2,backgroundColor:'#A99BA5'}}/>)}</View>;}
export function FollowingAvatar({product,creator=false,size=42,identity}:{product?:PreviewProduct;creator?:boolean;size?:number;identity?:{name:string;uri?:string|null}}){
 const {styles:s,colors}=useTheme();
 return <View style={{width:size,height:size,borderRadius:size/2,overflow:'hidden',backgroundColor:creator?colors.blush:product?.color??colors.soft,alignItems:'center',justifyContent:'center',borderWidth:.5,borderColor:colors.line}}>
  {identity?.uri?<PreviewImage source={{uri:identity.uri}} style={{width:size,height:size}}/>:identity?<Text style={[s.copy,{fontSize:size*.27,color:colors.accent}]}>{identity.name.split(/\s+/).slice(0,2).map(t=>t[0]).join('')}</Text>:product&&creator?<PreviewImage source={product.images[0]} style={{width:size,height:size}}/>:<Text style={[s.copy,{fontSize:size*.27,color:colors.accent}]}>{product?.sellerName.split(/\s+/).slice(0,2).map(t=>t[0]).join('')??'W'}</Text>}
 </View>;
}
export type LiveFollowingPresentation={products:readonly PreviewProduct[];avatar?:string|null;likes:number;offerLabel?:string;own?:boolean;commentAuthor?:string};
type Props={post:FollowingPost;liveData?:LiveFollowingPresentation;following:boolean;special:boolean;liked:boolean;commentCount:number;lastComment?:string;showLive?:boolean;onFollow:()=>void;onMore:()=>void;onLike:()=>void;onComments:()=>void;onShop:()=>void;onOffer?:()=>void;onProduct:(id:string)=>void;onLive?:(id:string)=>void};
// Live grids never cycle a cover photo to fill an empty cell. Show a real cover
// for every product first, then use distinct real gallery angles when available.
function realImageTiles(items:readonly PreviewProduct[],layout:FollowingPost['layout'],count:number){
 const products=items.filter(p=>p.images.length),tiles=products.slice(0,count).map(p=>({p,mediaIndex:0}));
 if(layout==='prices')return tiles;
 for(const p of products){
  for(let mediaIndex=1;mediaIndex<p.images.length&&tiles.length<count;mediaIndex++){
   const source=p.images[mediaIndex];
   const key=typeof source==='object'&&source&&'uri' in source?source.uri:source;
   if(p.images.slice(0,mediaIndex).some(previous=>(typeof previous==='object'&&previous&&'uri' in previous?previous.uri:previous)===key))continue;
   tiles.push({p,mediaIndex});
  }
 }
 return tiles;
}
export function PreviewFollowingPost({post,following,special,liked,commentCount,lastComment,showLive=false,liveData,onFollow,onMore,onLike,onComments,onShop,onOffer,onProduct,onLive}:Props){
 const {styles:s,colors}=useTheme();
 const {width}=useWindowDimensions();
 const items=liveData?liveData.products:followingProducts(post),first=items[0],liveProduct=items.find(item=>!!item.live);
 const price=(item:PreviewProduct)=>liveData?formatShoppingPrice(item):formatPreviewPrice(item.price);
 const offerLabel=liveData?liveData.offerLabel:post.offer&&first?getPreviewHomeOffer(first).label:undefined;
 const bodyWidth=Math.max(160,width-77),portraitWidth=Math.min(bodyWidth,Math.round(bodyWidth*.75)),portraitHeight=Math.round(portraitWidth*4/3);
 const [page,setPage]=useState(0),[expanded,setExpanded]=useState(false),[captionOverflow,setCaptionOverflow]=useState(false);
 const captionMeasurements=React.useRef({full:0,collapsed:0});
 const measureCaption=(key:'full'|'collapsed',height:number)=>{captionMeasurements.current[key]=height;const {full,collapsed}=captionMeasurements.current;if(full>0&&collapsed>0)setCaptionOverflow(full>collapsed+1);};
 const media=first?.images.slice(0,2)??[];
 const merchant=post.kind==='merchant';
 const title=<><Text numberOfLines={1} style={[s.authorName,liveData&&s.liveAuthorName]}>{post.authorName}</Text>{merchant?<View style={s.shopMark}><Text style={s.shopMarkText}>Shop</Text></View>:null}</>;
 const mini=(item:PreviewProduct)=><Pressable key={item.id} testID={'following-product-'+post.id+'-'+item.id} accessibilityRole="button" accessibilityLabel={'Open '+item.title+', '+price(item)} onPress={()=>onProduct(item.id)} style={s.mini}>
  <PreviewImage source={item.images[0]} style={s.miniImage}/><View style={{flex:1,minWidth:0,paddingHorizontal:4,paddingVertical:3}}><Text numberOfLines={1} style={[s.miniTitle,liveData&&s.liveMiniTitle]}>{item.title}</Text><Text numberOfLines={1} style={s.meta}><Text style={[s.price,liveData&&s.livePrice]}>{price(item)}</Text>{item.soldLabel?' · '+item.soldLabel:liveData?null:' · '}</Text></View>
 </Pressable>;
 const grid=post.layout==='mosaic2'?2:3;
 const count=post.layout==='mosaic2'?4:post.layout==='prices'?6:9;
 const tileWidth=Math.floor((bodyWidth-(grid-1)*3)/grid);
 const imageTiles=liveData?realImageTiles(items,post.layout,count):Array.from({length:Math.min(count,items.length*(post.layout==='mosaic3'?2:1))},(_,i)=>({p:items[i%items.length],mediaIndex:Math.floor(i/items.length)}));
 if(!first)return null;
 return <View testID={'following-post-'+post.id} style={s.post}>
  <View style={s.header}>
   {merchant?<Pressable accessibilityRole="button" accessibilityLabel={'Open '+post.authorName+' products'} onPress={onShop} testID={'following-shop-'+post.id}><FollowingAvatar product={first} identity={liveData?{name:post.authorName,uri:liveData.avatar}:undefined}/></Pressable>:<FollowingAvatar product={first} creator identity={liveData?{name:post.authorName,uri:liveData.avatar}:undefined}/>}
   <View style={{flex:1,minWidth:0,gap:3}}>
    {merchant?<Pressable onPress={onShop} accessibilityRole="button" accessibilityLabel={post.authorName+' catalogue'} style={s.authorTitle}>{title}</Pressable>:<View style={s.authorTitle}>{title}</View>}
    <Text numberOfLines={1} style={s.meta}>{post.age} · {special?'Special follow · ':''}{post.tag}</Text>
   </View>
   {!following&&!liveData?.own?<Pressable testID={'following-follow-'+post.id} accessibilityRole="button" accessibilityLabel={'Follow '+post.authorName} onPress={onFollow} style={s.follow}><Text style={[s.followText,liveData&&s.liveFollowText]}>+ Follow</Text></Pressable>:null}
   <Pressable testID={'following-more-'+post.id} accessibilityRole="button" accessibilityLabel={'More actions for '+post.authorName} onPress={onMore} style={s.more}><FollowingDots/></Pressable>
  </View>
  <View style={s.body}>
   <View>
    <Text style={s.caption} numberOfLines={expanded&&captionOverflow?undefined:2}>{post.caption}</Text>
    <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={s.captionMeasure}>
     <Text accessible={false} style={s.caption} onLayout={event=>measureCaption('full',event.nativeEvent.layout.height)}>{post.caption}</Text>
     <Text accessible={false} style={s.caption} numberOfLines={2} onLayout={event=>measureCaption('collapsed',event.nativeEvent.layout.height)}>{post.caption}</Text>
    </View>
   </View>
   {captionOverflow?<Pressable testID={'following-expand-'+post.id} accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>setExpanded(v=>!v)} style={{alignSelf:'flex-start',paddingVertical:2}}><Text style={[s.meta,{color:colors.accent}]}>{expanded?'Show less':'Read more'}</Text></Pressable>:null}
   {post.layout==='portrait'?<View style={{width:portraitWidth,height:portraitHeight,borderRadius:6,overflow:'hidden'}}>
    <ScrollView style={{width:portraitWidth,height:portraitHeight,flexGrow:0}} horizontal pagingEnabled directionalLockEnabled nestedScrollEnabled showsHorizontalScrollIndicator={false} testID={'following-media-'+post.id} onMomentumScrollEnd={(e:NativeSyntheticEvent<NativeScrollEvent>)=>setPage(Math.max(0,Math.min(media.length-1,Math.round(e.nativeEvent.contentOffset.x/portraitWidth))))}>
     {media.map((source,index)=><Pressable key={index} accessibilityRole="button" accessibilityLabel={'Open '+first.title+', image '+(index+1)} onPress={()=>onProduct(first.id)} style={{width:portraitWidth,height:portraitHeight}}><PreviewImage source={source} style={{width:portraitWidth,height:portraitHeight}} showSkeleton/></Pressable>)}
    </ScrollView>
    {media.length>1?<View pointerEvents="box-none" style={s.dots}>{media.map((_,index)=><View key={index} style={[s.dot,index===page&&s.activeDot]}/>)}</View>:null}
   </View>:<View style={[s.grid,{width:bodyWidth}]}>
    {imageTiles.map(({p,mediaIndex},i)=><Pressable key={p.id+'-'+i} accessibilityRole="button" accessibilityLabel={'Open '+p.title} onPress={()=>onProduct(p.id)} style={{width:tileWidth,borderRadius:5,overflow:'hidden'}}>
     <PreviewImage source={p.images[mediaIndex%p.images.length]} style={{width:tileWidth,height:tileWidth}} showSkeleton/>
     {post.layout==='prices'?<><Text numberOfLines={1} style={[s.gridPrice,liveData&&s.livePrice]}>{price(p)}</Text>{liveData&&p.originalPrice!=null&&p.originalPrice>p.price?<Text numberOfLines={1} style={s.meta}>Save {formatShoppingPrice(p,p.originalPrice-p.price)}</Text>:null}{liveData&&p.soldLabel?<Text numberOfLines={1} style={s.meta}>{p.soldLabel}</Text>:null}</>:null}
    </Pressable>)}
   </View>}
   {post.layout==='portrait'?<View style={s.miniRow}>{items.slice(0,2).map(mini)}</View>:null}
   {offerLabel?<Pressable testID={'following-offer-'+post.id} accessibilityRole="button" accessibilityLabel={'View offers from '+post.authorName} onPress={onOffer??onShop} style={s.offer}>
    <View style={s.offerIcon}><FollowingIcon name="gift" size={17} color={colors.accent}/></View><View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={[s.offerTitle,liveData&&s.liveOffer]}>{offerLabel}</Text><Text style={s.meta}>Shop promotion</Text></View><Text style={[s.offerLink,liveData&&s.liveFollowText,{color:colors.accent}]}>View offers</Text>
   </Pressable>:null}
   {liveProduct&&onLive&&(post.activity||showLive)?<Pressable accessibilityRole="button" accessibilityLabel={'Open live room for '+liveProduct.sellerName} onPress={()=>onLive(liveProduct.id)} style={s.live}><FollowingIcon name="play" size={13} color={colors.accent}/><Text style={s.meta}>{liveData?'Live':'Live preview'}</Text></Pressable>:null}
   <View style={s.engagement}>
    <View accessible accessibilityLabel={'Views '+post.views} style={s.metric}><FollowingIcon name="eye" size={18}/><Text style={s.meta}>{post.views}</Text></View><View style={{flex:1}}/>
    <Pressable testID={'following-like-'+post.id} accessibilityRole="button" accessibilityLabel={liked?'Unlike publication':'Like publication'} accessibilityState={{selected:liked}} onPress={onLike} style={s.metricButton}><FollowingIcon name="heart" size={20} color={liked?colors.accent:colors.muted} filled={liked}/>{liveData?(liveData.likes>0?<Text style={s.meta}>{liveData.likes}</Text>:null):liked?<Text style={s.meta}>1</Text>:null}</Pressable>
    <Pressable testID={'following-comments-'+post.id} accessibilityRole="button" accessibilityLabel={'View '+commentCount+' comments'} onPress={onComments} style={s.metricButton}><FollowingIcon name="comment" size={20}/>{commentCount>0?<Text style={s.meta}>{commentCount}</Text>:null}</Pressable>
   </View>
   {post.comment||lastComment?<Pressable testID={'following-all-comments-'+post.id} accessibilityRole="button" onPress={onComments} style={s.commentPreview}><Text numberOfLines={2} style={s.commentText}><Text style={s.meta}>{liveData?liveData.commentAuthor??'':lastComment?'You':'Buyer · Purchased'} · </Text>{lastComment??post.comment}</Text><Text style={s.commentLink}>View all {commentCount} comments</Text></Pressable>:null}
  </View>
 </View>;
}

const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({
 copy:{fontFamily:F_INTER,fontWeight:'400',color:colors.ink},
 post:{paddingHorizontal:13,paddingTop:14,paddingBottom:17,backgroundColor:colors.bg},
 header:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44},
 authorTitle:{flexDirection:'row',alignItems:'center',gap:4,minWidth:0},
 liveAuthorName:{fontFamily:F_INTER,fontSize:15,fontWeight:'900'},liveFollowText:{fontFamily:F_INTER,fontSize:11,fontWeight:'800'},livePrice:{fontFamily:F_INTER,fontWeight:'900'},liveMiniTitle:{fontFamily:F_INTER,fontWeight:'700'},liveOffer:{fontFamily:F_INTER,fontWeight:'800'},
 authorName:{fontFamily:F_INTER,fontSize:15,fontWeight:'500',color:colors.ink,flexShrink:1},
 shopMark:{backgroundColor:colors.blush,borderRadius:4,paddingHorizontal:4,paddingVertical:1},
 shopMarkText:{fontFamily:F_INTER,fontSize:9,color:colors.accent,fontWeight:'400'},
 meta:{fontFamily:F_INTER,fontSize:10.5,lineHeight:15,fontWeight:'400',color:colors.muted},
 follow:{backgroundColor:colors.accent,borderRadius:5,minHeight:29,paddingHorizontal:9,justifyContent:'center'},
 followText:{fontFamily:F_INTER,fontSize:11,color:'#fff',fontWeight:'400'},
 more:{minWidth:32,minHeight:44,alignItems:'center',justifyContent:'center'},
 body:{marginLeft:49,gap:7},
 caption:{fontFamily:F_INTER,fontSize:13,lineHeight:20,fontWeight:'400',color:colors.ink},
 captionMeasure:{position:'absolute',left:0,right:0,top:0,opacity:0},
 grid:{flexDirection:'row',flexWrap:'wrap',gap:3},
 gridPrice:{fontFamily:F_INTER,fontSize:12,color:colors.accent,padding:4},
 dots:{position:'absolute',bottom:7,left:0,right:0,flexDirection:'row',justifyContent:'center',gap:4},
 dot:{width:5,height:5,borderRadius:3,backgroundColor:'rgba(255,255,255,.88)'},
 activeDot:{backgroundColor:colors.accent},
 miniRow:{flexDirection:'row',gap:4},
 mini:{flex:1,minWidth:0,borderRadius:5,backgroundColor:colors.soft,flexDirection:'row',alignItems:'center',overflow:'hidden',minHeight:46},
 miniImage:{width:45,height:45},
 miniTitle:{fontFamily:F_INTER,fontSize:11,fontWeight:'400',color:colors.ink},
 price:{fontFamily:F_INTER,color:colors.accent,fontSize:11},
 offer:{minHeight:45,flexDirection:'row',gap:7,alignItems:'center',padding:7,borderRadius:5,backgroundColor:colors.blush},
 offerIcon:{width:28,height:28,borderRadius:14,backgroundColor:'#fff',alignItems:'center',justifyContent:'center'},
 offerTitle:{fontFamily:F_INTER,fontWeight:'500',fontSize:11,color:colors.accent},
 offerLink:{fontFamily:F_INTER,fontSize:10,color:colors.accent},
 live:{flexDirection:'row',alignItems:'center',gap:5,alignSelf:'flex-start',paddingVertical:4},
 engagement:{flexDirection:'row',alignItems:'center',gap:12},
 metric:{flexDirection:'row',alignItems:'center',gap:5},
 metricButton:{minHeight:40,minWidth:34,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4},
 commentPreview:{borderRadius:5,padding:8,backgroundColor:'#F7F4F6',gap:4},
 commentText:{fontFamily:F_INTER,fontSize:12,lineHeight:18,color:colors.ink},
 commentLink:{fontFamily:F_INTER,fontSize:11,color:colors.muted},
});