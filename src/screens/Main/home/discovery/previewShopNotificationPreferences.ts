import {createPreviewChatSession,createPreviewChatThread,updatePreviewChatGlobal,updatePreviewChatSession,advancePreviewChatReplies,type PreviewChatSession,type PreviewChatAction,type PreviewChatGlobalAction} from './previewSellerChatModel';

export type PreviewShopMessagingState={scope:string|null;session:PreviewChatSession};
export type PreviewShopMessagingAction=
 | {type:'reset'}
 | {type:'seller';sellerId:string;action:PreviewChatAction}
 | {type:'global';action:PreviewChatGlobalAction}
 | {type:'advance';now:number};

/** App-session-only state. The active account, login session and shopping market
 * form a single isolation boundary. Never persist or send these demo preferences. */
export function createScopedPreviewShopMessaging(scope:string|null):PreviewShopMessagingState{
 return {scope,session:createPreviewChatSession()};
}
export function effectivePreviewShopMessaging(state:PreviewShopMessagingState,scope:string|null):PreviewChatSession{
 return state.scope===scope?state.session:createPreviewChatSession();
}
export function reduceScopedPreviewShopMessaging(state:PreviewShopMessagingState,scope:string|null,action:PreviewShopMessagingAction):PreviewShopMessagingState{
 if(!scope||state.scope!==scope)return state;
 const session=state.session;
 // Exiting the shopping preview clears demo conversation content, not preferences
 // deliberately moved to Me. Account or market changes still reset everything.
 const resetContent=()=>({...createPreviewChatSession(),receiveInApp:session.receiveInApp,orders:session.orders,marketing:session.marketing,threads:Object.fromEntries(Object.entries(session.threads).map(([id,thread])=>[id,{...createPreviewChatThread(),orders:thread.orders,marketing:thread.marketing,blocked:thread.blocked}]))});
 const next=action.type==='reset'?resetContent():action.type==='seller'?updatePreviewChatSession(session,action.sellerId,action.action):action.type==='global'?updatePreviewChatGlobal(session,action.action):advancePreviewChatReplies(session,action.now);
 return next===session?state:{scope,session:next};
}
export type PreviewShopMessagingBridge={session:PreviewChatSession;dispatch:(action:PreviewShopMessagingAction)=>void};
