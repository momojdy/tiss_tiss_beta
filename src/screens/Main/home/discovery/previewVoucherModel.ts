import type {PreviewAppliedOffer,PreviewProduct,PreviewSelection} from './previewTypes';
import {previewPurchaseUnitCents} from './previewState';

export type MerchantVoucher='shop'|'cart'|'none';
export type PreviewVoucherChoice={merchant:Record<string,MerchantVoucher>;wantiss:boolean;quantity:boolean};
export type VoucherGroup={id:string;name:string;subtotal:number;quantitySaving:number};
export const SHOP_VOUCHER=5000, MERCHANT_VOUCHER=1500, MERCHANT_MINIMUM=10000, WANTISS_VOUCHER=5000, WANTISS_MINIMUM=50000;
export const emptyVoucherChoice=():PreviewVoucherChoice=>({merchant:{},wantiss:false,quantity:false});
export const copyVoucherChoice=(value:PreviewVoucherChoice):PreviewVoucherChoice=>({...value,merchant:{...value.merchant}});
export function legacyVoucherChoice(merchant:string,offer:PreviewAppliedOffer='none'):PreviewVoucherChoice {
 return {merchant:offer==='voucher'?{[merchant]:'shop'}:{},wantiss:false,quantity:offer==='multi'};
}
export function cartVoucherChoice(couponIds:readonly string[],choice?:PreviewVoucherChoice):PreviewVoucherChoice{
 return {quantity:choice?.quantity??true,wantiss:choice?.wantiss??false,merchant:{...Object.fromEntries(couponIds.map(id=>[id,'cart' as const])),...choice?.merchant}};
}
export function merchantVoucherValue(group:VoucherGroup,kind:MerchantVoucher,quantity:boolean){
 const subtotal=Math.max(0,group.subtotal);
 if(kind==='shop')return Math.min(subtotal,SHOP_VOUCHER);
 const net=subtotal-(quantity?Math.min(subtotal,group.quantitySaving):0);
 return kind==='cart'&&net>=MERCHANT_MINIMUM?Math.min(net,MERCHANT_VOUCHER):0;
}
/** Amounts are integer PHP cents. One merchant voucher per merchant, and one Wantiss voucher per basket.
 * The original shop voucher replaces quantity savings; the cart voucher may stack.
 * Wantiss eligibility is evaluated after merchant and quantity benefits. Never discount delivery. */
export function quoteVoucherGroups(groups:readonly VoucherGroup[],choice:PreviewVoucherChoice){
 const priced=groups.map(group=>{
  const kind=choice.merchant[group.id]??'none';
  const merchant=merchantVoucherValue(group,kind,choice.quantity);
  const quantitySaving=choice.quantity&&kind!=='shop'?Math.min(group.subtotal,group.quantitySaving):0;
  const remaining=Math.max(0,group.subtotal-quantitySaving-merchant);
  return {...group,kind,merchant,quantitySaving,remaining,wantiss:0};
 });
 const eligibleSubtotal=priced.reduce((sum,group)=>sum+group.remaining,0);
 const wantissAvailable=eligibleSubtotal>=WANTISS_MINIMUM?Math.min(WANTISS_VOUCHER,eligibleSubtotal):0;
 const wantiss=choice.wantiss?wantissAvailable:0;
 // Deterministic cumulative proportional allocation, including the last cent.
 let prefix=0,allocated=0;
 const result=priced.map(group=>{
  prefix+=group.remaining;
  const cumulative=eligibleSubtotal?Math.floor(wantiss*prefix/eligibleSubtotal):0;
  const portion=cumulative-allocated;allocated=cumulative;
  return {...group,wantiss:portion,net:group.remaining-portion};
 });
 const merchant=result.reduce((sum,group)=>sum+group.merchant,0);
 const quantitySaving=result.reduce((sum,group)=>sum+group.quantitySaving,0);
 return {groups:result,merchant,quantitySaving,wantiss,wantissAvailable,eligibleSubtotal,applied:merchant+quantitySaving+wantiss,net:eligibleSubtotal-wantiss};
}
export function productVoucherGroup(product:PreviewProduct,selections:readonly PreviewSelection[]):VoucherGroup{
 const subtotal=selections.reduce((sum,row)=>sum+previewPurchaseUnitCents(product,row.options)*row.quantity,0);
 const units=selections.reduce((sum,row)=>sum+row.quantity,0);
 return {id:product.sellerId,name:product.sellerName,subtotal,quantitySaving:units>=2?Math.round(subtotal*.05):0};
}
export function productVoucherQuote(product:PreviewProduct,selections:readonly PreviewSelection[],choice:PreviewVoucherChoice){
 const group=productVoucherGroup(product,selections),discounts=quoteVoucherGroups([group],choice);
 const count=selections.reduce((sum,row)=>sum+row.quantity,0);
 const markdown=Math.max(0,Math.round(((product.originalPrice??product.price)-product.price)*100))*count;
 const before=group.subtotal+markdown;
 return {...discounts,count,before,subtotal:group.subtotal,markdown,estimate:discounts.net,saving:markdown+discounts.applied};
}
export function updateVoucherChoice(current:PreviewVoucherChoice,id:string,kind:MerchantVoucher):PreviewVoucherChoice{
 return {...current,merchant:{...current.merchant,[id]:current.merchant[id]===kind?'none':kind}};
}
export function mergeProductVoucherChoice(current:PreviewVoucherChoice,merchant:string,product:PreviewVoucherChoice):PreviewVoucherChoice{
 return {...current,wantiss:product.wantiss,merchant:{...current.merchant,[merchant]:product.merchant[merchant]??'none'}};
}
