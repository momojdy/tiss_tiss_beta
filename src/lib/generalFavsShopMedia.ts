import type {FollowingShopMedia} from '../screens/Main/home/discovery/previewFollowingModel';

/** Only the authenticated Favs RPC determines which media are available. */
export function generalFollowingShopMedia(shop?:{photo_motion?:boolean;live:boolean}):FollowingShopMedia{
 const motion=shop?.photo_motion===true,live=shop?.live===true;
 return motion&&live?'both':motion?'video':live?'live':'none';
}

/** A repeatable, shop-specific direction. No re-render flicker or persisted decoration state. */
export function generalShopGradientDirection(businessId:string){
 let hash=2166136261;
 for(let i=0;i<businessId.length;i++)hash=Math.imul(hash^businessId.charCodeAt(i),16777619);
 const angle=(hash>>>0)%360*Math.PI/180;
 const x=Math.cos(angle),y=Math.sin(angle);
 const scale=50/Math.max(Math.abs(x),Math.abs(y));
 const pct=(n:number)=>Math.max(0,Math.min(100,n)).toFixed(2)+'%';
 return {x1:pct(50-x*scale),y1:pct(50-y*scale),x2:pct(50+x*scale),y2:pct(50+y*scale)};
}
