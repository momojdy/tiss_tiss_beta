import { halfSizeOpaqueRgba, webpDimensions } from './image.ts';

// Header only. Exercise the preflight without allocating a pixel buffer.
function frame(width:number,height:number){
 const bytes=new Uint8Array(30);
 const view=new DataView(bytes.buffer);
 bytes.set(new TextEncoder().encode('RIFF'),0);
 view.setUint32(4,22,true);
 bytes.set(new TextEncoder().encode('WEBPVP8 '),8);
 view.setUint32(16,10,true);
 bytes.set([157,1,42],23);
 view.setUint16(26,width,true);
 view.setUint16(28,height,true);
 return bytes;
}

function mustReject(bytes:Uint8Array,large=false){
 try{webpDimensions(bytes,large);}catch{return;}
 throw Error('Invalid or oversized frame accepted');
}

Deno.test('Single-photo budget covers a supplier portrait without lifting batch limits',()=>{
 const portrait=frame(1999,2665);
 mustReject(portrait);
 const size=webpDimensions(portrait,true);
 if(size.width!==1999||size.height!==2665)throw Error('Wrong dimensions');
 mustReject(frame(2001,3000),true);
 mustReject(frame(4097,100),true);
 mustReject(frame(10,100),true);
 mustReject(portrait.slice(0,28),true);
 const malformed=frame(100,100);
 malformed[23]=0;
 mustReject(malformed,true);
});

Deno.test('Opaque half-size averaging preserves odd edges and color channels',()=>{
 const bytes=new Uint8Array([0,2,4,6,8,10,12,14,16].flatMap(n=>[n,10+n,20+n,255]));
 const reduced=halfSizeOpaqueRgba(bytes,3,3);
 if(reduced.width!==2||reduced.height!==2||reduced.data.join()!=='4,14,24,255,7,17,27,255,13,23,33,255,16,26,36,255')
  throw Error('Wrong RGB averages');
});
