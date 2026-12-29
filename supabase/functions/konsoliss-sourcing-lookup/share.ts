import {parseSupplierLink,type Source} from './contract.ts';

// Only request a reconstructed marketplace short code, without tracking parameters,
// cookies or credentials. Never follow a redirect or fetch the destination page.
const routes=new Map([
 ['m.tb.cn',/^\/h\.[a-zA-Z0-9_-]{4,64}$/],
 ['qr.1688.com',/^\/s\/[a-zA-Z0-9_-]{4,64}$/],
]);
export async function resolveShare(raw:string,request:typeof fetch=fetch):Promise<Source>{
 try{return parseSupplierLink(raw);}
 catch(error){
  if(!(error instanceof Error)||error.message!=='EXPAND_SHARE_LINK')throw error;
 }
 const url=new URL(raw.match(/https?:\/\/[^\s<>"'，。！；）】]+/i)![0]);
 if(!routes.get(url.hostname)?.test(url.pathname))throw Error('UNSUPPORTED_LINK');
 const res=await request('https://'+url.hostname+url.pathname,{
  redirect:'manual',credentials:'omit',signal:AbortSignal.timeout(4000)
 });
 await res.body?.cancel();
 const location=res.headers.get('location');
 if(![301,302,303,307,308].includes(res.status)||!location||!/^https:\/\/[^\s<>"']+$/i.test(location))throw Error('UNSUPPORTED_LINK');
 const result=parseSupplierLink(location);
 if(result.platform!==(url.hostname==='m.tb.cn'?'taobao':'1688'))throw Error('UNSUPPORTED_LINK');
 return result;
}
