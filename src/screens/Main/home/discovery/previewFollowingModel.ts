import {PREVIEW_PRODUCTS, selectPreviewProducts, getPreviewProduct} from './previewCatalog';
import type {PreviewProduct} from './previewTypes';

export type FollowingFilter = 'all'|'new'|'activity'|'preview'|'seasonal'|'category'|'live'|'purchased'|'special'|'frequent'|'offers';
export const FOLLOWING_FILTERS: readonly {id:FollowingFilter;label:string}[] = [
  {id:'all',label:'All'},{id:'new',label:'New'},{id:'activity',label:'Activity'},{id:'preview',label:'Preview'},
  {id:'seasonal',label:'Seasonal'},{id:'category',label:'Category'},{id:'live',label:'Live'},
  {id:'purchased',label:'Purchased'},{id:'special',label:'Special follow'},{id:'frequent',label:'Frequently visited'},{id:'offers',label:'Offers'},
];
export type PublicationKind = 'creator'|'merchant'|'buyer';
export type PublicationLayout = 'portrait'|'mosaic2'|'mosaic3'|'prices';
export type FollowingPost = Readonly<{
  id:string; authorId:string; authorName:string; sellerId:string; kind:PublicationKind; layout:PublicationLayout;
  caption:string; age:string; tag:string; productIds:readonly string[]; views:string; comments:number;
  comment?:string; suggested?:boolean; fresh?:boolean; activity?:boolean; preview?:boolean; seasonal?:boolean;
  purchased?:boolean; offer?:boolean;
}>;
const shops=[...new Map(PREVIEW_PRODUCTS.map(p=>[p.sellerId,p])).values()];
export const FOLLOWING_SAMPLE_SELLERS=shops.map(p=>p.sellerId);
const byCategory=(category:string)=>shops.find(p=>p.category===category)??shops[0];
const fromShop=(p:PreviewProduct)=>selectPreviewProducts({sellerId:p.sellerId}).map(p=>p.id);
const fixture=(id:string,category:string,kind:PublicationKind,layout:PublicationLayout,caption:string,flags:Partial<FollowingPost>={}):FollowingPost=>{
  const shop=byCategory(category),ids=fromShop(shop),authorId=kind==='merchant'?'shop:'+shop.sellerId:kind+':'+id;
  return {id,authorId,authorName:kind==='merchant'?shop.sellerName:kind==='buyer'?'A little everyday joy':'The everyday corner',
    sellerId:shop.sellerId,kind,layout,caption,age:kind==='merchant'?'1 day ago':'14 days ago',
    tag:kind==='buyer'?'Buyer story':kind==='creator'?'Little everyday finds':'Shop update',
    productIds:ids,views:kind==='merchant'?'26.7k':'11.5k',comments:kind==='merchant'?9:0,...flags};
};
/** Recording F0000–1419: local, illustrative posts and only existing bundled catalog identities.
 * Reproduce the sequence of content TYPES, not Taobao merchants, copyrighted media or real claims. */
