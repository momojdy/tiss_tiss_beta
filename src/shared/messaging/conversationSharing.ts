/** Client-side conversation sharing policy. Server enforcement is a separate release gate. */
export const WANTISS_LINK_NOTICE='Only Wantiss links can be shared in messages.';
/** Use verified app-generated routes, never a guessed web domain or arbitrary custom scheme. */
export function isWantissLink(value:string):boolean {
 const link=value.trim();
 return /^wantiss:\/\/goodies\/(?:product|store)\/[a-z0-9_-]+$/i.test(link)
   || /^wantiss:\/\/goodies\/group\?code=[a-z0-9]{8,16}$/i.test(link)
   || /^wantiss:\/\/help-pay\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(link);
}
const tokens=(text:string)=>text.normalize('NFKC').replace(/[\u200B-\u200D\uFEFF]/g,'').match(/(?:[a-z][a-z\d+.-]*:\/\/|(?:https?|ftp|mailto|tel|sms|data|javascript|file|intent|blob|wantiss):|\/\/|www\.)[^\s<>"'()]+|(?:\d{1,3}\.){3}\d{1,3}(?::\d+)?(?:[/?#][^\s<>"'()]*)?|(?:[\p{L}\d-]+\.)+(?:[\p{L}]{2,63})(?::\d+)?(?:[/?#][^\s<>"'()]*)?/giu)||[];
const trimToken=(value:string)=>value.replace(/[.,;!?]+$/g,'');
export function conversationLinks(text:string):string[]{
 return [...new Set(tokens(text).map(trimToken).filter(isWantissLink))];
}
export function hasExternalConversationLink(text:string):boolean {
 return tokens(text).some(value=>!isWantissLink(trimToken(value)));
}
export function canShareConversationText(text:string):boolean{
 return !text.startsWith('[wantiss-attachment-v1]')&&!hasExternalConversationLink(text);
}
export type SharedMediaKind='photo'|'video'|'file'|'link'|'product';
export type ConversationMediaItem={id:string;messageId:string;kind:SharedMediaKind;title:string;image?:string;date?:string;reference?:string};
export function scopedConversationMessages<T extends {conversation_id:string;created_at:string}>(messages:readonly T[],id:string,clearedAt?:string|null):T[]{
 return messages.filter(message=>message.conversation_id===id&&(!clearedAt||new Date(message.created_at)>new Date(clearedAt)));
}
