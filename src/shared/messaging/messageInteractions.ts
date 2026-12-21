import {decodeGeneralInquiry,GENERAL_INQUIRY_PREFIX} from '../../lib/generalInquiry';
import {decodeStickerMessage,STICKER_BODY_PREFIX} from './stickerCatalogue';
import {canShareConversationText} from './conversationSharing';
export type MessageInteractionRow={
 id:string;conversation_id:string;sender_id:string;body:string;created_at:string;
 read_at:string|null;reply_to_id?:string|null;recalled_at?:string|null;
};
const ATTACHMENT_PREFIX='[wantiss-attachment-v1]';
export const RECALL_LABEL='Message recalled';
export function canRecallMessage(row:MessageInteractionRow,userId:string):boolean{
 return !!userId&&row.sender_id===userId&&!row.recalled_at&&(!row.body.startsWith('[wantiss-')||row.body.startsWith(STICKER_BODY_PREFIX));
}
export function canForwardMessage(row:MessageInteractionRow,userId:string):boolean{
 return row.sender_id===userId&&!row.recalled_at&&(!!decodeStickerMessage(row.body)||(!row.body.startsWith('[wantiss-')&&canShareConversationText(row.body)));
}
export function canCopyMessage(row:MessageInteractionRow):boolean{
 return !row.recalled_at&&!row.body.startsWith('[wantiss-');
}
// Resolve the original against the currently visible conversation; do not retain a text snapshot.
export function quotedMessage(rows:readonly MessageInteractionRow[],conversationId:string,id?:string|null){
 return id?rows.find(row=>row.id===id&&row.conversation_id===conversationId):undefined;
}
export function messageQuoteText(row:MessageInteractionRow|undefined,translate:(s:string)=>string=(s)=>s):string{
 if(!row)return translate('Original message unavailable');
 if(row.recalled_at)return translate(RECALL_LABEL);
 if(decodeStickerMessage(row.body))return translate('Sticker');
 const inquiry=decodeGeneralInquiry(row.body);
 if(inquiry)return inquiry.title;
 if(row.body.startsWith(GENERAL_INQUIRY_PREFIX))return translate('Product inquiry unavailable');
 if(row.body.startsWith(ATTACHMENT_PREFIX)){
  try{
   const item=JSON.parse(row.body.slice(ATTACHMENT_PREFIX.length));
   if(typeof item.name==='string'&&item.name.trim())return item.name;
  }catch{/* Only show a safe fallback. */}
  return translate('Attachment');
 }
 return row.body.trim();
}
export function sameMessageRows(a:readonly MessageInteractionRow[],b:readonly MessageInteractionRow[]):boolean{
 return a.length===b.length&&a.every((m,i)=>m.id===b[i].id&&m.read_at===b[i].read_at&&m.body===b[i].body&&m.reply_to_id===b[i].reply_to_id&&m.recalled_at===b[i].recalled_at);
}
export const SERVICE_SATISFACTION=['Very dissatisfied','Dissatisfied','Neutral','Satisfied','Very satisfied'] as const;
export function isServiceScore(value:unknown):value is number{
 return typeof value==='number'&&Number.isInteger(value)&&value>=1&&value<=5;
}