export const FOLLOWING_POSTS:readonly FollowingPost[]=[
  fixture('corner','Home & Living','creator','portrait','Which little desk companion would you choose?',{suggested:true,productIds:[...fromShop(byCategory('Home & Living')).slice(1,3)],comments:0}),
  fixture('seasonal-style','Style','merchant','mosaic3','Seasonal finds | A fresh edit of everyday pieces, ready for cooler days and little adventures.',{seasonal:true,offer:true,activity:true,comment:'The third one is so comfortable. The details are lovely.'}),
  fixture('style-new','Style','merchant','mosaic3','New season, new favorites. Our everyday collection makes getting dressed a little easier.',{fresh:true,offer:true,tag:'New arrivals',comment:'The color and fit are just what I was looking for.'}),
  fixture('style-buyer','Style','buyer','mosaic2','A few favorites from my everyday wardrobe.',{purchased:true,suggested:true,comments:3,comment:'I love the softer colors.'}),
  fixture('tech-edit','Tech','merchant','mosaic3','Small upgrades for the things you use every day.',{fresh:true,activity:true}),
  fixture('weekend','Outdoors','merchant','mosaic2','Ready for a little weekend escape?',{preview:true,offer:true,tag:'Coming soon'}),
  fixture('ritual','Self-care','merchant','mosaic3','A little time for yourself. Discover the latest collection.',{fresh:true,comment:'These are such lovely everyday essentials.'}),
  fixture('stationery-buyer','Stationery','buyer','mosaic2','A quiet afternoon with my favorite desk essentials.',{purchased:true,suggested:true,comments:2}),
  fixture('desk-edit','Stationery','creator','portrait','A small corner that makes work feel a little better.',{suggested:true,authorName:'The creative desk',productIds:fromShop(byCategory('Stationery')).slice(0,2)}),
  fixture('popular-home','Home & Living','merchant','prices','Our most-loved finds this week.',{offer:true,tag:'Popular picks'}),
  fixture('kitchen','Kitchen','merchant','mosaic3','Make the morning ritual your own.',{fresh:true,activity:true,offer:true}),
  fixture('ritual-buyer','Self-care','buyer','mosaic2','My favorite little self-care finds.',{suggested:true,purchased:true}),
  fixture('pantry','Pantry','merchant','prices','A few delicious additions to your daily routine.',{offer:true,fresh:true}),
  fixture('outdoors','Outdoors','merchant','mosaic3','Pack light and explore a little further.',{activity:true}),
  fixture('paper','Stationery','merchant','prices','A fresh page, a new idea. Take a look at our collection.',{preview:true,fresh:true,offer:true}),
];
export type FollowingFeedback = 'seen'|'quality'|'author'|'collection';
export type FollowingSession = {
  creators:string[]; special:string[]; hiddenPosts:string[]; hiddenAuthors:string[]; hiddenCollections:string[];
  liked:string[]; comments:Record<string,string[]>; commentLikes:Record<string,string[]>; commentReplies:Record<string,Record<string,string>>; visited:string[];
};
export function createFollowingSession():FollowingSession{
  return {creators:[],special:[],hiddenPosts:[],hiddenAuthors:[],hiddenCollections:[],liked:[],comments:{},commentLikes:{},commentReplies:{},visited:[]};
}
const toggle=(list:string[],id:string)=>list.includes(id)?list.filter(x=>x!==id):[...list,id];
const add=(list:string[],id:string)=>list.includes(id)?list:[...list,id];
export function isFollowingAuthor(post:FollowingPost,state:FollowingSession,sellers:readonly string[]):boolean{
  return post.kind==='merchant'?sellers.includes(post.sellerId):state.creators.includes(post.authorId);
}
export function setCreatorFollow(state:FollowingSession,post:FollowingPost,follow:boolean):FollowingSession{
  if(post.kind==='merchant')return state;
  return {...state,creators:follow?add(state.creators,post.authorId):state.creators.filter(id=>id!==post.authorId),
    special:follow?state.special:state.special.filter(id=>id!==post.authorId)};
}
export function toggleSpecialFollowing(state:FollowingSession,post:FollowingPost):FollowingSession{
  return {...state,special:toggle(state.special,post.authorId)};
}
export function applyFollowingFeedback(state:FollowingSession,post:FollowingPost,reason:FollowingFeedback):FollowingSession{
  if(reason==='author')return {...state,hiddenAuthors:add(state.hiddenAuthors,post.authorId)};
  if(reason==='collection')return {...state,hiddenCollections:add(state.hiddenCollections,post.authorId+':'+post.layout)};
  return {...state,hiddenPosts:add(state.hiddenPosts,post.id)};
}
export function likeFollowingPost(state:FollowingSession,id:string):FollowingSession{return {...state,liked:toggle(state.liked,id)};}
export function addFollowingComment(state:FollowingSession,id:string,value:string,replyTo?:string):FollowingSession{
  const text=value.trim().slice(0,200);if(!text)return state;
  const existing=state.comments[id]??[],post=FOLLOWING_POSTS.find(row=>row.id===id);
  const validReply=replyTo&&post&&followingCommentRows(post,existing,state.commentReplies[id]).some(row=>row.id===replyTo);
  return {...state,comments:{...state.comments,[id]:[...existing,text]},commentReplies:validReply?{...state.commentReplies,[id]:{...state.commentReplies[id],['local-'+existing.length]:replyTo}}:state.commentReplies};
}
export function toggleFollowingCommentLike(state:FollowingSession,postId:string,commentId:string):FollowingSession{
  const post=FOLLOWING_POSTS.find(row=>row.id===postId);
  if(!post||!followingCommentRows(post,state.comments[postId]??[],state.commentReplies[postId]).some(row=>row.id===commentId))return state;
  return {...state,commentLikes:{...state.commentLikes,[postId]:toggle(state.commentLikes[postId]??[],commentId)}};
}
export type FollowingCommentRow=Readonly<{
  id:string;author:string;text:string;date:string;purchased:boolean;variant?:string;
  photo?:{productId:string;imageIndex:number};replyTo?:string;local?:boolean;
}>;
const sampleCommentCopy=['The details look lovely.','I like the color shown here.','Could you show another angle?','This is a useful little find.','The finish looks nice.','Thanks for sharing this.','Would love to see more options.','The photos are helpful.','Adding this to my ideas.'];
/** Local illustrative rows, not real customer reviews, purchases or uploads. */
export function followingCommentRows(post:FollowingPost,comments:readonly string[]=[],replyTargets:Readonly<Record<string,string>>={}):FollowingCommentRow[]{
  const product=followingProducts(post)[0];
  const rows:FollowingCommentRow[]=Array.from({length:post.comments},(_,index)=>{
    const purchased=index%3!==2,variant=purchased?product?.options.map(option=>option.values[0]).filter(Boolean).join(' · '):undefined;
    return {id:'sample-'+index,author:index===0?'Anonymous buyer':'Sample buyer '+String(index+1).padStart(2,'0'),text:index===0&&post.comment?post.comment:sampleCommentCopy[index%sampleCommentCopy.length],date:index<3?'Dec 8':'Dec 7',purchased,variant,
      photo:index===0&&purchased&&product?.images.length?{productId:product.id,imageIndex:0}:undefined};
  });
  comments.forEach((text,index)=>{
    const id='local-'+index,parent=rows.find(row=>row.id===replyTargets[id]);
    rows.push({id,author:'You',text,date:'Just now',purchased:false,local:true,replyTo:parent?.author});
  });
  return rows;
}
export function followingProducts(post:FollowingPost):PreviewProduct[]{
  return post.productIds.map(getPreviewProduct).filter((p):p is PreviewProduct=>!!p);
}
export function selectFollowingPosts(state:FollowingSession,sellers:readonly string[],filter:FollowingFilter,category='All',sellerFilter?:string,recent:readonly string[]=[]):FollowingPost[]{
  const visited=new Set([...state.visited,...recent.map(id=>getPreviewProduct(id)?.sellerId).filter((id):id is string=>!!id)]);
  return FOLLOWING_POSTS.filter(p=>{
    if(state.hiddenPosts.includes(p.id)||state.hiddenAuthors.includes(p.authorId)||state.hiddenCollections.includes(p.authorId+':'+p.layout))return false;
    const following=isFollowingAuthor(p,state,sellers);
    if(!following&&!p.suggested)return false;
    if(sellerFilter&&p.sellerId!==sellerFilter)return false;
    const items=followingProducts(p);
    switch(filter){
      case 'new':return !!p.fresh;
      case 'activity':return !!p.activity;
      case 'preview':return !!p.preview;
      case 'seasonal':return !!p.seasonal;
      case 'category':return category==='All'||items.some(item=>item.category===category);
      case 'live':return items.some(item=>!!item.live);
      case 'purchased':return !!p.purchased;
      case 'special':return following&&state.special.includes(p.authorId);
      case 'frequent':return visited.has(p.sellerId);
      case 'offers':return !!p.offer;
      default:return true;
    }
  });
}
export function followingShops(sellers:readonly string[]):PreviewProduct[]{
  return sellers.flatMap(id=>{const p=selectPreviewProducts({sellerId:id})[0];return p?[p]:[];});
}
/** Directional reveal based on accumulated movement, not a single noisy scroll event.
 * The two horizontal rails never contribute to this vertical state. */
