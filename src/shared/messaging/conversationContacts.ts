export type ConversationContact={id:string;name:string;avatar?:string};
export type FriendshipRelation={requester_id:string;recipient_id:string;status:string};

/** Only mutual, accepted Wantiss friendships qualify; never device contacts. */
export function acceptedFriendIds(relations:readonly FriendshipRelation[],userId:string):string[]{
 if(!userId)return [];
 return [...new Set(relations.filter(f=>f.status==='accepted'&&(f.requester_id===userId||f.recipient_id===userId))
   .map(f=>f.requester_id===userId?f.recipient_id:f.requester_id).filter(id=>!!id&&id!==userId))];
}

/** Fictional accepted friendships for the isolated General design preview. */
export const SAMPLE_WANTISS_FRIENDS:readonly ConversationContact[]=[
 {id:'preview-friend-mika',name:'Mika'},
 {id:'preview-friend-alex',name:'Alex'},
 {id:'preview-friend-noa',name:'Noa'},
];
export const findSampleWantissFriend=(id:string)=>SAMPLE_WANTISS_FRIENDS.find(friend=>friend.id===id);
