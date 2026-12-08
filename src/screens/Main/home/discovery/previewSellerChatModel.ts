import type {ImageSourcePropType} from 'react-native';
import {canShareConversationText} from '../../../../shared/messaging/conversationSharing';
import type {PreviewSelection} from './previewTypes';
import {findSampleWantissFriend,type ConversationContact} from '../../../../shared/messaging/conversationContacts';
/** Local, fictional commerce-message state. No storage, networking or real commerce. */
export type ChatCategory = 'orders' | 'marketing';
export type PreviewChatMedia={kind:'photo'|'video'|'file';title:string;source?:ImageSourcePropType};
export type PreviewChatMessage =
  | {id: number; kind: 'text' | 'sample' | 'recalled'; from: 'buyer' | 'seller'; text: string; media?:PreviewChatMedia}
  | {id:number;kind:'contact';from:'buyer';text:string;contact:ConversationContact}
  | {id: number; kind: 'product'; from: 'buyer'; productId: string; selection?: PreviewSelection};
export type PreviewShopRating = {afterMessageId:number; requestedAt:number; value:1|2|3|4|5|null};
export type PreviewChatThread = {
  draft: string;
  messages: PreviewChatMessage[];
  sequence: number;
  unread: number;
  pinned: boolean;
  muted: boolean;
  blocked: boolean;
  orders: boolean;
  marketing: boolean;
  shopRating: PreviewShopRating | null;
  replyStage: number;
  nextReplyAt: number | null;
};
export type PreviewChatSession = {
  threads: Record<string, PreviewChatThread>;
  receiveInApp: boolean;
  orders: boolean;
  marketing: boolean;
  announcementSeen: boolean;
};
export type PreviewChatAction =
  | {type: 'draft'; value: string}
  | {type: 'sendText' | 'sendSample'; value: string; now: number; media?:PreviewChatMedia}
  | {type: 'sendProduct'; productId: string; selection?: PreviewSelection; now: number}
  | {type:'sendContact';contactId:string;now:number}
  | {type: 'recall'; id:number}
  | {type: 'toggle'; key: 'pinned' | 'muted' | 'blocked' | ChatCategory}
  | {type: 'requestShopRating'; now:number}
  | {type: 'rateShop'; value:1|2|3|4|5}
  | {type: 'clear'}
  | {type: 'read'};
