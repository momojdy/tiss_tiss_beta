import { decode } from 'jpeg-js';
import { decode as decodeBase64 } from 'base64-arraybuffer';
import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import { decodeHomeSearch } from './homeSearch';
import { discoveryFailure, readGoodiesContext } from './homeGoodiesDiscovery';
import { goodiesDiscoveryRpc } from './goodiesDiscoveryRpc';

export type ListingLookup={mode:'qr'|'barcode'|'image';value:string};
const listingQr=/^https:\/\/wantiss\.app\/listing\/([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

export function parseListingScan(type:string,raw:string):ListingLookup|null {
  if(typeof raw!=='string'||raw.length>128)return null;
  if(type==='qr'){
    const match=listingQr.exec(raw);
    return match?{mode:'qr',value:match[1]}:null;
  }
  return /^[A-Za-z0-9._-]{3,64}$/.test(raw)?{mode:'barcode',value:raw}:null;
}

/** Photos stay on the device. Wantiss receives only a 64-bit visual signature. */
export async function listingPhotoSignature(uri:string):Promise<string>{
  const sampled=await manipulateAsync(uri,[{resize:{width:9,height:8}}],{format:SaveFormat.JPEG,compress:1,base64:true});
  if(!sampled.base64||sampled.base64.length>8192)throw Error('Photo could not be processed');
  const image=decode(new Uint8Array(decodeBase64(sampled.base64)),{useTArray:true,maxResolutionInMP:1,maxMemoryUsageInMB:8});
  if(image.width!==9||image.height!==8)throw Error('Invalid photo sample');
  const light=(pixel:number)=>299*image.data[pixel*4]+587*image.data[pixel*4+1]+114*image.data[pixel*4+2];
  let result='';
  for(let row=0;row<8;row++){
    for(let col=0;col<8;col++){
      const pixel=row*9+col;
      result+=light(pixel)>light(pixel+1)?'1':'0';
    }
  }
  if(!result.includes('0')||!result.includes('1'))throw Error('Choose a photo with more visible detail');
  return result;
}

export async function readHomeListingLookup(market:string,lookup:ListingLookup,signal:AbortSignal){
  const ctx=await readGoodiesContext(goodiesDiscoveryRpc,market,signal);
  const {data,error}=await goodiesDiscoveryRpc('wantiss_search_lookup_v1',{
    p_market:market,p_context:ctx.contextRevision,p_mode:lookup.mode,p_value:lookup.value,
  },signal);
  if(signal.aborted)throw discoveryFailure();
  if(error){
    const code=(error as {code?:string}).code;
    throw code==='PGRST202'||code==='42883'?discoveryFailure('UNAVAILABLE',false):discoveryFailure();
  }
  return decodeHomeSearch(data,market,ctx.contextRevision,12);
}
