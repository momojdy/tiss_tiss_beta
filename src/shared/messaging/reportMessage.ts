import {supabase} from '../../lib/supabase';
import type {MessageInteractionRow} from './messageInteractions';
export async function reportMessageToSupport(message:MessageInteractionRow):Promise<string>{
 const {data,error}=await supabase.rpc('wantiss_report_chat_message',{p_conversation_id:message.conversation_id,p_message_id:message.id});
 if(error||typeof data!=='string'||!data)throw error||new Error('Report not confirmed');
 return data;
}
