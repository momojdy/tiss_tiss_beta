import {supabase} from './supabase';
import {readMessageDisplayProfiles} from '../screens/Main/profilePreview/connections';
import {canShareConversationText} from '../shared/messaging/conversationSharing';
export type GuideFriend={id:string;name:string;avatar?:string};
const accepted=async(owner:string)=>{
 const {data,error}=await supabase.from('user_friendships').select('requester_id,recipient_id').eq('status','accepted').or('requester_id.eq.'+owner+',recipient_id.eq.'+owner);
 if(error)throw error;
 return new Set((data??[]).map(row=>row.requester_id===owner?row.recipient_id:row.requester_id).filter(id=>id!==owner));
};
export async function readGuideFriends(owner:string):Promise<GuideFriend[]>{
 const ids=await accepted(owner);if(!ids.size)return [];
 const {data,error}=await readMessageDisplayProfiles();if(error)throw error;
 return (data??[]).filter((p:any)=>ids.has(p.id)).map((p:any)=>({id:p.id,name:p.full_name?.trim()||p.wantiss_number||'Wantiss',avatar:p.avatar_url||undefined})).sort((a:GuideFriend,b:GuideFriend)=>a.name.localeCompare(b.name));
}
async function verifyOwner(owner:string){const {data,error}=await supabase.auth.getUser();if(error||data.user?.id!==owner)throw Error('AUTH_REQUIRED');}
export async function shareGuideWithFriend(owner:string,friend:GuideFriend,body:string,messageId:string){
 await verifyOwner(owner);
 if(!canShareConversationText(body)||!(await accepted(owner)).has(friend.id))throw Error('SHARING_UNAVAILABLE');
 const {data:existing,error}=await supabase.from('conversations').select('id,participant_ids').eq('feature','friends').contains('participant_ids',[owner,friend.id]).limit(10);
 if(error)throw error;
 let id=existing?.find(row=>row.participant_ids?.length===2)?.id;
 if(!id){
  const {data,error}=await supabase.from('conversations').insert({participant_ids:[owner,friend.id],customer_id:owner,feature:'friends',status:'active',title:friend.name}).select('id').single();
  if(error||!data?.id)throw error??Error('CONVERSATION_UNAVAILABLE');id=data.id;
 }
 const flags=await supabase.from('wantiss_conversation_preferences').select('blocked_peer_id').eq('conversation_id',id).eq('user_id',owner).maybeSingle();
 if(flags.error||flags.data?.blocked_peer_id)throw Error('CONVERSATION_BLOCKED');
 // Follow the existing Messages send path; the backend still enforces participant permissions.
 const submitted=await supabase.from('messages').insert({id:messageId,conversation_id:id,sender_id:owner,body}).select('id').single();
 if(submitted.error||submitted.data?.id!==messageId){
  const confirmed=await supabase.from('messages').select('id,body,sender_id').eq('conversation_id',id).eq('id',messageId).maybeSingle();
  if(confirmed.error||confirmed.data?.sender_id!==owner||confirmed.data?.body!==body)throw Error('MESSAGE_UNCONFIRMED');
 }
 await supabase.from('conversations').update({updated_at:new Date().toISOString()}).eq('id',id);
}
export async function submitShoppingFeedback(owner:string,id:string,rating:number,helpful:boolean|undefined,comment:string){
 await verifyOwner(owner);
 if(!Number.isInteger(rating)||rating<1||rating>5||comment.length>1000)throw Error('INVALID_FEEDBACK');
 const subject='Wantiss search feedback';
 const message=['Search satisfaction: '+rating+'/5',helpful===undefined?'':'Shopping guide helpful: '+(helpful?'Yes':'No'),comment.trim()].filter(Boolean).join('\n');
 // Existing support requests are owner-scoped and visible to authorized support staff.
 const result=await supabase.from('settings_support_requests').insert({id,user_id:owner,subject,message}).select('id').single();
 if(!result.error&&result.data?.id===id)return;
 const confirmed=await supabase.from('settings_support_requests').select('id,subject,message').eq('id',id).eq('user_id',owner).maybeSingle();
 if(confirmed.error||confirmed.data?.subject!==subject||confirmed.data?.message!==message)throw Error('FEEDBACK_UNCONFIRMED');
}

export async function submitSearchSupport(owner:string,id:string,kind:'support'|'report',query:string,comment:string){
 await verifyOwner(owner);
 if(!comment.trim()||comment.length>1000||query.length>96)throw Error('INVALID_SUPPORT_REQUEST');
 const subject=kind==='report'?'Wantiss search report':'Wantiss search support';
 const message='Search: '+query+'\n'+comment.trim();
 const result=await supabase.from('settings_support_requests').insert({id,user_id:owner,subject,message}).select('id').single();
 if(!result.error&&result.data?.id===id)return;
 const confirmed=await supabase.from('settings_support_requests').select('id,subject,message').eq('id',id).eq('user_id',owner).maybeSingle();
 if(confirmed.error||confirmed.data?.subject!==subject||confirmed.data?.message!==message)throw Error('SUPPORT_UNCONFIRMED');
}
