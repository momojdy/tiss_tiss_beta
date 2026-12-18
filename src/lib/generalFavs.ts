import {supabase} from './supabase';
import {getGeneralCoverBatch,getPublishedGeneralImages,readGeneralProductCards,type GeneralProduct} from './generalCommerce';
import type {FollowingFilter,FollowingPost,FollowingCommentRow,PublicationKind,PublicationLayout} from '../screens/Main/home/discovery/previewFollowingModel';

export type FavsPost={
 id:string;business_id:string;author_id:string|null;author_key:string;author_name:string;avatar_url:string|null;live_url:string|null;
 kind:PublicationKind;layout:PublicationLayout;caption:string;product_ids:string[];published_at:string;seasonal:boolean;teaser:boolean;
 display_layout?:PublicationLayout;display_product_ids?:string[];
 authored:boolean;category:string;following:boolean;special:boolean;offer:boolean;purchased:boolean;frequent:boolean;
 views:number;likes:number;liked:boolean;comments:number;own:boolean|null;latest_comment?:{author:string;body:string}|null;
};
export type FavsShop={business_id:string;name:string;logo_url:string|null;product_id:string;new_count:number;live:boolean};
export type FavsPage={posts:FavsPost[];shops:FavsShop[];categories:string[];moderator:boolean};
export type FavsComment={id:string;body:string;created_at:string;own:boolean;author:string;purchased:boolean;reply_to:string|null;liked:boolean};
export type FavsOwnPost={id:string;caption:string;kind:PublicationKind;state:'pending'|'approved'|'rejected';created_at:string;moderation_reason:string|null;live_url:string|null;live_active:boolean};
export type FavsReview={pending:{id:string;caption:string;kind:PublicationKind;product_ids:string[];live_url:string|null}[];reports:{target_id:string;target_kind:'post'|'comment';reason:string;content:string|null}[]};
export type FavsPhotos=Awaited<ReturnType<typeof getPublishedGeneralImages>>;
async function rpc<T>(name:string,args:Record<string,unknown>):Promise<T>{
 const {data,error}=await supabase.rpc(name,args);
 if(error)throw error;
 if(data===null)throw Error('General Favs is unavailable.');
 return data as T;
}
export const readFavs=(market:string,filter:FollowingFilter,category:string,seller:string|undefined,offset:number)=>
 rpc<FavsPage>('wantiss_general_favs',{m:market,f:filter,cat:category==='All'?null:category,seller:seller??null,p_offset:offset});
export const engageFavs=(market:string,id:string,action:'like'|'follow'|'special'|'seen'|'quality'|'author'|'collection',enabled=true)=>
 rpc<boolean>('wantiss_general_favs_engage',{m:market,p:id,action,enabled});
export const recordFavsViews=(market:string,ids:string[])=>rpc<boolean>('wantiss_general_favs_views',{m:market,ids});
export const recordFavsVisit=(market:string,businessId:string)=>rpc<boolean>('wantiss_general_favs_visit',{m:market,b:businessId});
export const readFavsComments=(market:string,id:string,offset=0)=>rpc<FavsComment[]>('wantiss_general_favs_comments',{m:market,p:id,p_offset:offset});
export const addFavsComment=(market:string,id:string,commentId:string,body:string,replyTo?:string)=>
 rpc<string>('wantiss_general_favs_comment',{m:market,p:id,i:commentId,body,parent:replyTo??null});
export const actOnFavsComment=(market:string,id:string,commentId:string,action:'like'|'delete',enabled=true)=>
 rpc<boolean>('wantiss_general_favs_comment_action',{m:market,p:id,i:commentId,action,enabled});
export const publishFavs=(market:string,id:string,products:string[],caption:string,kind:PublicationKind,layout:PublicationLayout,seasonal:boolean,teaser:boolean,streamUrl:string|null)=>
 rpc<string>('wantiss_general_favs_publish',{m:market,i:id,ids:products,caption,kind,layout,seasonal,teaser,stream_url:streamUrl});
export const readMyFavs=(market:string)=>rpc<FavsOwnPost[]>('wantiss_general_favs_my_posts',{m:market});
export const watchFavsStream=(market:string,id:string)=>rpc<string>('wantiss_general_favs_watch',{m:market,p:id});
export const setFavsStream=(market:string,id:string,enabled:boolean)=>rpc<boolean>('wantiss_general_favs_stream',{m:market,i:id,enabled});
export const isFavsStreamUrl=(url:string)=>/^https:\/\/(www\.youtube\.com\/(live\/[A-Za-z0-9_-]{11}|watch\?v=[A-Za-z0-9_-]{11})|www\.twitch\.tv\/[A-Za-z0-9_]{3,25})$/.test(url);
export const withdrawFavs=(market:string,id:string)=>rpc<boolean>('wantiss_general_favs_withdraw',{m:market,i:id});
export const reportFavs=(market:string,postId:string,id:string,kind:'post'|'comment',reason:string)=>
 rpc<boolean>('wantiss_general_favs_report',{m:market,p:postId,i:id,k:kind,reason});
export const readFavsReview=(market:string)=>rpc<FavsReview>('wantiss_general_favs_review',{m:market});
export const moderateFavs=(market:string,id:string,kind:'post'|'comment',decision:'approve'|'reject'|'dismiss',reason:string)=>
 rpc<boolean>('wantiss_general_favs_moderate',{m:market,i:id,k:kind,decision,reason});

