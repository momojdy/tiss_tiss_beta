import React,{useCallback,useEffect,useMemo,useReducer,useRef,useState} from 'react';
import {ActivityIndicator,BackHandler,Modal,View} from 'react-native';
import {useFonts,Inter_400Regular,Inter_500Medium,Inter_600SemiBold,Inter_700Bold} from '@expo-google-fonts/inter';
import {FrenziesHomeScreen} from '../../screens/Frenzies/FrenziesHomeContent';
import FrenziesDock,{type FrenziesTab} from '../../components/frenzies/FrenziesDock';
import {FlowContext,type Route,type RouteName} from './flow/context';
import {initialState,reduce,examplePlayers,tierFees,tierKeys,FLOW_PREVIEW_ENABLED} from './flow/model';
import {Page,Button,Copy,Panel} from './flow/Ui';
import {useFrenziesTheme} from './flow/useTheme';
import {Games,Lobby,Practice,Players,Live,CreateChallenge,Inbox,Challenge} from './flow/Lobby';
import {Confirmation,Match,History,MatchDetail} from './flow/Matches';
import {Tournaments,Tournament,EarlyVote,Bracket} from './flow/Tournaments';
import {Shield,Pass,Checkout,Receipt,Wallet} from './flow/Commerce';
import {Battle,Rankings,Profile,Decisions} from './flow/Social';

