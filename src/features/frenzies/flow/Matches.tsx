import React,{useCallback,useEffect,useRef,useState} from 'react';
import {Image,Modal,ScrollView,View} from 'react-native';
import {assets} from '../../../theme/frenziesAssets';
import {StakeSummary,Rematch} from './RpsRematch';
import {useFlow} from './context';
import {games,money,quote,resultFor,formatTime,TOURNAMENT_PLAYERS,TOURNAMENT_ROUNDS,type Move,type Outcome,type PreviewMatch} from './model';
import {Button,Copy,Field,Panel,Row} from './Ui';
import {useFrenziesTheme} from './useTheme';

export function Confirmation(){
  const {route,state,dispatch,go,nextId}=useFlow();const submitted=useRef(false);
  const game=route.game??'rps';const mode=route.mode??'demo';const stake=route.stake??(mode==='demo'?0:500);
  const challenge=mode!=='tournament'?state.challenges.find(c=>c.id===route.id):undefined;
  const tournament=mode==='tournament'?state.tournaments.find(t=>t.id===route.id):undefined;
  const terms=quote(mode==='tournament'?(tournament?.fee??stake):stake,mode==='tournament'?TOURNAMENT_PLAYERS:2);
  function begin(){
    if(submitted.current)return;
    if(challenge&&challenge.status!=='ready'){dispatch({type:'notice',text:'This example challenge is no longer ready.'});return;}
    if(mode!=='tournament'&&!challenge?.outgoing&&(mode==='demo'?state.demo:state.available)<stake){dispatch({type:'notice',text:'Not enough preview funds. Add example funds in Preview Wallet.'});return;}
    if(mode==='tournament'){
      if(!tournament||tournament.status!=='playing'){dispatch({type:'notice',text:'The example tournament must be started first.'});return;}
      const existing=state.matches.find(m=>m.tournamentId===tournament.id&&m.round===tournament.round&&m.status!=='complete');
      if(existing){if(existing.status==='decision')go({name:'decisions',id:'rps-format'});else go({name:'match',id:existing.id,game,mode},true);return;}
    }
    submitted.current=true;const id=nextId('match');
    dispatch({type:'begin',match:{id,game,mode,opponent:route.opponent??'Computer',stake,status:'playing',tournamentId:tournament?.id,round:tournament?.round,challengeId:challenge?.id}});
    go({name:'match',id,game,mode},true);
  }
  return <><Copy heading>Review your match</Copy><Panel><Copy>{games.find(g=>g.id===game)?.name}</Copy><Copy>You vs {route.opponent??'Computer'}</Copy><Copy muted>{mode==='demo'?'Demo - virtual only':`${mode} flow preview - no real charge`}</Copy></Panel>
    {mode==='demo'?<Row title="Virtual stake" detail={stake?`${(stake/100).toFixed(2)} example credits`:'Free computer practice'}/>:<><Row title={mode==='tournament'?'Tournament entry':'Your stake'} detail={money(terms.stake)}/><Row title="Gross pool" detail={money(terms.gross)}/><Row title="Platform commission (10%)" detail={money(terms.commission)}/><Row title="Winner receives, including stake" detail={money(terms.payout)}/>{mode==='tournament'&&<Copy muted>Entry already simulated. Starting a round does not charge another entry.</Copy>}</>}
    <Copy muted>Only a normal completed-result example is settled here. Ties, special forfeits and disconnect policies remain undecided.</Copy>
    <Button title="Start preview match" onPress={begin}/><Button title="Review unresolved rules" secondary onPress={()=>go({name:'decisions',id:'rps-format'})}/>
  </>;
}
export function Match(){const {route,state}=useFlow();const match=state.matches.find(m=>m.id===route.id);return match?<MatchSurface key={match.id} match={match}/>:<Copy>Match not found. Return to the lobby.</Copy>;}
const moves:Move[]=['rock','paper','scissors'];
function MatchSurface({match}:{match:PreviewMatch}){
  const {dispatch,go,state}=useFlow();
  const peer=match.game==='rps'&&match.mode!=='tournament'&&match.opponent!=='Computer';
  const balance=match.mode==='demo'?state.demo:state.available;
  const {colors}=useFrenziesTheme();
  const [seconds,setSeconds]=useState(90);const [selected,setSelected]=useState<Move|null>(match.player??null);const [other,setOther]=useState<Move|null>(match.other??null);
  const [phase,setPhase]=useState<'choosing'|'countdown'|'reveal'|'finished'|'rematch'|'blocked'>(match.status==='playing'?'choosing':match.outcome?'finished':'blocked');
  const [beat,setBeat]=useState(3);const [showResult,setShowResult]=useState(!!match.outcome);const [attempt,setAttempt]=useState(1);const [fixtureMove,setFixtureMove]=useState<Move|null>(null);
  const [initialDeadline]=useState(()=>Date.now()+90000);const deadline=useRef(initialDeadline);const locked=useRef(match.status!=='playing');const timers=useRef<ReturnType<typeof setTimeout>[]>([]);const active=useRef(true);
  useEffect(()=>{active.current=true;const pending=timers.current;return()=>{active.current=false;pending.forEach(clearTimeout);};},[]);
  const later=useCallback((fn:()=>void,ms:number)=>{timers.current.push(setTimeout(()=>{if(active.current)fn();},ms));},[]);
  const reveal=useCallback((player:Move|null,outcome?:Outcome)=>{
    if(locked.current)return;
    if(Date.now()>=deadline.current){player=null;outcome='forfeit';}
    locked.current=true;const cpu=fixtureMove??moves[Math.floor(Math.random()*moves.length)];
    setSelected(player);setOther(cpu);setPhase('countdown');setBeat(3);
    later(()=>setBeat(2),350);later(()=>setBeat(1),700);later(()=>setPhase('reveal'),1050);
    later(()=>{dispatch({type:'finish',id:match.id,outcome:outcome??resultFor(player!,cpu),player:player??undefined,other:cpu});setPhase('finished');setShowResult(true);},1750);
  },[dispatch,fixtureMove,later,match.id]);
  useEffect(()=>{if(match.game!=='rps'||phase!=='choosing')return;const tick=()=>setSeconds(Math.max(0,Math.ceil((deadline.current-Date.now())/1000)));tick();const timer=setInterval(tick,250);return()=>clearInterval(timer);},[phase,match.game]);
  useEffect(()=>{if(match.game==='rps'&&seconds===0&&phase==='choosing'&&!locked.current)reveal(null,'forfeit');},[seconds,phase,match.game,reveal]);
  function doubleTimeout(){locked.current=true;setPhase(attempt===1?'rematch':'blocked');}
  function rematch(){locked.current=false;setSelected(null);setOther(null);setAttempt(2);deadline.current=Date.now()+60000;setSeconds(60);setPhase('choosing');}
  function returnToMode(){go({name:match.mode==='tournament'?'bracket':match.mode==='demo'?'practice':'live',game:match.game,mode:match.mode,id:match.tournamentId},true);}
  function placeholderResult(outcome:Outcome){if(locked.current)return;locked.current=true;dispatch({type:'finish',id:match.id,outcome});setPhase('finished');setShowResult(true);}
  const title=match.outcome==='win'?'You win':match.outcome==='tie'?"It's a tie":match.outcome==='forfeit'?'Time ran out':'You lost';
  return <>{peer&&<StakeSummary match={match} balance={balance}/>}<Panel><Row title={match.opponent} detail={match.opponent==='Computer'?'Computer opponent - always chooses':'Simulated opponent - not another connected customer'}/>
    <View style={{alignItems:'center',gap:10}}>{match.game==='rps'&&<Copy heading>{phase==='countdown'?`${beat}`:formatTime(seconds)}</Copy>}<Image source={assets[match.game]} resizeMode="contain" style={{width:'100%',height:170}} accessibilityLabel="Approved game thumbnail; animation placeholder"/><Copy muted>{match.game==='rps'?'Static artwork placeholder - original hand animation assets pending.':'Approved artwork. Gameplay controls are a flow placeholder.'}</Copy></View>
    <Row title="You" detail={selected?(phase==='reveal'||phase==='finished'?`Selected ${selected}`:'Move locked - hidden until reveal'):'Make your choice'}/>
    {(phase==='reveal'||phase==='finished')&&<Copy>You: {selected??'No move'} / Opponent: {other??'No move'}</Copy>}
    </Panel>
    {match.game==='rps'?<>
      {phase==='choosing'&&<><View style={{flexDirection:'row',gap:8}}>{moves.map(move=><View key={move} style={{flex:1}}><Button title={move.charAt(0).toUpperCase()+move.slice(1)} onPress={()=>reveal(move)}/></View>)}</View><Copy muted>{attempt===1?'90':'60'} seconds to choose. Local preview, not a paid match.</Copy><Button secondary title={`Example opponent choice: ${fixtureMove??'random'}`} onPress={()=>setFixtureMove(fixtureMove===null?'rock':fixtureMove==='rock'?'paper':fixtureMove==='paper'?'scissors':null)}/><Button secondary title="Preview my selection timeout" onPress={()=>reveal(null,'forfeit')}/>{match.opponent!=='Computer'&&<Button secondary title="Preview both players timing out" onPress={doubleTimeout}/>}</>}
      {phase==='countdown'&&<Copy>3 - 2 - 1. Choices stay hidden until reveal.</Copy>}
      {phase==='rematch'&&<Panel><Copy heading>Both players timed out</Copy><Copy>Second attempt: 60 seconds. Acceptance rules need approval.</Copy><Button title="Accept preview rematch" onPress={rematch}/><Button title="Decline / one-sided acceptance rules" secondary onPress={()=>{dispatch({type:'pause',id:match.id});go({name:'decisions',id:'rps-format'});}}/></Panel>}
      {phase==='blocked'&&<Panel><Copy heading>Match paused for a rule decision</Copy><Copy>No settlement is performed. The interruption or timeout policy needs your decision.</Copy><Button title="Review settlement decision" onPress={()=>{dispatch({type:'pause',id:match.id});go({name:'decisions',id:'live-policy'});}}/><Button title="Return to lobby" secondary onPress={()=>{dispatch({type:'pause',id:match.id});returnToMode();}}/></Panel>}
    </>:<Panel><Copy heading>Gameplay placeholder</Copy><Copy>Controls, scoring and winning rules need approval. These buttons demonstrate result navigation only.</Copy><Button title="Preview a win" onPress={()=>placeholderResult('win')}/><Button title="Preview a loss" secondary onPress={()=>placeholderResult('loss')}/></Panel>}
    {phase==='finished'&&<><Button title="Show result" onPress={()=>setShowResult(true)}/><Button title="Return to lobby" secondary onPress={returnToMode}/></>}
    <Modal transparent visible={showResult} animationType="none" onRequestClose={()=>setShowResult(false)}><View style={{flex:1,backgroundColor:'rgba(0,0,0,0.5)',justifyContent:'center',padding:22}}><ScrollView testID="frenzies-result-sheet" accessibilityViewIsModal style={{flexGrow:0,borderRadius:20,backgroundColor:colors.pageBg,maxHeight:'90%'}} contentContainerStyle={{padding:22,gap:14}}>
      <Copy heading accessibilityRole="header">{title}</Copy><Copy>You: {match.player??'No move'} / {match.opponent}: {match.other??(match.game==='rps'?'No move':'Example result')}</Copy>
      <Copy muted>{match.status==='decision'?'Settlement paused: this outcome needs an approved rule.':match.mode==='tournament'?match.outcome==='win'?(match.round===TOURNAMENT_ROUNDS?'Example champion. The preview prize is reflected in Preview Wallet.':'Example win. Continue to your next round.'):'Example elimination. No real stake was charged.':match.mode==='live'&&match.outcome==='win'?`${money(quote(match.stake).payout)} simulated payout. Not actual money.`:'Preview result only. No official points or streak were awarded.'}</Copy>
      {peer?<Rematch match={match} balance={balance} onAdd={()=>dispatch({type:'refill',wallet:match.mode==='live'})}
        onConfirm={()=>go({name:'confirm',game:match.game,mode:match.mode,opponent:match.opponent,stake:match.stake},true)}/>:
      <Button title={match.mode==='tournament'?'View tournament':'Play again'} onPress={()=>{setShowResult(false);if(match.mode==='tournament'){go({name:'bracket',id:match.tournamentId,game:match.game,mode:'tournament'},true);}else if(match.mode==='demo'){go({name:'create',game:match.game,mode:'demo',opponent:match.opponent,source:'direct'},true);}else{go({name:'confirm',game:match.game,mode:match.mode,opponent:match.opponent,stake:match.stake},true);}}}/>}
      <Button title="Back to lobby" secondary onPress={()=>{setShowResult(false);returnToMode();}}/>
    </ScrollView></View></Modal>
  </>;
}
export function History(){const {state,route,go}=useFlow();const [search,setSearch]=useState('');const rows=state.matches.filter(m=>(!route.game||m.game===route.game)&&(!route.mode||m.mode===route.mode)&&`${m.opponent} ${m.game} ${m.outcome??''}`.toLowerCase().includes(search.toLowerCase()));return <><Field label="Search match history" value={search} onChange={setSearch}/><Copy muted>Example records and the current preview session. Not real account history.</Copy>{rows.length?rows.map(m=><Row key={m.id} title={`${m.opponent} - ${m.outcome??m.status}`} detail={`${games.find(g=>g.id===m.game)?.name} - ${m.mode}`} icon="history" onPress={()=>go({name:'matchDetail',id:m.id})}/>):<Copy>No matching preview matches.</Copy>}</>;}
export function MatchDetail(){const {state,route,go}=useFlow();const m=state.matches.find(m=>m.id===route.id);if(!m)return <Copy>Preview match unavailable.</Copy>;return <><Copy heading>{games.find(g=>g.id===m.game)?.name}</Copy><Row title="Opponent" detail={m.opponent}/><Row title="Mode" detail={`${m.mode} preview`}/><Row title="Outcome" detail={m.outcome??m.status}/><Row title="Your choice" detail={m.player??'Not recorded in this example'}/><Row title="Opponent choice" detail={m.other??'Not recorded in this example'}/><Copy muted>Reference: {m.id}</Copy>{m.status==='decision'&&<Button title="Review unresolved settlement" onPress={()=>go({name:'decisions',id:'live-policy'})}/>}<Button title="Open game lobby" secondary onPress={()=>go({name:'lobby',game:m.game})}/></>;}