// Automatic catalogue cards may show related products, but the original post ID,
// product_ids and engagement remain the server's canonical product publication.
export function favsDisplayLayout(post:FavsPost):PublicationLayout{return post.authored?post.layout:post.display_layout??post.layout;}
export function favsDisplayProducts(post:FavsPost):string[]{
 return post.authored?post.product_ids:[...new Set([...post.product_ids,...(post.display_product_ids??[])])];
}
export function favsPostPresentation(post:FavsPost):FollowingPost {
 const layout=favsDisplayLayout(post),productIds=favsDisplayProducts(post);
 const collection=!post.authored&&layout!=='portrait'&&productIds.length>1;
 return {id:post.id,authorId:post.author_key,authorName:post.author_name,sellerId:post.business_id,kind:post.kind,
  layout,caption:collection?post.caption+' and more':post.caption,age:favsAge(post.published_at),tag:post.authored?(post.kind==='merchant'?'Shop update':post.kind==='buyer'?'Buyer story':'Creator post'):'Product update',
  productIds,views:String(post.views),comments:post.comments,seasonal:post.seasonal,preview:post.teaser,offer:post.offer,purchased:post.purchased,activity:post.authored};
}
export function favsAge(date:string,now=Date.now()){
 const stamp=Date.parse(date);if(!Number.isFinite(stamp))return '';
 const delta=Math.max(0,now-stamp),minutes=Math.floor(delta/60000);
 if(minutes<1)return 'Just now';
 if(minutes<60)return minutes+' min ago';
 const hours=Math.floor(minutes/60);if(hours<24)return hours+'h ago';
 const days=Math.floor(hours/24);if(days<30)return days+'d ago';
 return new Date(stamp).toLocaleDateString();
}
export function favsCommentPresentation(row:FavsComment):FollowingCommentRow{
 return {id:row.id,author:row.own?'You':row.author,text:row.body,date:favsAge(row.created_at),
  purchased:row.purchased,replyTo:row.reply_to??undefined,local:row.own};
}
export type FavsAssets={products:Record<string,GeneralProduct>;photos:Record<string,FavsPhotos>};
/** All display data is fetched through General's existing authorized product and media APIs. */
export async function readFavsAssets(market:string,page:FavsPage):Promise<FavsAssets>{
 const ids=[...new Set([...page.posts.flatMap(favsDisplayProducts),...page.shops.map(shop=>shop.product_id)].filter(Boolean))];
 if(!ids.length)return {products:{},photos:{}};
 const products=await readGeneralProductCards(market,ids),photos:Record<string,FavsPhotos>={};
 const batches=Array.from({length:Math.ceil(products.length/30)},(_,index)=>products.slice(index*30,index*30+30).map(product=>product.id));
 for(let start=0;start<batches.length;start+=4)await Promise.all(batches.slice(start,start+4).map(async batch=>{
  const covers=await getGeneralCoverBatch(market,batch);
  for(const [id,cover] of Object.entries(covers))if(cover.url)photos[id]=[cover];
 }));
 // The portrait carousel uses real gallery images, never repeated fixture photos.
 const galleryIds=[...new Set(page.posts.flatMap(row=>{
  const layout=favsDisplayLayout(row),ids=favsDisplayProducts(row).filter(id=>!!photos[id]?.length);
  if(layout==='portrait')return ids.slice(0,1);
  const target=layout==='mosaic2'?4:layout==='mosaic3'?9:0;
  return target>ids.length?ids.slice(0,target-ids.length):[];
 }))].filter(id=>products.some(product=>product.id===id));
 for(let start=0;start<galleryIds.length;start+=4)await Promise.all(galleryIds.slice(start,start+4).map(async id=>{
  const images=await getPublishedGeneralImages(market,id).catch(()=>undefined);
  if(images?.some(image=>image.url))photos[id]=[...new Map(images.filter(image=>image.url).map(image=>[image.id,image])).values()].slice(0,2);
 }));
 return {products:Object.fromEntries(products.map(product=>[product.id,product])),photos};
}

export type ShopDirectoryTab='following'|'recommended'|'frequent'|'purchased'|'delivery';
export type ShopDirectoryStatus='all'|'new'|'new_today'|'offers'|'live'|'special'|'unavailable'|'frequent_orders';
export type ShopDirectorySort='recent'|'oldest'|'popular'|'activity';
export type ShopDirectoryRow={
 business_id:string;name:string;logo_url:string|null;product_ids:string[]|null;categories:string[];
 available:boolean;followed_at:string|null;new_count:number;today_count:number;offer:boolean;activity:string|null;
 seasonal:boolean;live:boolean;special:boolean;followers:number;visits:number;purchases:number;deliverable:boolean;
};
export type ShopDirectoryPage={shops:ShopDirectoryRow[];total:number;following_count:number;categories:string[];has_address:boolean;status_counts:Partial<Record<ShopDirectoryStatus,number>>};
export type ShopDirectoryQuery={tab:ShopDirectoryTab;query:string;category:string|null;status:ShopDirectoryStatus;sort:ShopDirectorySort;seasonal:boolean;delivery:boolean;related:string|null};
export const readShopDirectory=(market:string,q:ShopDirectoryQuery,offset=0)=>rpc<ShopDirectoryPage>('wantiss_general_shop_directory',{
 m:market,p_tab:q.tab,p_query:q.query,p_category:q.category,p_status:q.status,p_sort:q.sort,p_seasonal:q.seasonal,p_delivery:q.delivery,p_offset:offset,p_related:q.related
});
export const changeShopDirectory=(market:string,ids:string[],action:'follow'|'unfollow'|'special'|'unspecial')=>
 rpc<boolean>('wantiss_general_shop_directory_action',{m:market,ids,p_action:action});
export async function readShopDirectoryAssets(market:string,rows:ShopDirectoryRow[]){
 const ids=[...new Set(rows.flatMap(row=>row.product_ids??[]))];
 const products=await readGeneralProductCards(market,ids);
 return {products:Object.fromEntries(products.map(product=>[product.id,product]))};
}