const titles:Record<RouteName,string>={home:'Frenzies',games:'Games',lobby:'Game lobby',practice:'Demo Mode',players:'Players',live:'Challenges',create:'Create challenge',inbox:'My challenges',challenge:'Challenge',confirm:'Match confirmation',match:'Match preview',history:'Match history',matchDetail:'Match details',tournaments:'Tournaments',tournament:'Tournament',bracket:'Tournament rounds',vote:'Start early',rankings:'Rankings',shield:'Streak Shield',pass:'Frenzies Pass',checkout:'Checkout preview',receipt:'Preview receipt',wallet:'Preview Wallet',profile:'Profile',decisions:'Decisions needed',battle:'Battle'};
const screens:Partial<Record<RouteName,React.ComponentType>>={games:Games,lobby:Lobby,practice:Practice,players:Players,live:Live,create:CreateChallenge,inbox:Inbox,challenge:Challenge,confirm:Confirmation,match:Match,history:History,matchDetail:MatchDetail,tournaments:Tournaments,tournament:Tournament,bracket:Bracket,vote:EarlyVote,rankings:Rankings,shield:Shield,pass:Pass,checkout:Checkout,receipt:Receipt,wallet:Wallet,profile:Profile,decisions:Decisions,battle:Battle};
const tabs:Record<FrenziesTab,RouteName>={Home:'home',Contacts:'players',Battle:'battle',Wallet:'wallet',Profile:'profile'};
const homeRankings=[...examplePlayers.map((p,i)=>({rank:i+1,name:p.name,wins:30-i,isYou:false,isTop:i<3})),{rank:21,name:'You',wins:4,isYou:true,isTop:false}];
export type WorkspaceProps={onExit?:()=>void;initialRoute?:Route;legacyReady?:boolean};
/** Founder-authorized flow review. No backend write adapter or real payment route. */
export default function FrenziesWorkspace({onExit,initialRoute={name:'home'},legacyReady=false}:WorkspaceProps){
  const [loaded,error]=useFonts({Inter_400Regular,Inter_500Medium,Inter_600SemiBold,Inter_700Bold});const {colors}=useFrenziesTheme();
  const [state,dispatch]=useReducer(reduce,undefined,()=>{const s=initialState();if(legacyReady)s.challenges[0].status='ready';else if(initialRoute.name==='challenge')s.challenges[0].status='accepted';return s;});
  const [stack,setStack]=useState<Route[]>([initialRoute]);const [leave,setLeave]=useState(false);const sequence=useRef(0);const route=stack[stack.length-1];
  const nextId=useCallback((prefix:string)=>`preview-${prefix}-${Date.now()}-${++sequence.current}`,[]);
  const go=useCallback((r:Route,replace=false)=>{setStack(old=>{if(JSON.stringify(old[old.length-1])===JSON.stringify(r))return old;return replace?[...old.slice(0,-1),r]:[...old,r];});},[]);
  const pop=useCallback(()=>{if(stack.length>1)setStack(old=>old.slice(0,-1));else onExit?.();},[stack.length,onExit]);
  const back=useCallback(()=>{if(route.name==='match'&&state.matches.find(m=>m.id===route.id)?.status==='playing'){setLeave(true);return;}pop();},[route,state.matches,pop]);
  useEffect(()=>{const sub=BackHandler.addEventListener('hardwareBackPress',()=>{back();return true;});return()=>sub.remove();},[back]);
  const reset=useCallback(()=>{dispatch({type:'reset',now:Date.now()});setStack([{name:'home'}]);},[]);
  const homeData=useMemo(()=>({points:state.lifetimePoints,streak:4,shieldOwned:state.shield==='owned',shieldActive:state.shield==='active',rankings:homeRankings,tournaments:tierFees.map((fee,i)=>({key:tierKeys[i],joined:state.tournaments.find(t=>t.fee===fee&&t.game==='rps'&&t.status==='filling')?.joined??0,active:state.matches.filter(m=>m.status==='playing'&&m.mode==='tournament'&&m.game==='rps'&&state.tournaments.find(t=>t.id===m.tournamentId)?.fee===fee).length}))}),[state.shield,state.lifetimePoints,state.tournaments,state.matches]);
  function selectTab(tab:FrenziesTab){setStack([{name:'home'},...(tab==='Home'?[]:[{name:tabs[tab]}])]);}
  const activeTab=(Object.keys(tabs) as FrenziesTab[]).find(key=>tabs[key]===route.name);const dock=activeTab&&route.name!=='home'?<FrenziesDock active={activeTab} onSelect={selectTab}/>:undefined;
  if(error)return <View style={{flex:1,justifyContent:'center',padding:20,backgroundColor:colors.pageBg}}><Copy>Frenzies fonts could not load. Reopen the feature to retry.</Copy><Button title="Go back" onPress={()=>onExit?.()}/></View>;
  if(!loaded)return <View style={{flex:1,justifyContent:'center',backgroundColor:colors.pageBg}}><ActivityIndicator accessibilityLabel="Loading Frenzies" color={colors.flow.action}/></View>;
  if(!FLOW_PREVIEW_ENABLED)return <Page title="Frenzies" onBack={()=>onExit?.()}><Copy>Preview disabled. Production gameplay and payment contracts are not enabled.</Copy></Page>;
  const Screen=screens[route.name];
  return <FlowContext.Provider value={{state,dispatch,route,go,back,reset,nextId}}><View style={{flex:1}}>
    {route.name==='home'?<FrenziesHomeScreen previewData={homeData} onBack={back} onPlayGame={game=>go({name:'lobby',game:game==='lls'||game==='korido'?game:'rps'})} onOpenTier={tier=>{const fee=tierFees[tierKeys.indexOf(tier)];const t=state.tournaments.find(t=>t.fee===fee&&t.game==='rps'&&t.status==='filling')??state.tournaments.find(t=>t.fee===fee&&t.game==='rps');if(t)go({name:'tournament',id:t.id,game:'rps',mode:'tournament'});}} onGetPass={()=>go({name:'pass'})} onOpenRankings={()=>go({name:'rankings'})} onOpenStreakShield={()=>go({name:'shield'})} onViewAll={()=>go({name:'games'})} onCompete={()=>go({name:'tournaments',game:'rps',mode:'tournament'})} onTab={selectTab}/>:<Page key={`${route.name}-${route.id??''}-${route.game??''}-${route.mode??''}-${route.item??''}`} title={titles[route.name]} onBack={back} dock={dock} testID={`frenzies-flow-${route.name}`}>{Screen?<Screen/>:<Copy>This preview route is unavailable.</Copy>}</Page>}
    <Modal transparent animationType="none" visible={!!state.notice} onRequestClose={()=>dispatch({type:'notice',text:null})}><View style={{flex:1,justifyContent:'center',padding:22,backgroundColor:'rgba(0,0,0,0.4)'}}><Panel><Copy accessibilityRole="alert">{state.notice}</Copy><Button title="Continue" onPress={()=>dispatch({type:'notice',text:null})}/></Panel></View></Modal>
    <Modal transparent animationType="none" visible={leave} onRequestClose={()=>setLeave(false)}><View style={{flex:1,justifyContent:'center',padding:22,backgroundColor:'rgba(0,0,0,0.4)'}}><Panel><Copy heading>Leave this preview match?</Copy><Copy>No real funds are affected. The interrupted example stays unsettled in history; production exit rules need approval.</Copy><Button title="Keep playing" onPress={()=>setLeave(false)}/><Button secondary title="Leave without settlement" onPress={()=>{dispatch({type:'pause',id:route.id??''});setLeave(false);pop();}}/></Panel></View></Modal>
  </View></FlowContext.Provider>;
}
