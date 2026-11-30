import type {ChatMessage} from './stayzTypes';
// A poll begun before Send must not erase the newer confirmed message.
export function mergeStayzMessages(current:ChatMessage[],incoming:ChatMessage[]):ChatMessage[]{
 const messages=new Map(current.map(message=>[message.id,message]));
 for(const message of incoming)messages.set(message.id,message);
 return [...messages.values()].sort((a,b)=>Date.parse(a.createdAt)-Date.parse(b.createdAt)||a.id.localeCompare(b.id));
}
