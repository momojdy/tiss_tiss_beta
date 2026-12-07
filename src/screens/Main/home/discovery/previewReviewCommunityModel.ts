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
  if(key===COMMON) return value==='Photos / videos'?row.photos.length>0:value==='Follow-up reviews'&&!!reviewFollowUp(row);
  if(key===RATING) return value==='4 stars and above'?row.stars>=4:value==='3 stars and below'&&row.stars<=3;
  const option=product.options.find(item=>'option:'+item.id===key);
  const index=Number(row.id.slice(1))-1;
  return !!option && option.values.length>0 && Number.isInteger(index) && index>=0 && option.values[index%option.values.length]===value;
}
export function applyReviewFacets(rows:readonly PreviewReview[],product:PreviewProduct,facets:ReviewFacets):PreviewReview[] {
  return rows.filter(row=>Object.entries(facets).every(([key,values])=>!values.length||
    (key===COMMON?values.every(value=>matchesFacet(row,product,key,value)):values.some(value=>matchesFacet(row,product,key,value)))));
}

/** Quick filters and advanced selections use the same facet definitions. */
export function quickReviewFacet(value:string):[string,string]|null {
  if(value==='With photos') return [COMMON,'Photos / videos'];
  if(value==='Follow-up reviews') return [COMMON,'Follow-up reviews'];
  if(value==='Positive') return [RATING,'4 stars and above'];
  if(value==='Mixed') return [RATING,'3 stars and below'];
  return null;
}
export function toggleQuickReviewFacet(current:ReviewFacets,value:string):ReviewFacets {
  if(value==='All') return {};
  const facet=quickReviewFacet(value);
  if(!facet) return {...current,[RATING]:[]};
  const [key,option]=facet;
  const selected=current[key]??[];
  return {...current,[key]:selected.includes(option)?selected.filter(item=>item!==option):key===RATING?[option]:[...selected,option]};
}
export function quickReviewSelected(current:ReviewFacets,exactRating:string,value:string):boolean {
  if(value==='All') return exactRating==='All'&&!Object.values(current).some(values=>values.length>0);
  const facet=quickReviewFacet(value);
  return facet?(current[facet[0]]??[]).includes(facet[1]):exactRating===value;
}
