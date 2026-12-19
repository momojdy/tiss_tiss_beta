import type {GeneralProduct} from './generalCommerce';
/** Refresh display text only. An in-flight checkout/selection must retain the canonical row, prices, stock, and SKU IDs. */
export function mergeGeneralLocalizedDisplay(current:GeneralProduct,fresh?:GeneralProduct):GeneralProduct{
 if(!fresh||current.id!==fresh.id||current.business_id!==fresh.business_id)return current;
 const skus=new Map(fresh.skus.map(s=>[s.id,s]));
 return {...current,title:fresh.title,description:fresh.description,source_title:fresh.source_title,source_description:fresh.source_description,display_locale:fresh.display_locale,display_category:fresh.display_category,
 skus:current.skus.map(s=>{const next=skus.get(s.id);return next?{...s,display_name:next.display_name,display_option_values:next.display_option_values}:s;})};
}
