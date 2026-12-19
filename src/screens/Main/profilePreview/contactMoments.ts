import {supabase} from '../../../lib/supabase';

export type ContactMoment = {id:string; body:string; image_url:string|null; video_url?:string|null; has_photo?:boolean; has_video?:boolean; privacy_override?:'public'|'private'|null; creator_signature?:string|null};
export type MomentCursor = {created_at:string; id:string};
type MomentRow = MomentCursor & {body:string; media_path:string|null; media_type?:string; privacy_override?:'public'|'private'|null; creator_signature?:string|null};

export const contactMomentPreviewLimit = 5;
export const contactMomentPageSize = 20;

export async function readContactMoments(personId:string, limit:number, cursor?:MomentCursor, count=false) {
  // The table and private bucket both enforce the member's Moments visibility.
  const read=(fields:string)=>{
    let query=supabase.from('wantiss_moments').select(fields,{count:count?'exact':undefined})
      .eq('user_id',personId).order('created_at',{ascending:false}).order('id',{ascending:false}).limit(limit+1);
    if(cursor)query=query.or('created_at.lt.'+cursor.created_at+
      ',and(created_at.eq.'+cursor.created_at+',id.lt.'+cursor.id+')');
    return query;
  };
  const fields='id,body,media_path,created_at,creator_signature';
  let result=await read(fields+',media_type,privacy_override');
  const supportsPrivacy=!result.error;
  if(result.error&&['42703','PGRST204'].includes(result.error.code))result=await read(fields+',media_type');
  if(result.error&&['42703','PGRST204'].includes(result.error.code))result=await read(fields);
  const {data,error,count:total}=result;
  if(error)throw error;

  const rows = (data??[]) as unknown as MomentRow[];
  const page = rows.slice(0,limit);
  const paths = [...new Set(page.flatMap(row=>row.media_path?[row.media_path]:[]))];
  const urls = new Map<string,string>();
  if(paths.length){
    const {data:links} = await supabase.storage.from('wantiss-moments').createSignedUrls(paths,120);
    for(const link of links??[]){
      if(link.path&&link.signedUrl&&!link.error)urls.set(link.path,link.signedUrl);
    }
  }
  const last = page.at(-1);
  return {
    items:page.map(({id,body,media_path,media_type,privacy_override,creator_signature}):ContactMoment=>{
      const url=media_path?urls.get(media_path)??null:null;
      return {id,body,image_url:media_type==='video'?null:url,
        ...(privacy_override ? {privacy_override}:{}),
        ...(creator_signature?{creator_signature}:{}),
        ...(media_type==='video'?{has_video:true,video_url:url}:media_path?{has_photo:true}:{})};
    }),
    total,
    supportsPrivacy,
    next:rows.length>limit&&last?{id:last.id,created_at:last.created_at}:null,
  };
}


// Delete the confirmed owner row before removing its private media object.
export async function deleteContactMoment(momentId: string, owner: string) {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || auth.user?.id !== owner) throw new Error('Sign in again to delete this Moment.');

  const { data, error } = await supabase.from('wantiss_moments')
    .delete().eq('id', momentId).eq('user_id', owner).select('media_path').maybeSingle();
  if (error) throw new Error('This Moment could not be deleted. Please try again.');

  const path = data?.media_path;
  if (typeof path !== 'string' || !path.startsWith(owner + '/')) return true;
  try {
    const { error: storageError } = await supabase.storage.from('wantiss-moments').remove([path]);
    return !storageError;
  } catch {
    return false;
  }
}

export async function setContactMomentPrivacy(id:string, privacy:'public'|'private') {
  const {data,error}=await supabase.rpc('wantiss_set_contact_moment_privacy',{p_id:id,p_privacy:privacy});
  if(error||data!==privacy)throw error??new Error('Could not change Moment privacy.');
}

// Re-resolve each video under current Moments visibility; signed URLs never enter history.
export async function readVideoFootprintLabels(ids:string[]){
 if(!ids.length)return new Map<string,string>();
 const {data,error}=await supabase.from('wantiss_moments').select('id,body').in('id',ids).eq('media_type','video');
 if(error)throw error;
 return new Map<string,string>((data??[]).map(row=>[String(row.id),String(row.body||'Moment video')]));
}
export async function openVideoFootprint(id:string){
 const {data,error}=await supabase.from('wantiss_moments').select('id,body,media_path,creator_signature').eq('id',id).eq('media_type','video').maybeSingle();
 if(error||!data?.media_path)throw Error('VIDEO_UNAVAILABLE');
 const result=await supabase.storage.from('wantiss-moments').createSignedUrl(data.media_path,120);
 if(result.error||!result.data?.signedUrl)throw Error('VIDEO_UNAVAILABLE');
 return {id,uri:result.data.signedUrl,caption:data.body??'',signature:data.creator_signature};
}
