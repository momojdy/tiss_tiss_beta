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
export function canForwardMessage(row:MessageInteractionRow,userId:string,allowReceived=false):boolean{
 return !!userId&&(row.sender_id===userId||allowReceived)&&!row.recalled_at&&(!!decodeStickerMessage(row.body)||(!row.body.startsWith('[wantiss-')&&canShareConversationText(row.body)));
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
 if(row.body.startsWith('[wantiss-voice-v1]'))return translate('Voice message');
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

export type MessageMenuAnchor={x:number;y:number;bottom?:number};
export function messagePopoverLayout(viewport:{width:number;height:number;fontScale?:number},insets:{top:number;bottom:number},count:number,anchor?:MessageMenuAnchor){
 const margin=10,gap=8,edge=8,scale=Math.max(1,viewport.fontScale??1);
 const safeWidth=Math.max(1,viewport.width-2*margin);
 const minSlot=scale>1.25?68:48;
 const columns=Math.max(1,Math.min(count||1,Math.floor((safeWidth-edge)/minSlot)));
 const width=Math.min(safeWidth,Math.max(72,columns*(scale>1.25?78:59)+edge));
 const slot=(width-edge)/columns,cellHeight=scale>1.25?Math.ceil(34+24*scale):57;
 const height=Math.ceil((count||1)/columns)*cellHeight+edge;
 const x=anchor?.x??viewport.width/2,y=anchor?.y??viewport.height/2,bottom=anchor?.bottom??y;
 const left=Math.max(margin,Math.min(viewport.width-width-margin,x-width/2));
 const safeTop=insets.top+6,safeBottom=viewport.height-insets.bottom-6;
 const above=y-height-gap>=safeTop||safeBottom-bottom<y-safeTop;
 const top=Math.max(safeTop,Math.min(safeBottom-height,above?y-height-gap:bottom+gap));
 const pointer=Math.max(9,Math.min(width-9,x-left));
 // If a very tall menu has to overlap its anchor, suppress a misleading pointer.
 const showPointer=above?top+height<=y:top>=bottom;
 return {width,height,left,top,slot,cellHeight,columns,above,pointer,showPointer,edge};
}
