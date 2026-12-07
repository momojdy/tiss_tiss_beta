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

/** WT-TAOBAO-002, 44–49s: stable, non-overlapping batches of three local suggestions. */
export function communitySuggestionGroups(category:string, first:readonly string[]):string[][] {
  const specific:Record<string,string[]> = {
    Style:['How is the stitching?','Does the colour match the listing?','Is it comfortable to wear?'],
    Tech:['Is the setup straightforward?','How does it perform in daily use?','How sturdy is it?'],
    Pantry:['How fresh does it taste?','Is the portion size as expected?','How should it be stored?'],
    'Self-care':['How does it feel in use?','Is it easy to apply?','Is the packaging practical?'],
  };
  const pool=Array.from(new Set([...first,...(specific[category]??['Is the size as expected?','How does the finish look?','Are the details well made?']),'How is the packaging?','Would you recommend it?','Is it easy to use?','Is the quality consistent?','Is it a good gift?','What should I know before buying?','Does the colour match the photos?','How does it hold up over time?','What surprised you about it?']));
  return Array.from({length:Math.min(4,Math.floor(pool.length/3))},(_,i)=>pool.slice(i*3,i*3+3));
}
export function searchCommunityQuestions<T extends {question:string;answer:string}>(rows:readonly T[],query:string):T[] {
  const needle=query.trim().toLowerCase();
  return needle?rows.filter(row=>(row.question+' '+row.answer).toLowerCase().includes(needle)):[];
}
export const PERSONAL_REVIEW_TABS=['To review','Follow-up','Reviewed'] as const;
export const PERSONAL_REVIEW_EMPTY={
  'To review':'No orders awaiting review',
  'Follow-up':'No reviews awaiting a follow-up',
  'Reviewed':'No completed reviews yet',
} as const;
export const COMMUNITY_POLICY_SECTIONS = [
 ['Overview','Wantiss intends buyer questions to help people make informed decisions about products and services. Buyers and merchants should participate honestly and respectfully. This document is a design preview, not an effective policy.'],
 ['What we encourage','1. Respect different experiences, opinions and preferences.\n2. Share relevant, honest and useful shopping questions and firsthand experiences.\n3. Use helpful feedback and comments constructively.\n4. Report inappropriate or misleading answers.\n5. Protect yourself from scams and do not disclose private order or payment information.\n6. Recognize useful contributions without rewarding favourable opinions.'],
 ['What we discourage','1. Unrelated questions, answers or comments.\n2. Unsupported claims, especially health or safety claims.\n3. Exaggerated descriptions and manipulated product photos.\n4. Malicious attacks, harassment and unfair competition.\n5. Repeated or low-value promotional content.'],
 ['Prohibited content','1. Unlawful, fraudulent, threatening or discriminatory material.\n2. Sexual exploitation, harassment or harmful material.\n3. Personal data, impersonation and misleading commercial activity.\n4. Dangerous conduct, instructions for harm or illegal transactions.\n5. Content that endangers children, exploits minors or exposes their private information.'],
 ['Participation and moderation','Purchaser and merchant answers are distinguished. Merchant replies must not be presented as verified buyer experiences. Reporting, moderation and any appeal process require approved production rules. No real community action occurs in this preview.'],
] as const;
export const REVIEW_POLICY_SECTIONS = [
 ['Review principles','Reviews should reflect a genuine experience of the relevant product or service. Feedback should be lawful, objective and useful to other shoppers.'],
 ['Editing, deletion and follow-ups','The review centre is intended to show eligible orders, follow-up opportunities and published reviews. Editing, deletion, time limits and eligibility will be defined by the applicable Wantiss feature before production.'],
 ['Review content','Describe product quality, use, seller service or delivery where relevant. Do not publish unrelated advertising, personal attacks, copied material, misleading claims or inappropriate media.'],
 ['Privacy','Public reviews must not expose private order details, addresses or personal contact information. Review visibility and privacy controls require a separately approved production policy.'],
 ['Policy violations','Content may be subject to an independent moderation process under approved rules. Seller disagreement alone must not determine review visibility.'],
 ['Reporting','Use the review reporting action to flag inappropriate or misleading content. This preview does not submit a report or change any real review.'],
 ['Special cases','Rules and eligibility may differ across Wantiss features and markets. Final policies, effective dates and any exceptions must be approved before launch.'],
 ['Review rewards — preview information','The reference recording includes an optional rewards programme. Wantiss has not approved any review reward, payment, daily limit or eligibility period.'],
 ['Reward eligibility and integrity','If a reward programme is later approved, its benefits, limits, qualifying content, anti-abuse checks and effective period must be disclosed. Positive ratings must never be required for a reward. No reward can be earned in this design preview.'],
] as const;
