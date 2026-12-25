import type {GeneralProduct} from './generalCommerce';
import {buildGeneralVariantGroups} from './generalVariantOptions';

const normalize=(value:string)=>value.normalize('NFKC').trim().replace(/\s+/g,' ');
const marketing=/\b(?:original authentic|authentic|genuine|original|high[- ]end|light luxury|luxury|niche(?: design)?|trendy|fashionable|new model|\d{4} new)\b/gi;

/** Merchant-authored short category titles can be complemented by the recorded
 * first description line. Never manufacture a name, color, material or claim. */
export function generalCardTitle(product:Pick<GeneralProduct,'title'|'description'>):string{
 const title=normalize(product.title);
 if(!title||title.length>36||title.split(' ').length>5||typeof product.description!=='string')return title;
 const first=normalize(product.description.split(/\r?\n/)[0]??'');
 if(first.length<=title.length+8||first.length>250||/[<>]/.test(first)||/^(?:options?|minimum order|shipping|description)\s*:/i.test(first))return title;
 if(!first.toLocaleLowerCase().includes(title.toLocaleLowerCase()))return title;
 const cleaned=normalize(first.replace(marketing,' ').replace(/\s+,/g,',').replace(/^[,;: -]+|[,;: -]+$/g,''));
 return cleaned.length>title.length?cleaned:title;
}

export function generalCardFacts(product:Pick<GeneralProduct,'skus'>){
 const available=(product.skus??[]).filter(sku=>sku.available);
 const groups=buildGeneralVariantGroups(available.map(sku=>({id:sku.id,name:sku.name,stock:sku.stock??(sku.available?1:0),available:sku.available,priceMinor:sku.price_minor,optionValues:sku.option_values,displayOptionValues:sku.display_option_values,displayName:sku.display_name})));
 const appearance=groups.find(group=>group.id==='appearance');
 const primary=appearance??groups[0];
 const optionLabels=(primary?.choices??[]).map(c=>normalize(c.displayLabel??c.label)).filter(name=>name&&!/^(?:default(?: variant)?|one size|standard)$/i.test(name));
 const colors=appearance?.choices.map(c=>normalize(c.displayLabel??c.label))??[...new Set(available.flatMap(sku=>Object.entries(sku.display_option_values??sku.option_values??{}).filter(([key])=>/^(?:colou?r|颜色|couleur|kleur|koulè)$/i.test(key.trim())).map(([,value])=>normalize(value))))];
 return {inStock:available.length>0,availableOptions:optionLabels.length,colors,optionLabels};
}

export type GeneralCardEngagement={kind:'sold'|'saved'|'views';count:number};
export function generalCardEngagement(product:Pick<GeneralProduct,'delivered_units'|'saved_count'|'view_count'>):GeneralCardEngagement|undefined{
 const count=(value:unknown):value is number=>typeof value==='number'&&Number.isSafeInteger(value)&&value>=0;
 if(count(product.delivered_units)&&product.delivered_units>0)return {kind:'sold',count:product.delivered_units};
 if(product.delivered_units!==0)return undefined;
 if(count(product.saved_count)&&product.saved_count>0)return {kind:'saved',count:product.saved_count};
 if(product.saved_count!==0)return undefined;
 if(count(product.view_count))return {kind:'views',count:product.view_count};
 return undefined;
}
