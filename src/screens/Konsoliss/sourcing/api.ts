import {chatHistory,watchChat} from '../chatHistory';
import {supabase} from '../../../lib/supabase';
import {getGeneralCoverBatch,type GeneralProduct} from '../../../lib/generalCommerce';
import * as ImagePicker from 'expo-image-picker';
import {decode} from 'base64-arraybuffer';
import {REQUEST_PAGE_SIZE,freshKey,publishedRecommendation,referenceAvailable,type SourcingApi,type Item,type Request,type Offer,type Message,type Payment,type Pricing,type Finding,type SupplierChange,type RefundReview,type ParcelLink,type LookupResult,type Recommendation,type RecommendationMarket} from './model';

const bucket='konsoliss-sourcing-references';
async function user(account?:string|null){const {data,error}=await supabase.auth.getUser();if(error||!data.user||!account||data.user.id!==account)throw Error('Authentication required');return data.user.id;}
async function checked<T>(result:{data:T|null;error:unknown}):Promise<T>{if(result.error||result.data==null)throw Error('Sourcing request unavailable');return result.data;}
async function storePhoto(uid:string,item:Item){
 const {photo,...rest}=item;
 if(!photo)return rest;
 const path=uid+'/'+photo.key+'.jpg';
 const bytes=decode(photo.base64);
 if(bytes.byteLength>3145728)throw Error('Reference photo exceeds 3 MB');
 const uploaded=await supabase.storage.from(bucket).upload(path,bytes,{contentType:'image/jpeg',upsert:false});
 if(uploaded.error){const existing=await supabase.storage.from(bucket).createSignedUrl(path,30);if(existing.error||!existing.data?.signedUrl)throw Error('Reference photo upload could not be confirmed');}
 return {...rest,photo_path:path};
}
export const sourcingApi:SourcingApi={
 watch:(id,refresh)=>watchChat(supabase,'sourcing',id,refresh),
 async markets(account){await user(account);const rows=await checked(await supabase.rpc('wantiss_general_markets')) as RecommendationMarket[];return rows.filter(x=>typeof x.id==='string'&&typeof x.name==='string');},
 async recommendations(marketId,query,account){
  const uid=await user(account);
  const rows=await checked(await supabase.rpc('wantiss_general_discover',{p_market_id:marketId,p_query:query.trim().slice(0,200)||null,p_recent:false,p_offset:0,p_limit:24})) as GeneralProduct[];
  // Parent listings only. The existing buyer-visible market RPC and signed cover API enforce the same access as General.
  // No private supplier URL, imported cost, guessed SKU or draft is returned to Sourcing+.
  const products=rows.filter(r=>Number.isSafeInteger(r.price_minor)&&r.price_minor>0&&r.skus?.some(referenceAvailable)).slice(0,24);
  if(!products.length)return [];
  const covers=await getGeneralCoverBatch(marketId,products.map(p=>p.id));
  if(await user(account)!==uid)throw Error('Session changed');
  return products.flatMap((p):Recommendation[]=>{const cover=covers[p.id];const url=cover?.url;if(typeof url!=='string'||!url.startsWith('https://'))return [];return [publishedRecommendation(p,url)];});
 },
 async list(account,offset=0,kind='all'){
  const uid=await user(account);
  if(!Number.isSafeInteger(offset)||offset<0)throw Error('Invalid request offset');
  let query=supabase.from('konsoliss_sourcing_requests').select('*').eq('customer_id',uid);
  if(kind!=='all')query=query.eq('kind',kind);
  const rows=await checked(await query.order('created_at',{ascending:false}).order('id',{ascending:false}).range(offset,offset+REQUEST_PAGE_SIZE)) as Request[];
  if(await user(account)!==uid||rows.some(row=>row.customer_id!==uid))throw Error('Session changed');
  return rows;
 },
 async detail(id,account,pages=1){const uid=await user(account);const request=await checked(await supabase.from('konsoliss_sourcing_requests').select('*').eq('id',id).eq('customer_id',uid).single()) as Request;
  const [offers,messages,payment,pricing,findings,changes,refunds,parcels]=await Promise.all([supabase.from('konsoliss_sourcing_offers').select('*').eq('request_id',id).order('created_at',{ascending:false}),chatHistory(supabase,'sourcing',id,'id,sender_kind,body,created_at,read_at,recalled_at,reply_to_id',pages),supabase.from('konsoliss_sourcing_payments').select('*').eq('request_id',id).maybeSingle(),supabase.from('konsoliss_sourcing_pricing').select('*').eq('id',true).single(),supabase.from('konsoliss_sourcing_findings').select('*').eq('request_id',id).eq('status','published').order('created_at'),supabase.from('konsoliss_sourcing_changes').select('*').eq('request_id',id).order('created_at',{ascending:false}),supabase.from('konsoliss_sourcing_refund_reviews').select('*').eq('request_id',id).order('created_at',{ascending:false}),supabase.from('konsoliss_sourcing_parcel_links').select('piece_id,request_id,created_at').eq('request_id',id)]);
  const photos:Record<string,string>={};await Promise.all(request.items.map(async i=>{if(i.photo_path){const r=await supabase.storage.from(bucket).createSignedUrl(i.photo_path,300);if(r.data?.signedUrl)photos[i.photo_path]=r.data.signedUrl;}}));
  if(payment.error||pricing.error)throw Error('Payment status unavailable');
  if(request.id!==id||await user(account)!==uid)throw Error('Sourcing request unavailable');
  return {older:messages.more,request,payment:payment.data as Payment|null,pricing:pricing.data as Pricing,offers:await checked(offers) as Offer[],messages:(await checked(messages) as Message[]).reverse(),findings:await checked(findings) as Finding[],changes:await checked(changes) as SupplierChange[],refunds:await checked(refunds) as RefundReview[],parcels:await checked(parcels) as ParcelLink[],photos};
 },
 async submit(key,kind,items,destination,notes,account,delivery){const uid=await user(account);const normalized=await Promise.all(items.map(item=>storePhoto(uid,item)));if(await user(account)!==uid)throw Error('Session changed');return await checked(await supabase.rpc('konsoliss_sourcing_submit_v2',{p_key:key,p_kind:kind,p_items:normalized,p_destination:destination,p_notes:notes,p_delivery_mode:delivery?.mode??'konsoliss',p_external:delivery?.address??null})) as Request;},
 async chatAction(id,action,ids,account){
  await user(account);
  await checked(await supabase.rpc('konsoliss_chat_action',{p_kind:'sourcing',p_thread:id,p_action:action,p_ids:ids}));
  await user(account);
 },
 async message(id,key,body,account,replyTo){
  await user(account);
  const payload={p_request:id,p_key:key,p_body:body};
  await checked(replyTo?await supabase.rpc('konsoliss_quoted_message',{...payload,p_reply:replyTo}):await supabase.rpc('konsoliss_sourcing_message',payload));
  await user(account);
 },
 async transition(id,revision,action,offer,account){await user(account);await checked(await supabase.rpc('konsoliss_sourcing_transition',{p_request:id,p_revision:revision,p_action:action,p_offer:offer,p_note:null}));},
 async requestRefund(id,revision,reason,account){await user(account);await checked(await supabase.rpc('konsoliss_sourcing_request_refund',{p_request:id,p_revision:revision,p_reason:reason}));},
 async decideChange(id,revision,change,action,account){await user(account);await checked(await supabase.rpc('konsoliss_sourcing_decide_change',{p_request:id,p_revision:revision,p_change:change,p_action:action}));},
 async videoUrl(request,finding,account){await user(account);const result=await checked(await supabase.functions.invoke('konsoliss-sourcing-media',{body:{request,finding}})) as {url:string};if(typeof result.url!=='string'||!/^https:\/\//.test(result.url))throw Error('Video unavailable');return result.url;},
 async lookup(link,account){await user(account);try{return await checked(await supabase.functions.invoke('konsoliss-sourcing-lookup',{body:{link}})) as LookupResult;}catch{return {status:'manual'};}},
 async pickPhoto(){const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],base64:true,quality:.55,allowsMultipleSelection:false});if(result.canceled)return null;const asset=result.assets[0];if(!asset?.base64||asset.base64.length>4*1024*1024)throw Error('Select a smaller photo');return {uri:asset.uri,base64:asset.base64,key:freshKey()};}
};

