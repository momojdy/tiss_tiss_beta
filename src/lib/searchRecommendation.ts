import {supabase} from './supabase';
import type {GuideLocale} from './shoppingGuideContent';

export const SEARCH_REASONS=['satisfied','irrelevant','wrong_category','price','variety','unavailable','other'] as const;
export type SearchFeedbackReason=typeof SEARCH_REASONS[number];
export const validSearchSession=(value:unknown):value is string=>typeof value==='string'&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
async function bounded<T>(run:(signal:AbortSignal)=>PromiseLike<T>):Promise<T>{
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),6500);
 try{return await run(controller.signal);}finally{clearTimeout(timer);}
}
export async function submitSearchRecommendationFeedback(marketId:string,sessionId:string,operationId:string,rating:number,reason:SearchFeedbackReason,helpful?:boolean){
 const {data,error}=await bounded(signal=>supabase.rpc('wantiss_search_submit_feedback',{p_market_id:marketId,p_session_id:sessionId,p_operation_id:operationId,p_rating:rating,p_reason:reason,p_helpful:helpful??null}).abortSignal(signal));
 if(error||data!==true)throw error??Error('FEEDBACK_UNCONFIRMED');
}
export async function searchPersonalization(marketId:string,action:'get'|'enable'|'disable'|'reset'='get'){
 const {data,error}=await bounded(signal=>supabase.rpc('wantiss_search_personalization',{p_market_id:marketId,p_action:action}).abortSignal(signal));
 if(error||typeof data!=='boolean')throw error??Error('PERSONALIZATION_UNCONFIRMED');
 return data;
}
export async function recordSearchActivity(marketId:string,sessionId:string,ids:readonly string[],clicked=false){
 const unique=[...new Set(ids)].filter(validSearchSession).slice(0,30);
 if(!unique.length||!validSearchSession(sessionId))return;
 const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),5000);
 try{
  const {error}=await supabase.rpc('wantiss_search_activity',{p_market_id:marketId,p_session_id:sessionId,p_product_ids:unique,p_clicked:clicked}).abortSignal(controller.signal);
  if(error)throw error;
 }finally{clearTimeout(timer);}
}
const en={reason:'What did you think of the results?',satisfied:'Good results',irrelevant:'Irrelevant results',wrong_category:'Wrong category',price:'Too expensive',variety:'Not enough variety',unavailable:'Unavailable items',other:'Other',personalization:'Personalized search',reset:'Reset search preferences',resetConfirm:'Clear your search preferences?',cancel:'Cancel',already:'You already rated these results.',privacy:'Search preferences'};
const translations:Record<GuideLocale,typeof en>={
 en,
 fr:{reason:'Que pensez-vous des résultats ?',satisfied:'Bons résultats',irrelevant:'Résultats non pertinents',wrong_category:'Mauvaise catégorie',price:'Trop cher',variety:'Manque de variété',unavailable:'Articles indisponibles',other:'Autre',personalization:'Recherche personnalisée',reset:'Réinitialiser les préférences',resetConfirm:'Effacer vos préférences de recherche ?',cancel:'Annuler',already:'Vous avez déjà évalué ces résultats.',privacy:'Préférences de recherche'},
 ht:{reason:'Kisa ou panse de rezilta yo?',satisfied:'Bon rezilta',irrelevant:'Rezilta pa koresponn',wrong_category:'Move kategori',price:'Twò chè',variety:'Pa gen ase varyete',unavailable:'Atik pa disponib',other:'Lòt',personalization:'Rechèch pèsonalize',reset:'Reyajiste preferans rechèch',resetConfirm:'Efase preferans rechèch ou yo?',cancel:'Anile',already:'Ou deja evalye rezilta sa yo.',privacy:'Preferans rechèch'},
 es:{reason:'¿Qué te parecieron los resultados?',satisfied:'Buenos resultados',irrelevant:'Resultados irrelevantes',wrong_category:'Categoría incorrecta',price:'Demasiado caro',variety:'Poca variedad',unavailable:'Artículos no disponibles',other:'Otro',personalization:'Búsqueda personalizada',reset:'Restablecer preferencias',resetConfirm:'¿Borrar tus preferencias de búsqueda?',cancel:'Cancelar',already:'Ya valoraste estos resultados.',privacy:'Preferencias de búsqueda'},
 'zh-Hans':{reason:'您觉得搜索结果如何？',satisfied:'结果不错',irrelevant:'结果不相关',wrong_category:'类别不符',price:'价格太高',variety:'选择太少',unavailable:'商品无货',other:'其他',personalization:'个性化搜索',reset:'重置搜索偏好',resetConfirm:'清除您的搜索偏好？',cancel:'取消',already:'您已评价过这些结果。',privacy:'搜索偏好'}
};
export const searchRecommendationCopy=(locale:GuideLocale)=>translations[locale]??en;
