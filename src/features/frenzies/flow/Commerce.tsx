import React,{useRef,useState} from 'react';
import {useFlow} from './context';
import {money} from './model';
import {Button,Copy,Panel,Row} from './Ui';

export function Shield(){const {state,dispatch,go}=useFlow();return <>
  <Copy heading>Protect your streak</Copy><Panel><Copy>Example streak: four wins.</Copy><Copy>One eligible loss protected. It is not a win or a refund of your match stake.</Copy><Copy heading>{state.shield==='none'?'1 Streak Shield - $0.25':state.shield==='owned'?'Example Shield ready':'Example Shield selected'}</Copy></Panel>
  {state.shield==='none'?<><Button title="Get Streak Shield" onPress={()=>go({name:'checkout',item:'shield'})}/>{state.pass&&!state.usedPassShield&&<Button title="Use monthly Pass Shield" secondary onPress={()=>dispatch({type:'redeemShield'})}/>}</>:state.shield==='owned'?<Button title="Activate preview Shield" onPress={()=>dispatch({type:'activateShield'})}/>:<Copy muted>Preview state only. Production protection and consumption are not activated.</Copy>}
  <Copy muted>No bulk packages. No automatic purchase. A Shield cannot protect consecutive matches.</Copy><Row title="Unresolved Shield rules" detail="Unused protection, protected wins and monthly reset." onPress={()=>go({name:'decisions',id:'shield'})}/>
</>;}
export function Pass(){const {state,go}=useFlow();return <>
  <Copy heading>Frenzies Pass</Copy><Copy heading>$3.99 / month</Copy><Copy muted>{state.pass?'Example membership active. No recurring charge exists.':'Review the monthly benefits before the simulated purchase.'}</Copy>
  <Row title="1 free $1 tournament ticket" detail={state.usedTicket?'Used in this preview':'One per month; does not accumulate.'} onPress={()=>go({name:'tournaments',game:'rps',mode:'tournament'})}/>
  <Row title="1 larger-tournament discount" detail="Amount needs approval; no guessed discount is applied." onPress={()=>go({name:'decisions',id:'pass'})}/>
  <Row title="1 Streak Shield" detail={state.usedPassShield?'Claimed in this preview':'Monthly benefit; does not accumulate.'} onPress={()=>go({name:'shield'})}/>
  <Row title="20 Frenzies Points" detail="Discussed spendable validity: 90 days. Lifetime earned remains historical." onPress={()=>go({name:'wallet'})}/>
  {!state.pass?<Button title="Get Frenzies Pass" onPress={()=>go({name:'checkout',item:'pass'})}/>:<Button title="Manage renewal and cancellation" secondary onPress={()=>go({name:'decisions',id:'pass'})}/>}
</>;}
export function Checkout(){
  const {route,state,dispatch,go,nextId}=useFlow();const [method,setMethod]=useState('Preview Wallet');const [failure,setFailure]=useState(false);const [failed,setFailed]=useState(false);const submitted=useRef(false);
  const item=route.item??'shield';const amount=item==='shield'?25:399;
  function pay(){if(submitted.current)return;if(item==='pass'?state.pass:state.shield!=='none'){go({name:item==='pass'?'pass':'shield'},true);return;}if(failure){setFailed(true);return;}if(state.available<amount){dispatch({type:'notice',text:'Not enough preview funds. Add example funds in Preview Wallet.'});return;}submitted.current=true;const id=nextId('receipt');dispatch({type:'buy',item,id});go({name:'receipt',id,item},true);}
  return <><Copy heading>{item==='shield'?'1 Streak Shield':'Frenzies Pass'}</Copy><Copy>Total: {money(amount)}{item==='pass'?' / month':''}</Copy><Copy muted>Every method below is a placeholder. No payment service is called.</Copy>
    {['Preview Wallet','Example card - 4242','MonCash placeholder','NatCash placeholder','Apple Pay placeholder','Google Pay placeholder','PayPal placeholder'].map(m=><Row key={m} title={m} selected={method===m} icon="wallet" onPress={()=>setMethod(m)}/>)}
    <Copy muted>Selected: {method}. Example balance: {money(state.available)}.</Copy><Button title={failed?'Retry simulated payment':`Simulate payment ${money(amount)}`} onPress={pay}/>
    <Button secondary title={failure?'Use success scenario':'Use payment-failure scenario'} onPress={()=>{setFailure(!failure);setFailed(false);}}/>
    {failed&&<Panel><Copy accessibilityRole="alert">Example payment failed. No balance or benefit changed.</Copy><Button secondary title="Switch to success and retry" onPress={()=>{setFailure(false);setFailed(false);}}/></Panel>}
    <Row title="Purchase rules awaiting approval" detail="No placeholder policy is enforced on real funds." onPress={()=>go({name:'decisions',id:item})}/>
  </>;
}
export function Receipt(){const {state,route,go}=useFlow();const r=state.receipts.find(r=>r.id===route.id);return <><Copy heading>{r?'Preview purchase complete':'Preview receipt unavailable'}</Copy>{r?<Panel><Copy>{r.label}</Copy><Copy>{money(r.amount)}</Copy><Copy muted>{r.detail}</Copy><Copy muted>Reference: {r.id}</Copy></Panel>:<Copy>This example receipt is no longer available.</Copy>}<Button title={route.item==='pass'?'View Pass benefits':'View Shield'} onPress={()=>go({name:route.item==='pass'?'pass':'shield'},true)}/><Button secondary title="View Preview Wallet" onPress={()=>go({name:'wallet'})}/></>;}
export function Wallet(){const {state,dispatch,go}=useFlow();const held=Object.values(state.holds).filter(h=>!h.demo).reduce((sum,h)=>sum+h.amount,0);return <>
  <Copy muted>This is an isolated example Wallet, not your actual Wantiss balance.</Copy><Panel><Copy heading>Preview money</Copy><Row title="Available example funds" detail={money(state.available)}/><Row title="Example locked stakes" detail={money(held)}/><Button secondary title="Add example Wallet funds" onPress={()=>dispatch({type:'refill',wallet:true})}/></Panel>
  <Panel><Copy heading>Demo credits</Copy><Copy>{(state.demo/100).toFixed(2)} available credits</Copy><Button secondary title="Add Demo Funds" onPress={()=>dispatch({type:'refill'})}/></Panel>
  <Panel><Copy heading>Rewards - examples</Copy><Row title="Available Wantiss Points" detail={String(state.points)}/><Row title="Lifetime Frenzies Points" detail={String(state.lifetimePoints)}/><Copy muted>Separate balances. Demo credits cannot be cashed out or transferred. No rewards were issued to your real account.</Copy></Panel>
  <Row title="Preview match activity" detail="See results, stakes and unsettled examples." icon="history" onPress={()=>go({name:'history'})}/>
  {state.receipts.length>0&&<Copy heading>Simulated purchases</Copy>}{state.receipts.map(r=><Row key={r.id} title={r.label} detail={money(r.amount)} onPress={()=>go({name:'receipt',id:r.id,item:r.label==='Frenzies Pass'?'pass':'shield'})}/>)}
  <Row title="Real-money activation requirements" detail="Provider, eligibility and settlement approval are required." onPress={()=>go({name:'decisions',id:'release'})}/>
</>;}
