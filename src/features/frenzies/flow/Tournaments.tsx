import React,{useEffect,useState} from 'react';
import {View} from 'react-native';
import {useFlow} from './context';
import {TOURNAMENT_PLAYERS,TOURNAMENT_ROUNDS,TOURNAMENT_MATCHES,money,quote,formatTime,examplePlayers} from './model';
import {Button,Copy,Panel,Row} from './Ui';
function useNow(){const [now,setNow]=useState(()=>Date.now());useEffect(()=>{const id=setInterval(()=>setNow(Date.now()),1000);return()=>clearInterval(id);},[]);return now;}
export function Tournaments(){const {state,route,go}=useFlow();return <><Copy heading>{TOURNAMENT_PLAYERS} players. One winner.</Copy><Copy muted>{TOURNAMENT_ROUNDS} rounds / {TOURNAMENT_MATCHES} matches. Example tournaments only.</Copy>{state.tournaments.filter(t=>t.game===(route.game??'rps')).map(t=><Row key={t.id} title={`${money(t.fee)} tournament${t.entered?' - joined':''}`} detail={`${t.joined}/${TOURNAMENT_PLAYERS} joined - ${t.status}${t.fee>2000?' - tier availability unconfirmed':''}`} icon="trophy" onPress={()=>go({name:'tournament',id:t.id,game:t.game,mode:'tournament'})}/>)}</>;}
export function Tournament(){
  const {state,route,dispatch,go}=useFlow();const now=useNow();const t=state.tournaments.find(t=>t.id===route.id);if(!t)return <Copy>Example tournament no longer available.</Copy>;const terms=quote(t.fee,TOURNAMENT_PLAYERS);
  return <><Copy heading>{money(t.fee)} tournament</Copy><Panel><Copy heading>{t.joined}/{TOURNAMENT_PLAYERS} joined</Copy><Copy muted>{t.status==='filling'?`${TOURNAMENT_PLAYERS-t.joined} places remaining. No countdown while filling.`:t.status==='full'?'Full. Waiting for a start time.':`Example status: ${t.status}`}</Copy></Panel>
    <Row title="Gross prize pool" detail={money(terms.gross)}/><Row title="Platform commission (10%)" detail={money(terms.commission)}/><Row title="Winner receives" detail={money(terms.payout)}/>
    {!t.entered&&t.status==='filling'&&<><Button title={`Join preview for ${money(t.fee)}`} onPress={()=>dispatch({type:'join',id:t.id})}/>{t.fee===100&&state.pass&&!state.usedTicket&&<Button secondary title="Use monthly example ticket" onPress={()=>dispatch({type:'join',id:t.id,useTicket:true})}/>}</>}
    {t.entered&&t.status==='filling'&&<Button title="Preview all 32 places filled" onPress={()=>dispatch({type:'full',id:t.id,now:Date.now()})}/>}
    {t.status==='full'&&<><Copy muted>A new example tournament of the same tier is now available.</Copy><Button title="Preview a scheduled start" onPress={()=>dispatch({type:'schedule',id:t.id,now:Date.now()})}/><Copy muted>Scheduling policy needs approval. The next screen uses an explicitly simulated time.</Copy></>}
    {t.status==='scheduled'&&<><Copy heading>Sample start: {new Date(t.startAt??now).toLocaleString()}</Copy><Copy muted>Example countdown: {formatTime(((t.startAt??now)-now)/1000)}</Copy><Button title="Preview everyone online" onPress={()=>{dispatch({type:'voteStart',id:t.id,now:Date.now()});go({name:'vote',id:t.id,game:t.game,mode:'tournament'});}}/><Button secondary title="Preview scheduled start reached" onPress={()=>dispatch({type:'startTournament',id:t.id})}/><Button secondary title="Preview tournament no-show" onPress={()=>dispatch({type:'noShow',id:t.id})}/></>}
    {t.status==='voting'&&<Button title="Open early-start vote" onPress={()=>go({name:'vote',id:t.id,game:t.game,mode:'tournament'})}/>}
    {['playing','finished','eliminated'].includes(t.status)&&<Button title="View tournament rounds" onPress={()=>go({name:'bracket',id:t.id,game:t.game,mode:'tournament'})}/>}
    <Row title="Tournament rules" detail="32 players, five rounds, no consolation bracket." onPress={()=>go({name:'decisions',id:'schedule'})}/><Button secondary title="Browse tournament instances" onPress={()=>go({name:'tournaments',game:t.game,mode:'tournament'})}/>
  </>;
}
export function EarlyVote(){
  const {state,route,dispatch,go}=useFlow();const now=useNow();const t=state.tournaments.find(t=>t.id===route.id);
  useEffect(()=>{if(t?.status==='voting'&&now>=(t.voteEndsAt??0))dispatch({type:'voteEnd',id:t.id});},[now,t?.id,t?.status,t?.voteEndsAt,dispatch]);
  if(!t)return <Copy>Example vote unavailable.</Copy>;
  return <><Copy heading>Everyone is online!</Copy><Copy>Would you like to start now?</Copy><Panel><Copy heading>{t.votes}/{TOURNAMENT_PLAYERS} voted YES</Copy><Copy>Unanimous approval required.</Copy><Copy muted>{t.status==='voting'?`Time left: ${formatTime(((t.voteEndsAt??now)-now)/1000)}`:t.status==='playing'?'All 32 approved. The example tournament has started.':'This attempt is closed. The original schedule is unchanged.'}</Copy></Panel>
    {t.status==='voting'&&<><Button title="Yes, start early" disabled={t.votes>0} onPress={()=>dispatch({type:'vote',id:t.id,votes:1,now:Date.now()})}/><Button secondary title="Not now" onPress={()=>dispatch({type:'voteEnd',id:t.id})}/>{t.votes===1&&<Button title="Simulate 31 other YES votes" onPress={()=>dispatch({type:'vote',id:t.id,votes:TOURNAMENT_PLAYERS,now:Date.now()})}/>}<Button secondary title="Preview voting window expiry" onPress={()=>dispatch({type:'voteEnd',id:t.id})}/></>}
    <Copy muted>Attempt {t.attempts}/2 in this preview day. No push, SMS or real presence event is sent.</Copy><Button title={t.status==='playing'?'View tournament rounds':'Back to tournament'} onPress={()=>go({name:t.status==='playing'?'bracket':'tournament',id:t.id,game:t.game,mode:'tournament'},true)}/>
  </>;
}
export function Bracket(){
  const {route,state,go}=useFlow();const [expanded,setExpanded]=useState('');const t=state.tournaments.find(t=>t.id===route.id);if(!t)return <Copy>Example tournament unavailable.</Copy>;
  const unresolved=state.matches.some(m=>m.tournamentId===t.id&&m.round===t.round&&m.status==='decision');
  return <><Copy heading>{TOURNAMENT_PLAYERS}-player tournament</Copy><Copy muted>Illustrative round pairings, not fixed production opponents. Actual participants are paired each round by the tournament engine.</Copy>
    <Panel><Copy>Your example status: {t.status}</Copy>{t.status==='playing'&&(unresolved?<Button title="Resolve tournament tie or interruption rules" onPress={()=>go({name:'decisions',id:'rps-format'})}/>:<Button title={`Play round ${t.round} preview`} onPress={()=>go({name:'confirm',id:t.id,game:t.game,mode:'tournament',opponent:examplePlayers[t.round-1].name,stake:t.fee})}/>)}{t.status==='finished'&&<Copy heading>Example champion - {money(quote(t.fee,TOURNAMENT_PLAYERS).payout)}</Copy>}{t.status==='eliminated'&&<Copy>No second chance or consolation bracket.</Copy>}</Panel>
    {Array.from({length:TOURNAMENT_ROUNDS},(_,r)=><View key={r} style={{gap:8}}><Copy heading>{r===TOURNAMENT_ROUNDS-1?'Final':`Round ${r+1}`} - {TOURNAMENT_PLAYERS/2**(r+1)} matches</Copy>{Array.from({length:TOURNAMENT_PLAYERS/2**(r+1)},(_,m)=>{const id=`${r}-${m}`;return <View key={id} style={{gap:6}}><Row title={`Round ${r+1}, match ${m+1}`} detail={r+1<t.round?'Example complete':r+1===t.round&&t.status==='playing'?'Example round active':'Awaiting qualification'} selected={expanded===id} onPress={()=>setExpanded(expanded===id?'':id)}/>{expanded===id&&<Panel><Copy>{m===0?'You':examplePlayers[(m*2)%20].name} vs {examplePlayers[(m*2+1)%20].name}</Copy><Copy muted>Example pairing only. Actual match IDs and eligibility are server-owned.</Copy></Panel>}</View>;})}</View>)}
    <Button secondary title="Back to tournament" onPress={()=>go({name:'tournament',id:t.id,game:t.game,mode:'tournament'},true)}/>
  </>;
}
