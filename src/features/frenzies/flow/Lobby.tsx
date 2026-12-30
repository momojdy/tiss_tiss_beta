import React, {useRef, useState} from 'react';
import {Image, View} from 'react-native';
import {assets} from '../../../theme/frenziesAssets';
import {games, examplePlayers, money, amountInCents, type Mode, TOURNAMENT_PLAYERS} from './model';
import {useFlow} from './context';
import {Button, Copy, Field, Panel, Row} from './Ui';
import {useFrenziesTheme} from './useTheme';

export function Games() {
  const {go} = useFlow();
  return <>{games.map(g => <Row key={g.id} title={g.name} detail={`${g.duration} - ${g.description}`} icon="game" onPress={() => go({name:'lobby',game:g.id})}/>)}</>;
}
export function Lobby() {
  const {route,go} = useFlow();
  const {colors} = useFrenziesTheme();
  const [mode,setMode] = useState<Mode>('demo');
  const game = games.find(g => g.id === route.game) ?? games[0];
  return <>
    <View style={{height:175,borderRadius:20,overflow:'hidden',backgroundColor:colors.flow.surface}}><Image source={assets[game.id]} resizeMode="cover" style={{width:'100%',height:'100%'}} accessibilityLabel={`${game.name} original artwork`}/></View>
    <Copy heading>{game.name}</Copy><Copy muted>{game.duration} - PvP</Copy><Copy>{game.description}</Copy>
    <Copy heading>How do you want to play?</Copy>
    <Row title="Demo Mode" detail="Computer or example players. Virtual funds only." icon="game" selected={mode==='demo'} onPress={() => setMode('demo')}/>
    <Row title="Live Challenge" detail="Preview the real-stakes journey. No real payment." icon="contacts" selected={mode==='live'} onPress={() => setMode('live')}/>
    <Row title="Tournament" detail={`${TOURNAMENT_PLAYERS} players - 5 rounds - single elimination`} icon="trophy" selected={mode==='tournament'} onPress={() => setMode('tournament')}/>
    <Copy muted>{mode==='demo'?'Demo funds never connect to your actual Wallet.':mode==='live'?'Standard example: 10% platform fee on combined stakes.':'Gross pool and 10% fee are disclosed before the example entry.'}</Copy>
    <Button title={mode==='demo'?'Continue to Demo':mode==='live'?'Find a Challenge':'View Tournaments'} onPress={() => go({name:mode==='demo'?'practice':mode==='live'?'live':'tournaments',game:game.id,mode})}/>
    {game.id!=='rps' && <Copy muted>Gameplay placeholder. Review the lobby and result flow; game rules are still awaiting approval.</Copy>}
  </>;
}
export function Practice() {
  const {state,dispatch,route,go} = useFlow(); const game=route.game??'rps';
  return <>
    <Panel><Copy muted>Demo balance - example credits</Copy><Copy heading>{(state.demo/100).toFixed(2)}</Copy><Button title="Add Demo Funds" secondary onPress={() => dispatch({type:'refill'})}/><Copy muted>Free example refill. Starting funds and refill size are not finalized.</Copy></Panel>
    <Row title="Play Computer" detail="Solo practice. Computer always chooses." icon="game" onPress={() => go({name:'create',game,mode:'demo',opponent:'Computer',source:'direct'})}/>
    <Row title="Challenge a Demo player" detail="Browse example opponents for this game." icon="contacts" onPress={() => go({name:'players',game,mode:'demo'})}/>
    <Row title="Open Demo challenges" detail="Review or create a virtual challenge." icon="bell" onPress={() => go({name:'live',game,mode:'demo'})}/>
    <Row title="Practice history" detail="Example rounds and this preview session." icon="history" onPress={() => go({name:'history',game,mode:'demo'})}/>
  </>;
}
export function Players() {
  const {route,go} = useFlow(); const [search,setSearch]=useState(''); const [all,setAll]=useState(false);
  const rows=examplePlayers.filter(p => (all||!route.game||p.game===route.game)&&p.name.toLowerCase().includes(search.toLowerCase()));
  return <><Copy muted>Example contacts. Availability is simulated, not real online presence.</Copy><Field label="Search players" value={search} onChange={setSearch}/>
    {route.game&&<Button secondary title={all?'Show selected game only':'Show all example players'} onPress={() => setAll(!all)}/>}
    {rows.length?rows.map(p => <Row key={p.id} title={`Challenge ${p.name}`} detail={`${games.find(g=>g.id===p.game)?.name} - ${p.available?'Example available':'Example away'}`} icon="profile" onPress={() => go({name:'create',game:route.game??p.game,mode:route.mode??'demo',opponent:p.name,source:'direct'})}/>):<Panel><Copy>No matching example players.</Copy><Button title="Clear search" secondary onPress={() => setSearch('')}/></Panel>}
  </>;
}
export function Live() {
  const {route,go,state} = useFlow(); const mode=route.mode==='demo'?'demo':'live'; const game=route.game??'rps';
  return <><Copy heading>{mode==='demo'?'Demo challenges':'Live Challenge preview'}</Copy>
    <Row title="Find a player" detail="Choose a specific example opponent." icon="contacts" onPress={() => go({name:'players',game,mode})}/>
    <Row title="Create an open challenge" detail={mode==='live'?'Simulated stake hold; expires after seven days.':'Virtual funds only; expiry policy needs approval.'} icon="plus" onPress={() => go({name:'create',game,mode,source:'open'})}/>
    <Row title="My challenges" detail={`${state.challenges.filter(c=>c.status==='incoming'&&c.game===game&&c.mode===mode).length} example invitations for this game`} icon="bell" onPress={() => go({name:'inbox',game,mode})}/>
    <Copy heading>Example open challenges</Copy>
    {examplePlayers.filter(p=>p.game===game).slice(0,4).map(p => <Row key={p.id} title={`Review ${p.name}'s challenge`} detail={mode==='demo'?'1.00 example credit stake':'$5.00 example stake'} onPress={() => go({name:'confirm',game,mode,opponent:p.name,stake:mode==='demo'?100:500})}/>)}
  </>;
}
export function CreateChallenge() {
  const {route,go,dispatch,nextId,state}=useFlow(); const [amount,setAmount]=useState(route.mode==='demo'?'':'5.00'); const [error,setError]=useState(''); const submitted=useRef(false);
  const mode=route.mode==='demo'?'demo':'live'; const game=route.game??'rps';
  function proceed(){
    if(submitted.current)return;
    const stake=amountInCents(amount);
    if(stake==null){setError('Enter a positive amount with at most two decimal places.');return;}
    if((mode==='demo'?state.demo:state.available)<stake){setError('Not enough example funds. Add funds in Preview Wallet.');return;}
    if(route.source!=='open'){go({name:'confirm',game,mode,opponent:route.opponent??'Maya',stake});return;}
    submitted.current=true; const id=nextId('challenge');
    dispatch({type:'createChallenge',challenge:{id,game,mode,opponent:'Open invitation',stake,status:'open',outgoing:true,expiresAt:mode==='live'?Date.now()+7*86400000:0}});
    go({name:'challenge',id,game,mode},true);
  }
  return <><Copy heading>{route.source==='open'?'Create an open challenge':`Challenge ${route.opponent}`}</Copy><Field label={mode==='demo'?'Virtual stake - example credits':'Preview stake - USD example'} value={amount} onChange={v=>{setAmount(v);setError('');}} number/>
    <Copy muted>Minimum, maximum and currency rules remain unapproved. This amount is for flow review only.</Copy>{error?<Copy accessibilityRole="alert">{error}</Copy>:null}
    <Button title={route.source==='open'?'Create preview challenge':'Review challenge'} onPress={proceed}/><Button title="Open Preview Wallet" secondary onPress={() => go({name:'wallet'})}/>
  </>;
}
export function Inbox() {
  const {route,state,go}=useFlow(); const [filter,setFilter]=useState<'all'|'pending'>('pending');
  const list=state.challenges.filter(c=>(!route.mode||c.mode===route.mode)&&(!route.game||c.game===route.game)&&(filter==='all'||['incoming','open','accepted','ready'].includes(c.status)));
  return <><Button secondary title={filter==='pending'?'Show all challenges':'Show pending challenges'} onPress={() => setFilter(filter==='pending'?'all':'pending')}/>
    {list.length?list.map(c => <Row key={c.id} title={`${c.opponent} - ${c.status}`} detail={`${games.find(g=>g.id===c.game)?.name} - ${c.mode} example`} icon="bell" onPress={() => go({name:'challenge',id:c.id,game:c.game,mode:c.mode})}/>):<Panel><Copy>No challenges in this view.</Copy><Button title="Find players" onPress={() => go({name:'players',game:route.game,mode:route.mode??'demo'})}/></Panel>}
  </>;
}
export function Challenge() {
  const {route,state,dispatch,go}=useFlow(); const c=state.challenges.find(c=>c.id===route.id);
  if(!c)return <Copy>This preview challenge is no longer available.</Copy>;
  return <><Copy heading>{c.opponent}</Copy><Copy>{games.find(g=>g.id===c.game)?.name}</Copy><Row title="Status" detail={c.status}/><Row title="Example stake" detail={c.mode==='demo'?`${(c.stake/100).toFixed(2)} credits`:money(c.stake)}/>
    {c.status==='incoming'&&<><Button title="Accept challenge" onPress={() => dispatch({type:'challenge',id:c.id,status:'accepted'})}/><Button title="Decline challenge" secondary onPress={() => dispatch({type:'challenge',id:c.id,status:'declined'})}/></>}
    {c.status==='accepted'&&<><Copy muted>Waiting for the example opponent. No real invitation was sent.</Copy><Button title="Simulate opponent ready" onPress={() => dispatch({type:'challenge',id:c.id,status:'ready'})}/></>}
    {c.status==='ready'&&<Button title="Open match" onPress={() => go({name:'confirm',game:c.game,mode:c.mode,opponent:c.opponent,stake:c.stake,id:c.id})}/>}
    {c.status==='open'&&<><Button title="Simulate an opponent accepting" onPress={() => dispatch({type:'opponentAccept',id:c.id,now:Date.now()})}/><Copy muted>{c.mode==='live'?'Seven-day example hold. Your real Wallet is untouched.':'Demo expiration needs a founder decision.'}</Copy>{c.mode==='live'&&<Button title="Preview seven-day expiration" secondary onPress={() => dispatch({type:'expire',id:c.id,now:c.expiresAt})}/>}<Button title="Cancellation rules" secondary onPress={() => go({name:'decisions',id:'live-policy'})}/></>}
    {c.status==='complete'&&<Button title="View challenge match history" onPress={() => go({name:'history',game:c.game,mode:c.mode})}/>}
    {['declined','expired'].includes(c.status)&&<Button title="Find another challenge" onPress={() => go({name:'live',game:c.game,mode:c.mode})}/>}
  </>;
}
