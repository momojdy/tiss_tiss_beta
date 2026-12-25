import type {GeneralCartItem,GeneralProduct,GeneralQuantityPreview} from './generalCommerce';
import type {PreviewSelection} from '../screens/Main/home/discovery/previewTypes';
import {generalQuantityMinimum,generalQuantityUnitPrice,generalQuantityScopeCount,type GeneralQuantityTier,type GeneralQuantityScope} from './generalQuantityPricing';
import type {GeneralOptionSku} from './generalVariantOptions';

export type GeneralPreparedReview={selections:readonly PreviewSelection[];addons:readonly GeneralCartItem[];note:string;quantityQuote?:GeneralQuantityPreview};
export type GeneralReviewAddon={item:GeneralCartItem;product:import('../screens/Main/home/discovery/previewTypes').PreviewProduct};

export function generalReviewSubtotal(
 selections:readonly PreviewSelection[],
 variants:readonly (GeneralOptionSku & {regularMinor?:number|null})[],
 field:'regularMinor'|'priceMinor',
 tiers?:readonly GeneralQuantityTier[],
 scope:GeneralQuantityScope='product',
){
 return selections.reduce((total,selection)=>{
  const variant=variants.find(row=>row.id===selection.options.sku);
  const base=variant?.[field]??0;
  const price=field==='priceMinor'?generalQuantityUnitPrice(tiers,generalQuantityScopeCount(selections,scope,selection.options.sku),base)??base:base;
  return total+price*selection.quantity;
 },0);
}

export function canAddGeneralSelection(rows:readonly PreviewSelection[],selection:PreviewSelection,variants:readonly GeneralOptionSku[]){
 const sku=variants.find(v=>v.id===selection.options.sku);
 const existing=rows.find(row=>row.options.sku===selection.options.sku);
 // Until the API exposes an inventory pool ID, conservatively count all
 // shared-stock options of this product together during review.
 const already=sku?.sharedStock?rows.filter(row=>variants.some(v=>v.id===row.options.sku&&v.sharedStock)).reduce((sum,row)=>sum+row.quantity,0):existing?.quantity??0;
 return !!sku?.available&&Number.isInteger(selection.quantity)&&selection.quantity>0&&
 already+selection.quantity<=Math.min(10000,sku.stock)&&(!!existing||rows.length<10);
}
export function addGeneralSelection(rows:readonly PreviewSelection[],selection:PreviewSelection,variants:readonly GeneralOptionSku[]):PreviewSelection[]{
 if(!canAddGeneralSelection(rows,selection,variants))return [...rows];
 return rows.some(row=>row.options.sku===selection.options.sku)?
 rows.map(row=>row.options.sku===selection.options.sku?{...row,quantity:row.quantity+selection.quantity}:row):
 [...rows,{...selection,options:{sku:selection.options.sku}}];
}
export function generalReviewRows(product:GeneralProduct,selections:readonly PreviewSelection[],quote?:GeneralQuantityPreview):GeneralCartItem[]{
 const valid=selections.filter(selection=>{const sku=product.skus.find(s=>s.id===selection.options.sku);return !!sku?.available&&Number.isInteger(selection.quantity)&&selection.quantity>=1&&selection.quantity<=(sku.stock??0);});
 const confirmed=quote&&quote.product_id===product.id&&quote.items.length===valid.length&&valid.every(row=>quote.items.some(line=>line.sku_id===row.options.sku&&line.quantity===row.quantity))?quote:undefined;
 const total=valid.reduce((sum,row)=>sum+row.quantity,0),tiers=confirmed?.quantity_price_tiers??product.quantity_price_tiers,scope=confirmed?.quantity_price_scope??product.quantity_price_scope??'product',minimum=generalQuantityMinimum(tiers,confirmed?.quantity_minimum_order??product.quantity_minimum_order);
 return valid.flatMap(selection=>{
  const sku=product.skus.find(s=>s.id===selection.options.sku);
  if(!sku||!sku.available||!Number.isInteger(selection.quantity)||selection.quantity<1||selection.quantity>(sku.stock??0))return [];
  const qualificationQuantity=generalQuantityScopeCount(valid,scope,sku.id);
  return [{sku_id:sku.id,product_id:product.id,business_id:product.business_id,merchant_name:product.merchant_name,title:product.title,sku_name:sku.name,quantity:selection.quantity,selected:true,currency:product.currency,price_minor:confirmed?.items.find(row=>row.sku_id===sku.id)?.unit_price_minor??generalQuantityUnitPrice(tiers,qualificationQuantity,sku.price_minor)??sku.price_minor,available:true,checkout_eligible:!sku.shared_stock&&qualificationQuantity>=minimum,quantity_price_tiers:tiers,quantity_price_scope:scope,quantity_minimum_order:minimum,product_selected_quantity:total,quantity_scope_quantity:qualificationQuantity,minimum_order_quantity:minimum,minimum_quantity_met:qualificationQuantity>=minimum}];
 });
}
