import {getPreviewProduct,PREVIEW_PRODUCTS} from './previewCatalog';
import {initialPreviewSelection,type PreviewSelection} from './previewTypes';
import {normalizePreviewSelection} from './previewState';

export const WISH_ME='preview-wish-me' as const;
export const WISH_PEER='preview-wish-peer' as const;
export const WISH_PUBLIC='preview-wish-public' as const;
export type WishPerson=typeof WISH_ME|typeof WISH_PEER|typeof WISH_PUBLIC;
export type GiftDirection='All'|'Received'|'Granted';
export type GiftStatusFilter='All statuses'|'In progress'|'Delivered'|'Closed';
export type WishVisibility='private'|'unlisted'|'public';
export type WishMarket='PH'|'HT'|'DO'|'US'|'CA'|'none';
export type WishCollectionSettings={description:string;visibility:WishVisibility;gifting:boolean};
export type WishPrivacy={market:WishMarket;acceptGifts:boolean;allowMessages:boolean;showReceived:boolean;showGranted:boolean;showHistory:boolean;blockPeer:boolean;publicDiscovery:boolean};
export type WishList={id:string;owner:WishPerson;name:string;settings:WishCollectionSettings;productIds:string[]};
export type WishGiftStatus='reserved'|'granted'|'shipping'|'delivered'|'cancelled'|'refunded'|'rejected';
export type WishGift={id:string;listId:string;productId:string;owner:WishPerson;giver:WishPerson;selection:PreviewSelection;price:number;shipping:number;market:WishMarket;status:WishGiftStatus;expiresAt:number;anonymous:boolean;message:string};
export type WishSession={settings:Record<string,WishCollectionSettings>;selections:Record<string,PreviewSelection>;privacy:WishPrivacy;gifts:WishGift[];next:number;notice:string};
export type WishContext={favorites:readonly string[];names:readonly string[];memberships:Readonly<Record<string,string[]>>};
export type WishAction=
 |{type:'settings';listId:string;patch:Partial<WishCollectionSettings>}
 |{type:'privacy';patch:Partial<WishPrivacy>}
 |{type:'selection';productId:string;selection:PreviewSelection}
 |{type:'begin';listId:string;productId:string;actor:WishPerson;unlistedCode?:string;now:number}
 |{type:'pay';giftId:string;actor:WishPerson;anonymous:boolean;message:string;unlistedCode?:string;now:number}
 |{type:'cancel';giftId:string;actor:WishPerson}
 |{type:'reject';giftId:string;actor:WishPerson}
 |{type:'refund';giftId:string;actor:WishPerson}
 |{type:'simulate';giftId:string;actor:WishPerson}
 |{type:'expire';now:number}
 |{type:'clearNotice'};

