import jpeg from 'npm:jpeg-js@0.4.4';
import {fingerprintPixels} from './fingerprint.ts';
import type {SupabaseClient} from 'npm:@supabase/supabase-js@2.117.2';
export type Media={id:string;path:string;sha256:string;indexed?:boolean;lease_id?:string};
export function jpegFingerprint(bytes:Uint8Array,query=false){
 if(bytes.length<4||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255||bytes.length>(query?512*1024:5*1024*1024))throw Error('MEDIA');
 const pixels=jpeg.decode(bytes,{useTArray:true,maxResolutionInMP:query?1:12,maxMemoryUsageInMB:query?20:90});
 if(pixels.width<32||pixels.height<32)throw Error('MEDIA_DIMENSIONS');
 return fingerprintPixels(pixels.data,pixels.width,pixels.height);
}
export async function indexMedia(db:SupabaseClient,m:Media){
 if(m.indexed)return;
 const download=await db.storage.from('wantiss-general-draft-media').download(m.path);
 if(download.error||!download.data||download.data.size>5*1024*1024)throw Error('MEDIA');
 const bytes=new Uint8Array(await download.data.arrayBuffer());
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
 if(sha!==m.sha256)throw Error('MEDIA_CHANGED');
 const f=jpegFingerprint(bytes);
 const stored=await db.rpc('wantiss_general_visual_index',{p_media_id:m.id,p_sha256:m.sha256,p_fingerprint:f.fingerprint,p_red:f.red,p_green:f.green,p_blue:f.blue});
 if(stored.error||stored.data!==true)throw Error('INDEX');
}
