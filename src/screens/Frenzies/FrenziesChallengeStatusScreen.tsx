import React from 'react';
import FrenziesWorkspace from '../../features/frenzies/FrenziesWorkspace';
export default function FrenziesChallengeStatusScreen({onBack,ready=false}:{onBack?:()=>void;ready?:boolean;opponent?:string;game?:string}){return <FrenziesWorkspace onExit={onBack} initialRoute={{name:'challenge',id:'example-invite-0',game:'rps',mode:'demo'}} legacyReady={ready}/>;}
