// Persist a verified catalogue reference, never a short-lived media URL or a client price.
export const GENERAL_INQUIRY_PREFIX='[wantiss-general-inquiry-v1]';
export type GeneralInquiry={product_id:string;market_id:string;title:string;currency:string;price_minor:number};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export function decodeGeneralInquiry(body:string):GeneralInquiry|null{
 if(!body.startsWith(GENERAL_INQUIRY_PREFIX))return null;
 try{
  const value=JSON.parse(body.slice(GENERAL_INQUIRY_PREFIX.length));
  if(!value||typeof value.product_id!=='string'||!uuid.test(value.product_id)||typeof value.market_id!=='string'||!uuid.test(value.market_id)||
   typeof value.title!=='string'||!value.title.trim()||!['USD','HTG','DOP','PHP','CAD'].includes(value.currency)||
   !Number.isSafeInteger(value.price_minor)||value.price_minor<0)return null;
  return {product_id:value.product_id,market_id:value.market_id,title:value.title,currency:value.currency,price_minor:value.price_minor};
 }catch{return null;}
}
export const generalInquiryPreview=(body:string)=>{
 if(body.startsWith('[wantiss-voice-v1]'))return 'Voice message';
 const item=decodeGeneralInquiry(body);
 return item?'Product inquiry: '+item.title:body.startsWith(GENERAL_INQUIRY_PREFIX)?'Product inquiry unavailable':body;
};
