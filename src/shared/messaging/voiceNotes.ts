import {Platform} from 'react-native';
import {File} from 'expo-file-system';
import {supabase} from '../../lib/supabase';
import {generalOperationId} from '../../lib/generalCommerce';

export const VOICE_BUCKET='wantiss-voice-notes';
export const VOICE_PREFIX='[wantiss-voice-v1]';
export const MAX_VOICE_MS=60_000;
export const MAX_VOICE_BYTES=6*1024*1024;
export type VoiceMime='audio/mp4'|'audio/webm'|'audio/ogg';
export type VoiceNote={path:string;duration_ms:number;mime:VoiceMime};
export type VoiceDraft={id:string;uri:string;duration_ms:number;mime:VoiceMime;replyTo?:string|null};
const mimeExtensions:Record<VoiceMime,string>={'audio/mp4':'m4a','audio/webm':'webm','audio/ogg':'ogg'};
export function readVoiceNote(body:string,conversationId:string,senderId?:string,messageId?:string):VoiceNote|null{
 if(!body.startsWith(VOICE_PREFIX))return null;
 try{
  const v=JSON.parse(body.slice(VOICE_PREFIX.length));
  if(!Object.hasOwn(mimeExtensions,v.mime)||!Number.isInteger(v.duration_ms)||v.duration_ms<1||v.duration_ms>MAX_VOICE_MS||typeof v.path!=='string')return null;
  const parts=v.path.split('/');
  if(parts.length!==3||parts[0]!==conversationId||(senderId!==undefined&&parts[1]!==senderId)||(messageId!==undefined&&parts[2]!==messageId+'.'+mimeExtensions[v.mime as VoiceMime])||!parts[1].match(/^[a-f0-9-]{36}$/i)||!parts[2].match(/^[a-f0-9-]{36}\.(m4a|webm|ogg)$/i)||!parts[2].endsWith('.'+mimeExtensions[v.mime as VoiceMime]))return null;
  return {path:v.path,duration_ms:v.duration_ms,mime:v.mime};
 }catch{return null;}
}
export function voiceDraft(uri:string,duration_ms:number,mime:VoiceMime):VoiceDraft{
 return {id:generalOperationId(),uri,duration_ms:Math.min(MAX_VOICE_MS,Math.max(1,Math.round(duration_ms))),mime};
}
export function voiceTime(ms:number){const seconds=Math.floor(Math.max(0,ms)/1000);return Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0');}
export async function sendVoiceNote(conversationId:string,ownerId:string,draft:VoiceDraft,replyTo?:string):Promise<void>{
 const {data:{user},error:authError}=await supabase.auth.getUser();
 if(authError||user?.id!==ownerId)throw Error('Please sign in again.');
 if(draft.replyTo===undefined)draft.replyTo=replyTo??null;
 const bytes=Platform.OS==='web'?await (await fetch(draft.uri)).arrayBuffer():await new File(draft.uri).arrayBuffer();
 if(!bytes.byteLength||bytes.byteLength>MAX_VOICE_BYTES)throw Error('The recording is empty or too large.');
 const path=conversationId+'/'+ownerId+'/'+draft.id+'.'+mimeExtensions[draft.mime];
 const {error:uploadError}=await supabase.storage.from(VOICE_BUCKET).upload(path,bytes,{contentType:draft.mime,upsert:false});
 // An upload may already have completed before a network timeout. The RPC verifies
 // the same immutable object and operation ID; never overwrite a sent recording.
 const {data,error}=await supabase.rpc('wantiss_send_voice_message',{p_conversation_id:conversationId,p_message_id:draft.id,p_mime:draft.mime,p_duration_ms:draft.duration_ms,p_reply_to_id:draft.replyTo});
 if(error||data!==draft.id)throw error??uploadError??Error('Voice message not confirmed.');
}
export function discardVoiceDraft(draft:VoiceDraft){try{if(Platform.OS==='web')URL.revokeObjectURL(draft.uri);else{const file=new File(draft.uri);if(file.exists)file.delete();}}catch{/* Cache cleanup is best effort. */}}
