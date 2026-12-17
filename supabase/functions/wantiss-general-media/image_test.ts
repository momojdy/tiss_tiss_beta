import jpeg from 'npm:jpeg-js@0.4.4';
import {cleanJpeg,supplierImageUrl,readLimited} from './image.ts';
Deno.test('safe JPEG decode, re-encode and digest',async()=>{
 const data=new Uint8Array(100*100*4);data.fill(255);
 const raw=new Uint8Array(jpeg.encode({data,width:100,height:100},90).data);
 const result=await cleanJpeg(raw);
 if(result.width!==100||result.height!==100||!(/^[a-f0-9]{64}$/.test(result.sha256)))throw new Error('Invalid output');
});
Deno.test('reject non-JPEG, tiny JPEG and disallowed source hosts',async()=>{
 for(const raw of [new Uint8Array([1,2,3,4]),new Uint8Array(jpeg.encode({data:new Uint8Array(16*16*4),width:16,height:16},90).data)]){
  let rejected=false;try{await cleanJpeg(raw);}catch{rejected=true;}if(!rejected)throw new Error('Unsafe image accepted');
 }
 for(const url of ['https://evil.example/a.jpg','http://img.alicdn.com/a.jpg','https://img.alicdn.com.evil.example/a.jpg','https://a@img.alicdn.com/a.jpg','https://img.alicdn.com/a.svg']){
  let rejected=false;try{supplierImageUrl(url);}catch{rejected=true;}if(!rejected)throw new Error('Unsafe URL accepted');
 }
 if(supplierImageUrl('https://img.alicdn.com/a.jpg').hostname!=='img.alicdn.com')throw new Error('CDN rejected');
});
Deno.test('bounded stream rejects too-large body',async()=>{
 const stream=new ReadableStream({start(c){c.enqueue(new Uint8Array(5));c.close();}});
 let rejected=false;try{await readLimited(stream,4);}catch{rejected=true;}if(!rejected)throw new Error('Too-large response accepted');
});
