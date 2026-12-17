import jpeg from 'npm:jpeg-js@0.4.4';
export const MAX_BYTES=5*1024*1024;
export function supplierImageUrl(raw:string): URL {
 const u=new URL(raw);
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||
  !(/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.alicdn\.com$/.test(u.hostname))||
  !/\.(?:jpe?g)(?:_[a-z0-9_.-]+)?$/i.test(u.pathname)) throw new Error('Unsupported source image');
 return u;
}
export async function readLimited(body:ReadableStream<Uint8Array>|null,limit:number):Promise<Uint8Array>{
 if(!body)throw new Error('Empty response');
 const reader=body.getReader();const chunks:Uint8Array[]=[];let size=0;
 try { while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>limit)throw new Error('Image too large');chunks.push(value);} }
 finally { await reader.cancel().catch(()=>{});reader.releaseLock(); }
 const bytes=new Uint8Array(size);let p=0;for(const chunk of chunks){bytes.set(chunk,p);p+=chunk.length;}return bytes;
}
export async function cleanJpeg(bytes:Uint8Array){
 if(bytes.length<4||bytes.length>MAX_BYTES||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255) throw new Error('JPEG required');
 const decoded=jpeg.decode(bytes,{useTArray:true,maxResolutionInMP:12,maxMemoryUsageInMB:90});
 const {width,height}=decoded;
 if(width<64||height<64||width>4096||height>4096||width*height>12000000)throw new Error('Image dimensions unsupported');
 const clean=new Uint8Array(jpeg.encode(decoded,85).data); // re-encode pixels only, discarding source metadata
 if(clean.length>MAX_BYTES)throw new Error('Image too large');
 const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',clean)),x=>x.toString(16).padStart(2,'0')).join('');
 return {clean,width,height,sha256};
}
