import {supabase} from '../../../lib/supabase';

export type WishRecognitionCounts = {granted:number|null; received:number|null};

function readCount(value:unknown) {
  const count = typeof value === 'string' && /^\d+$/.test(value) ? Number(value) : value;
  return typeof count === 'number' && Number.isSafeInteger(count) && count >= 0 ? count : null;
}

export async function readWishRecognition(personId:string):Promise<WishRecognitionCounts|null> {
  const {data,error} = await supabase.rpc('wantiss_wish_recognition_counts',{p_person:personId})
    .maybeSingle();
  if(error)throw error;
  if(!data)return null;
  const counts: Partial<Record<keyof WishRecognitionCounts,unknown>> = data;
  return {granted:readCount(counts.granted),received:readCount(counts.received)};
}
