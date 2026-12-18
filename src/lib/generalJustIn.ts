import type {GeneralProduct} from './generalCommerce';

export const GENERAL_JUST_IN_MS=14*24*60*60*1000;
/** The server supplies the first publication, never the potentially renewed publication date. */
export function generalJustInUntil(product:Pick<GeneralProduct,'first_published_at'|'is_new'>):number|null{
 if(!product.is_new||!product.first_published_at)return null;
 const first=Date.parse(product.first_published_at);
 return Number.isFinite(first)?first+GENERAL_JUST_IN_MS:null;
}
export function isGeneralJustIn(product:Pick<GeneralProduct,'first_published_at'|'is_new'>,now=Date.now()):boolean{
 const until=generalJustInUntil(product);
 return until!==null&&now>=until-GENERAL_JUST_IN_MS&&now<until;
}
