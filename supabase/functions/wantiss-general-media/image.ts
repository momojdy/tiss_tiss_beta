import jpeg from 'npm:jpeg-js@0.4.4';
import {decode as decodeWebP} from 'npm:@stacksjs/ts-webp@0.1.7';
export const MAX_BYTES=5*1024*1024;
export function supplierImageUrl(raw:string): URL {
 const u=new URL(raw);
 if(u.protocol!=='https:'||u.username||u.password||u.port||u.hash||
  !(/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.alicdn\.com$/.test(u.hostname))||
  !/\.(?:jpe?g|webp)(?:_[a-z0-9_.-]+)?$/i.test(u.pathname)) throw new Error('Unsupported source image');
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
 return encodeClean(decoded);
}
async function encodeClean(decoded:{width:number;height:number;data:Uint8Array}){
 const {width,height}=decoded;
 if(width<64||height<64||width>4096||height>4096||width*height>12000000)throw new Error('Image dimensions unsupported');
 const clean=new Uint8Array(jpeg.encode(decoded,85).data); // re-encode pixels only, discarding source metadata
 if(clean.length>MAX_BYTES)throw new Error('Image too large');
 const sha256=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',clean)),x=>x.toString(16).padStart(2,'0')).join('');
 return {clean,width,height,sha256};
}

// Limit allocations before decoding an untrusted static WebP. Do not flatten
// animations, accept partial containers or silently discard alpha channels.
export function webpDimensions(bytes:Uint8Array,largePortrait=false) {
 const invalid=()=>{throw new Error('Unsupported WebP');};
 if(bytes.length<25||bytes.length>MAX_BYTES)throw new Error('Invalid size');
 const dv=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 const tag=(i:number)=>String.fromCharCode(...bytes.subarray(i,i+4));
 if(tag(0)!=='RIFF'||tag(8)!=='WEBP'||dv.getUint32(4,true)+8!==bytes.length)invalid();
 let width=0,height=0,canvasW=0,canvasH=0;
 for(let i=12;i<bytes.length;){
  if(i+8>bytes.length)invalid();
  const type=tag(i),size=dv.getUint32(i+4,true),start=i+8;
  i=start+size+(size%2);
  if(i>bytes.length)invalid();
  if(type==='VP8X'){
   if(start!==20||size!==10||(bytes[start]&0x12))invalid();
   canvasW=1+(dv.getUint32(start+4,true)&0xffffff);
   canvasH=1+((dv.getUint32(start+6,true)>>>8)&0xffffff);
  }else if(type==='VP8 '){
   if(width||size<10||bytes[start]&1||bytes[start+3]!==157||bytes[start+4]!==1||bytes[start+5]!==42)invalid();
   width=dv.getUint16(start+6,true)&16383;
   height=dv.getUint16(start+8,true)&16383;
  }else if(type==='VP8L'){
   if(width||size<5||bytes[start]!==47)invalid();
   const bits=dv.getUint32(start+1,true);
   if(bits>>>28)invalid();
   width=1+(bits&16383);
   height=1+((bits>>>14)&16383);
  }else if(!['ICCP','EXIF','XMP '].includes(type))invalid();
  if(width&&(width<64||height<64||width>4096||height>4096||width*height>(largePortrait?6000000:5000000)))invalid();
 }
 if(!width||!height||(canvasW&&(canvasW!==width||canvasH!==height)))invalid();
 return {width,height};
}
// For the isolated high-resolution path, average each 2x2 block in place
// before JPEG encoding. Include odd final rows and columns without padding.
export function halfSizeOpaqueRgba(data:Uint8Array,width:number,height:number){
 const w=Math.ceil(width/2),h=Math.ceil(height/2);
 let out=0;
 for(let y=0;y<height;y+=2){
  const nextRow=y+1<height?width*4:0;
  for(let x=0;x<width;x+=2){
   const p=(y*width+x)*4,q=x+1<width?p+4:p;
   for(let c=0;c<3;c++){
    data[out++]=(data[p+c]+data[q+c]+data[p+c+nextRow]+data[q+c+nextRow]+2)>>2;
   }
   data[out++]=255;
  }
 }
 return {width:w,height:h,data:data.subarray(0,out)};
}
export async function cleanSupplierPhoto(bytes:Uint8Array,largePortrait=false) {
 if(bytes[0]===255)return cleanJpeg(bytes);
 const size=webpDimensions(bytes,largePortrait);
 const decoded=decodeWebP(bytes);
 if(decoded.width!==size.width||decoded.height!==size.height||decoded.data.length!==size.width*size.height*4)
  throw new Error('Invalid decoded dimensions');
 if(largePortrait&&size.width*size.height>5000000)
  return encodeClean(halfSizeOpaqueRgba(decoded.data,size.width,size.height));
 return encodeClean(decoded);
}