const defaultSettings:WishCollectionSettings={description:'',visibility:'private',gifting:false};
const defaultPrivacy:WishPrivacy={market:'none',acceptGifts:false,allowMessages:true,showReceived:false,showGranted:false,showHistory:false,blockPeer:false,publicDiscovery:false};
const peerPrivacy:WishPrivacy={market:'PH',acceptGifts:true,allowMessages:true,showReceived:true,showGranted:true,showHistory:true,blockPeer:false,publicDiscovery:true};
export const WISH_RESERVATION_MS=5*60*1000;
export const WISH_SHIPPING_PHP=65;
export const wishPersonName=(id:WishPerson)=>id===WISH_ME?'My profile':id===WISH_PEER?'Sophie M.':'Alex R.';
export const ownWishListId=(name:string)=>'own:'+encodeURIComponent(name);
export const wishCode=(id:string)=>'wantiss-preview-wish:'+encodeURIComponent(id);
export function createWishSession():WishSession{
 return {settings:{},selections:{},privacy:{...defaultPrivacy},gifts:[],next:1,notice:''};
}
export function wishlistPrivacy(session:WishSession,owner:WishPerson):WishPrivacy{return owner===WISH_ME?session.privacy:peerPrivacy;}
export function wishLists(session:WishSession,context:WishContext):WishList[]{
 const own=context.names.map(name=>{
  const id=ownWishListId(name);
  return {id,owner:WISH_ME,name,settings:session.settings[id]??defaultSettings,productIds:context.favorites.filter(productId=>context.memberships[productId]?.includes(name))};
 });
 return [...own,{id:'peer:birthday',owner:WISH_PEER,name:'Birthday wishes',settings:{visibility:'public',description:'A few little things I would love.',gifting:true},productIds:PREVIEW_PRODUCTS.slice(6,9).map(p=>p.id)},
  {id:'peer:home',owner:WISH_PEER,name:'Home essentials',settings:{visibility:'unlisted',description:'A quiet collection for my home.',gifting:true},productIds:PREVIEW_PRODUCTS.slice(12,15).map(p=>p.id)},
 {id:'public:everyday',owner:WISH_PUBLIC,name:'Everyday wishes',settings:{visibility:'public',description:'A few things on my wishlist.',gifting:true},productIds:PREVIEW_PRODUCTS.slice(15,18).map(p=>p.id)}];
}
/** Only the fictional Sophie relationship is a confirmed friendship in this preview. */
export function wishFriends(a:WishPerson,b:WishPerson){return (a===WISH_ME&&b===WISH_PEER)||(a===WISH_PEER&&b===WISH_ME);}
export function canDiscoverWishOwner(session:WishSession,owner:WishPerson,viewer:WishPerson){if(owner===viewer)return true;if(session.privacy.blockPeer&&(owner===WISH_PEER||viewer===WISH_PEER))return false;return wishFriends(owner,viewer)||(wishlistPrivacy(session,owner).publicDiscovery===true&&wishlistPrivacy(session,viewer).publicDiscovery===true);}
export function canViewWishList(session:WishSession,list:WishList,actor:WishPerson,code?:string):boolean{
 if(actor===list.owner)return true;
 if(!canDiscoverWishOwner(session,list.owner,actor))return false;
 return list.settings.visibility==='public'||(list.settings.visibility==='unlisted'&&code===wishCode(list.id));
}
export function wishSelection(session:WishSession,list:WishList,productId:string):PreviewSelection|undefined{
 const product=getPreviewProduct(productId);
 if(!product)return undefined;
 const chosen=list.owner===WISH_ME?session.selections[productId]:undefined;
 return {...normalizePreviewSelection(product,chosen??initialPreviewSelection(product)),quantity:1};
}
const activeGift=(gift:WishGift,now:number)=>['granted','shipping','delivered'].includes(gift.status)||(gift.status==='reserved'&&gift.expiresAt>now);
export function wishGiftFor(session:WishSession,owner:WishPerson,productId:string,now:number):WishGift|undefined{
 return session.gifts.find(gift=>gift.owner===owner&&gift.productId===productId&&activeGift(gift,now));
}
export function wishAvailability(session:WishSession,list:WishList,productId:string,actor:WishPerson,now:number,code?:string,excludeGift?:string):string|null{
 if(!canViewWishList(session,list,actor,code))return 'This wishlist is not available.';
 if(actor===list.owner)return 'You cannot grant your own wish.';
 if(!list.settings.gifting||list.settings.visibility==='private')return 'Gifting is disabled.';
 const privacy=wishlistPrivacy(session,list.owner);
 if(!privacy.acceptGifts)return 'This member is not accepting gifts.';
 if(privacy.market!=='PH')return 'No eligible sample delivery destination. This preview uses Philippine listings.';
 const product=getPreviewProduct(productId);
 if(!list.productIds.includes(productId)||!product||product.currency!=='PHP'||!Number.isFinite(product.price)||product.price<=0||!wishSelection(session,list,productId))return 'This wish is unavailable.';
 if(session.gifts.some(gift=>gift.id!==excludeGift&&gift.owner===list.owner&&gift.productId===productId&&activeGift(gift,now)))return 'This wish is already reserved or granted.';
 return null;
}
export const MAX_DISCOVERED_WISHES=6;
export function discoverWishes(session:WishSession,context:WishContext,actor:WishPerson,now:number){
 const lists=wishLists(session,context).filter(l=>l.owner!==actor&&l.settings.visibility==='public'&&canViewWishList(session,l,actor));
 lists.sort((a,b)=>Number(wishFriends(actor,b.owner))-Number(wishFriends(actor,a.owner)));
 const seen=new Set<string>();const result:{list:WishList;productId:string;friend:boolean}[]=[];
 for(const list of lists)for(const productId of list.productIds){const key=list.owner+':'+productId;if(seen.has(key)||wishAvailability(session,list,productId,actor,now))continue;seen.add(key);result.push({list,productId,friend:wishFriends(actor,list.owner)});if(result.length===MAX_DISCOVERED_WISHES)return result;}
 return result;
}
export function filterGiftHistory(session:WishSession,person:WishPerson,direction:GiftDirection,status:GiftStatusFilter){return session.gifts.filter(g=>g.owner!==g.giver&&(direction==='Received'?g.owner===person:direction==='Granted'?g.giver===person:g.owner===person||g.giver===person)&&(status==='All statuses'||(status==='In progress'&&['reserved','granted','shipping'].includes(g.status))||(status==='Delivered'&&g.status==='delivered')||(status==='Closed'&&['cancelled','refunded','rejected'].includes(g.status)))).slice().reverse();}
export function wishRecognition(session:WishSession,person:WishPerson){
 return {received:session.gifts.filter(gift=>gift.owner===person&&gift.giver!==person&&gift.status==='delivered').length,
  granted:session.gifts.filter(gift=>gift.giver===person&&gift.owner!==person&&gift.status==='delivered').length};
}
export function expireWishes(session:WishSession,now:number):WishSession{
 let changed=false;
 const gifts=session.gifts.map(gift=>{if(gift.status!=='reserved'||gift.expiresAt>now)return gift;changed=true;return {...gift,status:'cancelled' as const};});
 return changed?{...session,gifts}:session;
}
export function updateWishSession(previous:WishSession,context:WishContext,action:WishAction):WishSession{
 const session='now' in action?expireWishes(previous,action.now):previous;
 const fail=(notice:string)=>({...session,notice});
 const lists=wishLists(session,context);
 if(action.type==='clearNotice')return {...session,notice:''};
 if(action.type==='expire')return session;
 if(action.type==='settings'){
  const list=lists.find(item=>item.id===action.listId&&item.owner===WISH_ME);
  if(!list)return session;
  const next={...list.settings,...action.patch};
  if(!['private','public','unlisted'].includes(next.visibility))return session;
  next.description=next.description.trim().slice(0,200);
  if(next.visibility==='private')next.gifting=false;
  return {...session,settings:{...session.settings,[list.id]:next},notice:''};
 }
 if(action.type==='privacy'){
  const privacy={...session.privacy,...action.patch};
  if(!['PH','HT','DO','US','CA','none'].includes(privacy.market))return session;
  return {...session,privacy,notice:''};
 }
 if(action.type==='selection'){
  const product=getPreviewProduct(action.productId);
  if(!product||!context.favorites.includes(product.id)||session.gifts.some(gift=>gift.owner===WISH_ME&&gift.productId===product.id&&['reserved','granted','shipping','delivered'].includes(gift.status)))return fail('Options cannot change while a gift is active.');
  return {...session,selections:{...session.selections,[product.id]:{...normalizePreviewSelection(product,action.selection),quantity:1}},notice:''};
 }
 if(action.type==='begin'){
  const list=lists.find(item=>item.id===action.listId);
  if(!list)return fail('Wishlist unavailable.');
  const reason=wishAvailability(session,list,action.productId,action.actor,action.now,action.unlistedCode);
  if(reason)return fail(reason);
  const product=getPreviewProduct(action.productId)!;
  const selection=wishSelection(session,list,product.id)!;
  const gift:WishGift={id:'preview-wish-gift-'+session.next,listId:list.id,productId:product.id,owner:list.owner,giver:action.actor,selection,price:product.price,shipping:WISH_SHIPPING_PHP,market:wishlistPrivacy(session,list.owner).market,status:'reserved',expiresAt:action.now+WISH_RESERVATION_MS,anonymous:false,message:''};
  return {...session,gifts:[...session.gifts,gift],next:session.next+1,notice:''};
 }
 const gift=session.gifts.find(item=>item.id===action.giftId);
 if(!gift)return fail('This gift is unavailable.');
 const change=(patch:Partial<WishGift>,notice='')=>({...session,gifts:session.gifts.map(item=>item.id===gift.id?{...item,...patch}:item),notice});
 if(action.type==='pay'){
  if(gift.giver!==action.actor||gift.status!=='reserved')return fail('Reservation expired or already processed.');
  const list=lists.find(item=>item.id===gift.listId);
  const reason=list?wishAvailability(session,list,gift.productId,action.actor,action.now,action.unlistedCode,gift.id):'Wishlist unavailable.';
  const product=getPreviewProduct(gift.productId);
  if(reason||!list||product?.price!==gift.price||wishlistPrivacy(session,gift.owner).market!==gift.market)return change({status:'cancelled'},reason??'Gift details changed. Please try again.');
  return change({status:'granted',anonymous:action.anonymous,message:wishlistPrivacy(session,gift.owner).allowMessages?action.message.trim().slice(0,200):''},'Wish granted in preview. No payment or order was created.');
 }
 if(action.type==='cancel'&&gift.giver===action.actor&&gift.status==='reserved')return change({status:'cancelled'});
 if(action.type==='reject'&&gift.owner===action.actor&&['granted','shipping'].includes(gift.status))return change({status:'rejected'},'Sample gift rejected. Refund would return to the payer.');
 if(action.type==='refund'&&gift.giver===action.actor&&['granted','shipping','delivered'].includes(gift.status))return change({status:'refunded'},'Sample refund to the original payer.');
 // Explicit demo-only fulfillment controls, never a customer-authored delivery proof in production.
 if(action.type==='simulate'&&gift.giver===action.actor){
  if(gift.status==='granted')return change({status:'shipping'});
  if(gift.status==='shipping')return change({status:'delivered'},'Wish came true! Sample delivery confirmed.');
 }
 return fail('This action is not available in the current gift state.');
}
