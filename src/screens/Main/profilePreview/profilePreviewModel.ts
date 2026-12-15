import type {ConnectionPerson} from './connections';
import type {ImageSourcePropType} from 'react-native';
import type {ProfileActivityKind} from '../../../lib/profileActivityStore';
/** WTX-TB-004 — isolated design fixtures, never sent to live APIs. */
export const TABS=['Works','Liked','Collections','Reactions'] as const;
export type Tab=typeof TABS[number];
export const FILTERS=['All','Videos','Photos','Live Photos'] as const;
export type Filter=typeof FILTERS[number];
export type Post={
 id:string;photo?:number;image?:ImageSourcePropType;title:string;byline?:string;details?:string;
 private:boolean;liked:boolean;saved:boolean;reacted:boolean;signature?:string; signatureColor?:string; signatureChoice?:import('../../../shared/member/work-artwork').SignatureChoice;
 activity?:{kind:ProfileActivityKind;id:string};
 work?:{id:string;own:boolean; mediaPath?:string|null};
};
export const POSTS:Post[]=[
 {id:'sample-1',photo:2,title:'Little things for a happier home',private:false,liked:true,saved:false,reacted:true},
 {id:'sample-2',photo:3,title:'A small everyday discovery',private:false,liked:true,saved:false,reacted:true}
];
export type Media={id:string;photo:number;kind:'photo'|'video'|'live';duration?:string};
export const MEDIA:Media[]=Array.from({length:30},(_,i)=>({id:'media-'+i,photo:i%12,kind:i%5===0?'live':i%3===0?'video':'photo',duration:i%3===0?'00:24':undefined}));
export const RECORDS=[
 ['sizes','My sizes','My size profile','168 cm / 79 kg','Edit','ruler'],
 ['charity','My charity','Little acts make a difference','86 acts · ₱0 · ₱2.99','View','heart'],
 ['wardrobe','My wardrobe','Keep your favorite outfits together','','Import','shirt'],
 ['skin','My skin type','Find care that suits your skin','','Set up','sparkle'],
 ['vehicle','My vehicle','Find compatible accessories and services','','Add','car'],
 ['baby','My baby','Keep a private family record','','Set up','heart'],
 ['student','My student profile','Explore student benefits','','Set up','book'],
 ['pets','My pets','Find things for your little companions','','Add','paw'],
 ['vision','My vision','Keep eyewear preferences together','','Set up','eye'],
 ['gifting','My gifting profile','Remember special occasions','','Set up','gift'],
 ['home','My home','Organize your home preferences','','Set up','home']
] as const;
export type RecordKey=typeof RECORDS[number][0];
export type Privacy={membership:'Public'|'Private';moments:'Public'|'Friends only'|'Private';works:'Everyone'|'Followers'|'Only me';liked:'Everyone'|'Only me';highlights:boolean;reviewEntry:boolean;messages:'Off'|'Everyone'|'Followers'|'Following';relationships:boolean;activity:boolean;direct:boolean;recommended:boolean};
export const PRIVACY:Privacy={membership:'Private',moments:'Friends only',works:'Everyone',liked:'Everyone',highlights:true,reviewEntry:false,messages:'Off',relationships:false,activity:true,direct:true,recommended:true};
export type Identity={nickname:string;bio:string;gender:string;signature:string;birthday:string};
export const IDENTITY:Identity={nickname:'Wantiss member',bio:'',gender:'Not specified',signature:'',birthday:''};
export type MemberConnectionKind='following'|'followers'|'friends';
export type Route={id:string;page:'private'|'social'|'edit'|'privacy'|'media'|'compose'|'record'|'detail'|'creator'|'bodyAvatar'|'utility'|'connections'|'editField'|'connectionPerson'|'connectionNotices';personId?:string;person?:ConnectionPerson;connection?:MemberConnectionKind;field?:keyof Identity;title?:string;record?:RecordKey;post?:string;giftDirection?:'All'|'Received'|'Granted'};
export const ROOT:Route={id:'private',page:'private'};
export function filterMedia(items:Media[],filter:Filter){return items.filter(x=>filter==='All'||(filter==='Videos'&&x.kind==='video')||(filter==='Photos'&&x.kind==='photo')||(filter==='Live Photos'&&x.kind==='live'));}
export function filterPosts(items:Post[],tab:Tab,privateOnly=false){return items.filter(p=>tab==='Works'?p.id.startsWith('work-')&&p.work?.own!==false&&(!privateOnly||p.private):tab==='Liked'?p.liked:tab==='Collections'?p.saved:p.reacted);}
export function toggleSelection(ids:string[],id:string){return ids.includes(id)?ids.filter(x=>x!==id):[...ids,id];}
export function pushRoute(stack:Route[],route:Route){return stack[stack.length-1]?.id===route.id?stack:[...stack,route];}
export function popRoute(stack:Route[]){return stack.length>1?stack.slice(0,-1):stack;}
