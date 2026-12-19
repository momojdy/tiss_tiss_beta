import type {Footprint} from './footprintModel';
import type {GeneralProduct} from './generalCommerce';

type ShopEntry={entry:Footprint;products:GeneralProduct[];label:string};
type LoadResult={rows:ShopEntry[];failed:number};

// Keep the original chronological order without waiting for a slow shop to
// finish before displaying its neighbours. Never expose another shop's cards.
export async function loadShopFootprints(
 entries:readonly Footprint[],
 read:(entry:Footprint)=>Promise<GeneralProduct[]>,
 signal:AbortSignal,
 publish:(rows:ShopEntry[],failed:number)=>void,
):Promise<LoadResult>{
 const results=new Map<number,ShopEntry>();
 let next=0,failed=0;
 const rows=()=>[...results].sort((a,b)=>a[0]-b[0]).map(([,row])=>row);
 const worker=async()=>{
  while(!signal.aborted&&next<entries.length){
   const index=next++,entry=entries[index];
   try{
    const products=(await read(entry)).filter(product=>product.business_id===entry.id).slice(0,3);
    if(signal.aborted)return;
    if(products.length)results.set(index,{entry,products,label:products[0].merchant_name});
   }catch{
    if(signal.aborted)return;
    failed++;
   }
   if(!signal.aborted)publish(rows(),failed);
  }
 };
 await Promise.all(Array.from({length:Math.min(4,entries.length)},worker));
 return {rows:rows(),failed};
}
