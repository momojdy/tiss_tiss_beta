import type {GeneralProduct} from './generalCommerce';

export type VisualSort='match'|'sales'|'priceLow'|'priceHigh';
export type VisualFilters={query:string;category:string|null;sort:VisualSort};
export const DEFAULT_VISUAL_FILTERS:VisualFilters={query:'',category:null,sort:'match'};

const normalize=(value:string)=>value.normalize('NFKD').replace(/\p{M}/gu,'').toLocaleLowerCase().trim();
export function visualCategories(products:readonly GeneralProduct[]){
 const found=new Map<string,string>();
 for(const product of products)if(product.category.trim())found.set(product.category,product.display_category?.trim()||product.category);
 return [...found].map(([id,label])=>({id,label}));
}
/** Refine only the server-returned visual candidates; never introduce text-only matches.
 * Preserve relevance as a tie break and never compare prices across different currencies. */
export function filterVisualProducts(products:readonly GeneralProduct[],filters:VisualFilters){
 const terms=normalize(filters.query).split(/\s+/).filter(Boolean);
 const rows=products.filter(product=>{
  if(filters.category!==null&&product.category!==filters.category)return false;
  const haystack=normalize([product.title,product.source_title,product.description,product.display_category,product.category,product.merchant_name].filter(Boolean).join(' '));
  return terms.every(term=>haystack.includes(term));
 });
 const ranked=rows.map((product,index)=>({product,index}));
 if(filters.sort==='sales')ranked.sort((a,b)=>(b.product.delivered_units??0)-(a.product.delivered_units??0)||a.index-b.index);
 if(filters.sort==='priceLow'||filters.sort==='priceHigh'){
  const direction=filters.sort==='priceLow'?1:-1;
  // Keep separate groups in first-match order; compare minor units only within each currency.
  const currencies=[...new Set(rows.map(row=>row.currency))];
  ranked.sort((a,b)=>currencies.indexOf(a.product.currency)-currencies.indexOf(b.product.currency)||
   direction*(a.product.price_minor-b.product.price_minor)||a.index-b.index);
 }
 return ranked.map(row=>row.product);
}
