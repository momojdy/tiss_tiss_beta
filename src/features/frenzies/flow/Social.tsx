import React,{useState,useRef} from 'react';
import {ScrollView,View} from 'react-native';
import {useFlow} from './context';
import {examplePlayers,decisions} from './model';
import {Button,Copy,Field,Panel,Row} from './Ui';
import {useFrenziesTheme} from './useTheme';
export function Battle(){const {go}=useFlow();return <><Copy heading>Choose your next battle</Copy><Row title="Games" detail="Choose a game, then Demo, Live or Tournament." icon="game" onPress={()=>go({name:'games'})}/><Row title="Challenges" detail="Incoming, waiting and completed examples." icon="bell" onPress={()=>go({name:'inbox'})}/><Row title="Tournaments" detail="32-player competition preview." icon="trophy" onPress={()=>go({name:'tournaments',game:'rps',mode:'tournament'})}/><Row title="Match history" detail="Review examples and your current session." icon="history" onPress={()=>go({name:'history'})}/></>;}
export function Rankings(){
  const {go}=useFlow();const {colors}=useFrenziesTheme();const [search,setSearch]=useState('');const scroll=useRef<ScrollView>(null);const [you,setYou]=useState({y:0,height:0});const [viewport,setViewport]=useState(280);const [offset,setOffset]=useState(0);
  const rows=[...examplePlayers.map((p,i)=>({name:p.name,wins:30-i,rank:i+1,isYou:false})),{name:'You',wins:4,rank:21,isYou:true}].filter(p=>p.name.toLowerCase().includes(search.toLowerCase()));
  const visible=you.height>0&&you.y+you.height>offset&&you.y<offset+viewport;
  return <><Copy muted>Example rankings only. The production metric and eligibility need approval.</Copy><Field label="Search rankings" value={search} onChange={v=>{setSearch(v);setYou({y:0,height:0});}}/>
    <View style={{borderWidth:0.5,borderColor:colors.flow.border,borderRadius:18,overflow:'hidden'}}><ScrollView nestedScrollEnabled ref={scroll} style={{height:280}} onLayout={e=>setViewport(e.nativeEvent.layout.height)} onScroll={e=>setOffset(e.nativeEvent.contentOffset.y)} scrollEventThrottle={32} contentContainerStyle={{padding:12,gap:8}}>{rows.length?rows.map(p=><View key={p.name} onLayout={p.isYou?e=>setYou(e.nativeEvent.layout):undefined}><Row title={`${p.rank}. ${p.name}`} detail={`${p.wins} example wins`} icon="profile" selected={p.isYou} onPress={p.isYou?()=>go({name:'profile'}):undefined}/></View>):<Copy>No matching example rankings.</Copy>}</ScrollView>
      {!visible&&rows.some(p=>p.isYou)&&<View style={{padding:10,backgroundColor:colors.flow.selected}}><Button secondary title="21. You - jump to your rank" onPress={()=>scroll.current?.scrollTo({y:Math.max(0,you.y-80),animated:true})}/></View>}
    </View><Row title="Ranking rules" detail="No fabricated leaderboard is presented as live data." onPress={()=>go({name:'decisions',id:'rankings'})}/>
  </>;
}
export function Profile(){const {state,go,reset}=useFlow();const {dark,toggle}=useFrenziesTheme();const [resetAsk,setResetAsk]=useState(false);return <>
  <Copy heading>You - preview profile</Copy><Panel><Row title="Lifetime Frenzies Points" detail={`${state.lifetimePoints} example points`}/><Row title="Current streak" detail="4 example wins"/><Copy muted>This is not a real competitive record.</Copy></Panel>
  <Row title="Match history" icon="history" onPress={()=>go({name:'history'})}/><Row title="Rankings" icon="trophy" onPress={()=>go({name:'rankings'})}/><Row title="Frenzies Pass" detail={state.pass?'Example member':'Review benefits'} onPress={()=>go({name:'pass'})}/><Row title="Streak Shield" detail={state.shield} icon="shield" onPress={()=>go({name:'shield'})}/>
  <Row title={`Frenzies appearance: ${dark?'Dark':'Light'}`} detail="Changes this feature only; does not follow the phone theme." icon="moon" onPress={()=>{void toggle();}}/>
  <Row title="Decisions still needed" detail="Business rules and original animation assets." icon="info" onPress={()=>go({name:'decisions'})}/>
  <Button secondary title="Reset preview data" onPress={()=>setResetAsk(true)}/>{resetAsk&&<Panel><Copy>Clear this preview session and reload the examples? Your real account is untouched.</Copy><Button title="Reset examples" onPress={reset}/><Button secondary title="Keep this session" onPress={()=>setResetAsk(false)}/></Panel>}
</>;}
export function Decisions(){const {route}=useFlow();const selected=decisions.find(d=>d.id===route.id);return <><Copy muted>These are decision boundaries, not broken buttons. No unresolved rule is silently enabled.</Copy>{(selected?[selected]:decisions).map(d=><Panel key={d.id}><Copy heading>{d.title}</Copy><Copy>{d.detail}</Copy></Panel>)}</>;}
