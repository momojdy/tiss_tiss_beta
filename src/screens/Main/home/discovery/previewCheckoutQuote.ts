import {cartLineAmounts, groupCartRows, resolveCartRows, type CartGroup, type CartLine} from './previewCartModel';
import {chosenDemoAddress,demoShipping,demoPickupPoints,type DemoDelivery} from './previewProductDisclosureModel';
export type CartDeliveryChoice='standard'|'express'|'pickup';
export const merchantCouponCents=(group:CartGroup)=>group.rows.reduce((sum,row)=>sum+cartLineAmounts(row).net,0)>=10000?1500:0;
export function merchantDeliveryOptions(group:CartGroup,delivery:DemoDelivery){
 const address=chosenDemoAddress(delivery),shipping=demoShipping(address);
 const base=Math.round(shipping.fee*100);
 return [{id:'standard' as const,label:'Standard delivery',detail:shipping.days,cents:base},
 ...(address?[{id:'express' as const,label:'Express delivery',detail:'1–3 days',cents:base+4500}]:[]),
 ...(group.rows.length===1&&demoPickupPoints(group.rows[0].product).length?[{id:'pickup' as const,label:'Collect from the shop',detail:demoPickupPoints(group.rows[0].product)[0].name+' · '+demoPickupPoints(group.rows[0].product)[0].ready,cents:0}]:[])];
}
/** All values are integer PHP cents, with the existing configured-cart net price preserved.
 * Merchant markdown, quantity promotion and optional merchant voucher are disjoint.
 * No live pricing or fulfillment authority. */
export function cartQuote(lines:readonly CartLine[],couponIds:readonly string[]=[],delivery?:DemoDelivery,choices:Record<string,CartDeliveryChoice>={}){
 const groups=groupCartRows(resolveCartRows(lines).filter(row=>row.status==='available'||row.status==='lowStock')).map(group=>{
  const amounts=group.rows.map(cartLineAmounts);
  const gross=amounts.reduce((sum,row)=>sum+row.gross,0),net=amounts.reduce((sum,row)=>sum+row.net,0);
  const merchantSaving=amounts.reduce((sum,row)=>sum+row.merchantSaving,0),platformSaving=amounts.reduce((sum,row)=>sum+row.platformSaving,0);
  const coupon=couponIds.includes(group.id)?Math.min(net,merchantCouponCents(group)):0;
  const shippingOptions=delivery?merchantDeliveryOptions(group,delivery):[];
  const option=shippingOptions.find(row=>row.id===choices[group.id])??shippingOptions[0];
  const shipping=option?.cents??0;
  const validDelivery=!delivery||option?.id==='pickup'||!!chosenDemoAddress(delivery);
  return {...group,gross,merchantSaving,platformSaving,coupon,shipping,option,validDelivery,net:net-coupon,payable:net-coupon+shipping,units:group.rows.reduce((sum,row)=>sum+row.line.quantity,0)};
 });
 const sum=(key:'gross'|'merchantSaving'|'platformSaving'|'coupon'|'shipping'|'net'|'payable'|'units')=>groups.reduce((total,group)=>total+group[key],0);
 const gross=sum('gross'),merchantSaving=sum('merchantSaving'),platformSaving=sum('platformSaving'),coupon=sum('coupon'),shipping=sum('shipping'),net=sum('net');
 return {groups,gross,merchantSaving,platformSaving,coupon,shipping,net,saving:merchantSaving+platformSaving+coupon,payable:net+shipping,units:sum('units'),count:groups.reduce((n,g)=>n+g.rows.length,0),validDelivery:groups.every(group=>group.validDelivery)};
}

export function eligibleCartCoupons(lines:readonly CartLine[],excluded:readonly string[]=[]):string[]{return groupCartRows(resolveCartRows(lines).filter(row=>row.status==='available'||row.status==='lowStock')).filter(group=>!excluded.includes(group.id)&&merchantCouponCents(group)>0).map(group=>group.id);}
