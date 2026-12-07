import type {PreviewReview} from './previewProductEnrichment';
import type {PreviewProduct} from './previewTypes';

/** WT-TAOBAO-001: pure local fixture model. No network or persistent storage. */
export type ReviewFacets = Record<string, string[]>;
type Facet = {key:string; label:string; values:readonly string[]};
const COMMON = 'common', RATING = 'rating';
export function reviewFacetGroups(product:PreviewProduct):Facet[] {
  return [{key:COMMON,label:'Common',values:['Photos / videos','Follow-up reviews']},
    {key:RATING,label:'Rating',values:['4 stars and above','3 stars and below']},
    ...product.options.filter(option=>option.values.length>0).map(option=>({key:'option:'+option.id,label:option.label,values:option.values}))];
}
export function reviewFollowUp(row:PreviewReview):string|undefined {
  return row.id==='r2'?'Still happy with this purchase after using it. I would buy it again.':undefined;
}
export function matchesFacet(row:PreviewReview,product:PreviewProduct,key:string,value:string):boolean {
  if(key===COMMON) return value==='Photos / videos'?row.photos.length>0:!!reviewFollowUp(row);
  if(key===RATING) return value==='4 stars and above'?row.stars>=4:row.stars<=3;
  const option=product.options.find(item=>'option:'+item.id===key);
  const index=Number(row.id.slice(1))-1;
  return !!option && option.values.length>0 && Number.isInteger(index) && index>=0 && option.values[index%option.values.length]===value;
}
export function applyReviewFacets(rows:readonly PreviewReview[],product:PreviewProduct,facets:ReviewFacets):PreviewReview[] {
  return rows.filter(row=>Object.entries(facets).every(([key,values])=>!values.length||
    (key===COMMON?values.every(value=>matchesFacet(row,product,key,value)):values.some(value=>matchesFacet(row,product,key,value)))));
}
