import React from 'react';
import FrenziesWorkspace from '../../features/frenzies/FrenziesWorkspace';
export type Challenge={id:string;name:string;game:string;createdAt:string;expiresIn:string};
// Compatibility only for the host's explicit DEV banner; not a real invitation.
export const DEMO_CHALLENGES:Challenge[]=[{id:'example-invite-0',name:'Maya (example)',game:'Rock Paper Scissors',createdAt:'Preview',expiresIn:'Example only'}];
export default function FrenziesChallengeInboxScreen({onBack}:{onBack?:()=>void;onAccept?:(c:Challenge)=>void;onDecline?:(c:Challenge)=>void}){return <FrenziesWorkspace onExit={onBack} initialRoute={{name:'inbox'}}/>;}
