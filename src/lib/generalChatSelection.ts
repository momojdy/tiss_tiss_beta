import type {GeneralProduct} from './generalCommerce';
import type {PreviewSelection} from '../screens/Main/home/discovery/previewTypes';

// A chat choice is a local selection only; it never writes inventory or cart state.
export function initialGeneralChatSelection(product:GeneralProduct,previous?:PreviewSelection):PreviewSelection{
 const sku=previous?product.skus.find(row=>row.id===previous.options.sku&&row.available&&(row.stock??0)>0):product.skus.find(row=>row.available&&(row.stock??0)>0);
 return {options:{sku:sku?.id??''},quantity:sku?Math.max(1,Math.min(sku.stock??0,Math.trunc(Number.isFinite(previous?.quantity)?previous!.quantity:1))):1,mediaIndex:0};
}
export function canKeepGeneralChatSelection(product:GeneralProduct,selection:PreviewSelection):boolean{
 const sku=product.skus.find(row=>row.id===selection.options.sku);
 return !!sku?.available&&Number.isInteger(selection.quantity)&&selection.quantity>0&&selection.quantity<=(sku.stock??0);
}
export const generalChatSelectionKey=(marketId:string,productId:string)=>marketId+':'+productId;
