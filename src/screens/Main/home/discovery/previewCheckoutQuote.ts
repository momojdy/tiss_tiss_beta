import {cartVoucherChoice,quoteVoucherGroups,type PreviewVoucherChoice,type VoucherGroup} from './previewVoucherModel';
import {cartLineAmounts, groupCartRows, resolveCartRows, type CartGroup, type CartLine} from './previewCartModel';
import {chosenDemoAddress,demoShipping,demoPickupPoints,type DemoDelivery} from './previewProductDisclosureModel';
export type CartDeliveryChoice='standard'|'express'|'pickup'|`pickup:${string}`;
export type MerchantDeliveryOption={id:CartDeliveryChoice;label:string;detail:string;cents:number;pickup:boolean};
export const merchantCouponCents=(group:CartGroup)=>group.rows.reduce((sum,row)=>sum+cartLineAmounts(row).net,0)>=10000?1500:0;
export function merchantDeliveryOptions(group:CartGroup,delivery:DemoDelivery):MerchantDeliveryOption[]{
 if(delivery.account)return [];
 const address=chosenDemoAddress(delivery),shipping=demoShipping(address);
 const base=Math.round(shipping.fee*100);
 return [{id:'standard',label:'Standard delivery',detail:shipping.days,cents:base,pickup:false},
 ...(address?[{id:'express' as const,label:'Express delivery',detail:'1–3 days',cents:base+4500,pickup:false}]:[]),
 ...(group.rows.length===1?demoPickupPoints(group.rows[0].product).map(point=>({id:('pickup:'+point.id) as CartDeliveryChoice,label:point.name,detail:point.line+' · '+point.ready,cents:Math.round(point.fee*100),pickup:true})):[])];
}
/** All values are integer PHP cents, with the existing configured-cart net price preserved.
 * Merchant markdown, quantity promotion and optional merchant voucher are disjoint.
 * No live pricing or fulfillment authority. */
export function cartVoucherGroups(lines:readonly CartLine[]):VoucherGroup[]{
 return groupCartRows(resolveCartRows(lines).filter(row=>row.status==='available'||row.status==='lowStock')).map(group=>{
  const amounts=group.rows.map(cartLineAmounts);
  return {id:group.id,name:group.name,subtotal:amounts.reduce((sum,row)=>sum+row.net+row.platformSaving,0),quantitySaving:amounts.reduce((sum,row)=>sum+row.platformSaving,0)};
 });
}
export function cartQuote(lines:readonly CartLine[],couponIds:readonly string[]=[],delivery?:DemoDelivery,choices:Record<string,CartDeliveryChoice>={},voucherChoice?:PreviewVoucherChoice){
 const discounts=quoteVoucherGroups(cartVoucherGroups(lines),cartVoucherChoice(couponIds,voucherChoice));
 const groups=groupCartRows(resolveCartRows(lines).filter(row=>row.status==='available'||row.status==='lowStock')).map(group=>{
  const amounts=group.rows.map(cartLineAmounts);
  const gross=amounts.reduce((sum,row)=>sum+row.gross,0);
  const merchantSaving=amounts.reduce((sum,row)=>sum+row.merchantSaving,0);
  const benefit=discounts.groups.find(row=>row.id===group.id)!;
  const platformSaving=benefit.quantitySaving,coupon=benefit.merchant,wantiss=benefit.wantiss,net=benefit.net;
  const shippingOptions=delivery?merchantDeliveryOptions(group,delivery):[];
  const choice=choices[group.id];
  const option=shippingOptions.find(row=>row.id===choice||(choice==='pickup'&&row.pickup))??shippingOptions[0];
  const shipping=option?.cents??0;
  const validDelivery=!delivery||(!delivery.account&&(option?.pickup===true||!!chosenDemoAddress(delivery)));
  return {...group,gross,merchantSaving,platformSaving,coupon,wantiss,shipping,option,validDelivery,net,payable:net+shipping,units:group.rows.reduce((sum,row)=>sum+row.line.quantity,0)};
 });
 const sum=(key:'gross'|'merchantSaving'|'platformSaving'|'coupon'|'wantiss'|'shipping'|'net'|'payable'|'units')=>groups.reduce((total,group)=>total+group[key],0);
 const gross=sum('gross'),merchantSaving=sum('merchantSaving'),platformSaving=sum('platformSaving'),coupon=sum('coupon'),wantiss=sum('wantiss'),shipping=sum('shipping'),net=sum('net');
 return {groups,gross,merchantSaving,platformSaving,coupon,wantiss,shipping,net,saving:merchantSaving+platformSaving+coupon+wantiss,payable:net+shipping,units:sum('units'),count:groups.reduce((n,g)=>n+g.rows.length,0),validDelivery:groups.every(group=>group.validDelivery)};
}

export function eligibleCartCoupons(lines:readonly CartLine[],excluded:readonly string[]=[]):string[]{return groupCartRows(resolveCartRows(lines).filter(row=>row.status==='available'||row.status==='lowStock')).filter(group=>!excluded.includes(group.id)&&merchantCouponCents(group)>0).map(group=>group.id);}
