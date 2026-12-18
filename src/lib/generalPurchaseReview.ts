import type {GeneralCartItem,GeneralProduct} from './generalCommerce';
import type {PreviewSelection} from '../screens/Main/home/discovery/previewTypes';
import type {GeneralOptionSku} from './generalVariantOptions';

export type GeneralPreparedReview={selections:readonly PreviewSelection[];addons:readonly GeneralCartItem[];note:string};
export type GeneralReviewAddon={item:GeneralCartItem;product:import('../screens/Main/home/discovery/previewTypes').PreviewProduct};

export function generalReviewSubtotal(
 selections:readonly PreviewSelection[],
 variants:readonly (GeneralOptionSku & {regularMinor?:number|null})[],
 field:'regularMinor'|'priceMinor',
){
 return selections.reduce((total,selection)=>{
  const variant=variants.find(row=>row.id===selection.options.sku);
  return total+(variant?.[field]??0)*selection.quantity;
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
export function generalReviewRows(product:GeneralProduct,selections:readonly PreviewSelection[]):GeneralCartItem[]{
 return selections.flatMap(selection=>{
  const sku=product.skus.find(s=>s.id===selection.options.sku);
  if(!sku||!sku.available||!Number.isInteger(selection.quantity)||selection.quantity<1||selection.quantity>(sku.stock??0))return [];
  return [{sku_id:sku.id,product_id:product.id,business_id:product.business_id,merchant_name:product.merchant_name,title:product.title,sku_name:sku.name,quantity:selection.quantity,selected:true,currency:product.currency,price_minor:sku.price_minor,available:true,checkout_eligible:!sku.shared_stock}];
 });
}