export type FollowingScroll={y:number;anchor:number;direction:'forward'|'reverse';deep:boolean;filterY:number;filterVisible:boolean};
export const initialFollowingScroll:FollowingScroll={y:0,anchor:0,direction:'forward',deep:false,filterY:0,filterVisible:true};
export function stepFollowingScroll(previous:FollowingScroll,y:number,railY:number,railHeight:number):FollowingScroll{
  const positive=Math.max(0,y),deep=positive>railY+railHeight;
  let direction=previous.direction,anchor=previous.anchor;
  if(positive<=railY){direction='forward';anchor=positive;}
  else if(direction==='forward'){
    anchor=Math.max(anchor,positive);
    if(anchor-positive>=8){direction='reverse';anchor=positive;}
  }else{
    anchor=Math.min(anchor,positive);
    if(positive-anchor>=8){direction='forward';anchor=positive;}
  }
  const filterY=positive<=railY?railY-y:direction==='reverse'?0:Math.max(-railHeight,railY-y);
  return {y:positive,anchor,direction,deep,filterY,filterVisible:filterY>-railHeight+1};
}

/** Match the existing product-detail photo-motion preview and demo live metadata.
 * Real video eligibility can replace this local adapter when production media exists. */
export type FollowingShopMedia='none'|'video'|'live'|'both';
export function followingShopMedia(products:readonly Pick<PreviewProduct,'images'|'live'>[]):FollowingShopMedia{
 const video=products.some(product=>product.images.length>1),live=products.some(product=>!!product.live);
 return video&&live?'both':video?'video':live?'live':'none';
}