export type PreviewChatGlobalAction = {type: 'toggle'; key: 'receiveInApp' | ChatCategory} | {type: 'acknowledge'};
export const createPreviewChatThread = (): PreviewChatThread => ({
  draft: '', messages: [], sequence: 0, unread: 0,
  pinned: false, muted: false, blocked: false, orders: true, marketing: true,
  shopRating:null, replyStage: 0, nextReplyAt: null,
});
export const createPreviewChatSession = (): PreviewChatSession => ({
  threads: {}, receiveInApp: true, orders: true, marketing: true, announcementSeen: false,
});
export function getPreviewChatThread(session: PreviewChatSession, sellerId: string): PreviewChatThread {
  return session.threads[sellerId] ?? createPreviewChatThread();
}
/** Product and sample attachments count only once actually sent, never while pending. */
export function canRatePreviewShop(thread:PreviewChatThread):boolean {
  return !thread.blocked && thread.messages.some(message=>message.from==='buyer') && thread.messages.some(message=>message.from==='seller');
}
export function reducePreviewChatThread(thread: PreviewChatThread, action: PreviewChatAction): PreviewChatThread {
  if (action.type === 'draft') return {...thread, draft: action.value.slice(0, 400)};
  if (action.type === 'read') return thread.unread ? {...thread, unread: 0} : thread;
  if (action.type === 'clear') return {...thread, messages: [], unread: 0, shopRating:null, nextReplyAt: null, replyStage: 0};
  if (action.type === 'requestShopRating') {
    if (!canRatePreviewShop(thread) || thread.shopRating) return thread;
    return {...thread, shopRating:{afterMessageId:thread.messages[thread.messages.length-1].id, requestedAt:action.now, value:null}};
  }
  if (action.type === 'rateShop') {
    if (!canRatePreviewShop(thread) || !thread.shopRating || thread.shopRating.value!==null || ![1,2,3,4,5].includes(action.value)) return thread;
    return {...thread,shopRating:{...thread.shopRating,value:action.value}};
  }
  if (action.type === 'recall') {
    const target=thread.messages.find(message=>message.id===action.id);
    if(!target||target.from!=='buyer'||target.kind==='recalled')return thread;
    return {...thread,messages:thread.messages.map(message=>message.id===action.id?{id:message.id,kind:'recalled',from:'buyer',text:'You recalled a message'}:message)};
  }
  if (action.type === 'toggle') {
    const next = {...thread, [action.key]: !thread[action.key]};
    return action.key === 'blocked' && next.blocked ? {...next, nextReplyAt: null, unread: 0} : next;
  }
  if (thread.blocked) return thread;
  const id = thread.sequence + 1;
  let message: PreviewChatMessage;
  if (action.type === 'sendProduct') {
    if (!action.productId) return thread;
    message = {id, kind: 'product', from: 'buyer', productId: action.productId,...(action.selection?{selection:{...action.selection,options:{...action.selection.options}}}:{})};
  } else if(action.type==='sendContact') {
    const friend=findSampleWantissFriend(action.contactId);
    if(!friend)return thread;
    message={id,kind:'contact',from:'buyer',text:'Wantiss contact · '+friend.name,contact:{...friend}};
  } else {
    const text = action.value.trim().slice(0, 400);
    if (!text || (action.type === 'sendText' && (thread.draft.trim() !== text || !canShareConversationText(text)))) return thread;
    message = {id, kind: action.type === 'sendText' ? 'text' : 'sample', from: 'buyer', text,...(action.type==='sendSample'&&action.media?{media:{...action.media}}:{})};
  }
  // Only the first inquiry starts this three-message demonstration. Real sellers
  // are never contacted, and simulated replies do not restart on navigation.
  return {...thread, sequence: id, messages: [...thread.messages, message],
    draft: action.type === 'sendText' ? '' : thread.draft,
    nextReplyAt: thread.replyStage === 0 && thread.nextReplyAt === null ? action.now + 700 : thread.nextReplyAt};
}
export function updatePreviewChatSession(session: PreviewChatSession, sellerId: string, action: PreviewChatAction): PreviewChatSession {
  const current = getPreviewChatThread(session, sellerId);
  const next = reducePreviewChatThread(current, action);
  return next === current ? session : {...session, threads: {...session.threads, [sellerId]: next}};
}
export function updatePreviewChatGlobal(session: PreviewChatSession, action: PreviewChatGlobalAction): PreviewChatSession {
  return action.type === 'acknowledge' ? {...session, announcementSeen: true} : {...session, [action.key]: !session[action.key]};
}
const REPLIES = [
  'Hi! Welcome to our shop. How can we help you today?',
  'We are here if you have any questions about this item. ♥',
  'Let us know if you need any more help with your selection.',
] as const;
export function nextPreviewChatReply(session: PreviewChatSession): number | null {
  const times = Object.values(session.threads).map(thread => thread.nextReplyAt).filter((time): time is number => time !== null);
  return times.length ? Math.min(...times) : null;
}
export function advancePreviewChatReplies(session: PreviewChatSession, now: number): PreviewChatSession {
  let changed = false;
  const threads = {...session.threads};
  for (const [sellerId, thread] of Object.entries(threads)) {
    if (thread.blocked || thread.nextReplyAt === null || thread.nextReplyAt > now) continue;
    const text = REPLIES[thread.replyStage];
    if (!text) {threads[sellerId] = {...thread, nextReplyAt: null}; changed = true; continue;}
    const id = thread.sequence + 1;
    const replyStage = thread.replyStage + 1;
    threads[sellerId] = {...thread, sequence: id, replyStage, unread: thread.unread + 1,
      messages: [...thread.messages, {id, kind: 'text', from: 'seller', text}],
      nextReplyAt: replyStage === 1 ? now + 1400 : replyStage === 2 ? now + 8500 : null};
    changed = true;
  }
  return changed ? {...session, threads} : session;
}
export function previewBlockedSellers(session: PreviewChatSession): string[] {
  return Object.keys(session.threads).filter(id => session.threads[id].blocked);
}
export function previewCategoryEnabled(session: PreviewChatSession, sellerId: string, category: ChatCategory): boolean {
  const thread = getPreviewChatThread(session, sellerId);
  return session.receiveInApp && session[category] && thread[category] && !thread.blocked;
}
