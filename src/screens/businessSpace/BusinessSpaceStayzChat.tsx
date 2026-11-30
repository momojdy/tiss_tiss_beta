import React,{useEffect,useRef,useState}from 'react';
import {Text,TextInput,View}from 'react-native';
import {supabase}from '../../lib/supabase';
import {Btn,Empty,ErrBox,Loading,Pg,useApp,useArg,useQ,useS,useTheme}from './BusinessSpaceShared';
type Message={id:string;body:string;createdAt:string;mine:boolean};
export function StayzMerchantChatPage(){
 const app=useApp(),arg=useArg()as{id?:string;title?:string}|undefined;
 if(!arg?.id)return <Pg title="Property messages" onBack={app.back}><ErrBox e="Conversation unavailable. Open it again from Stayz." retry={app.back}/></Pg>;
 return <StayzMerchantChatContent key={`${app.userId}:${app.biz.id}:${arg.id}`} id={arg.id} title={arg.title}/>;
}
function StayzMerchantChatContent({id,title}:{id:string;title?:string}){
 const app=useApp(),s=useS(),theme=useTheme();
 const [text,setText]=useState(''),[sending,setSending]=useState(false),[failure,setFailure]=useState('');const nonce=useRef<string|null>(null),sendingRef=useRef(false),active=useRef(true);
 useEffect(()=>{active.current=true;return()=>{active.current=false;}},[]);
 const messages=useQ(async()=>{const{data,error}=await supabase.rpc('stayz_messages',{p_thread:id});if(error)throw new Error('Messages could not load.');return(data??[])as Message[]},[id]);
 const reload=messages.reload;
 useEffect(()=>{const timer=setInterval(()=>void reload(),8000);return()=>clearInterval(timer)},[reload]);
 const send=async()=>{if(sendingRef.current||!active.current||!text.trim())return;sendingRef.current=true;setSending(true);setFailure('');nonce.current??=`${Date.now()}-${Math.random().toString(36).slice(2).padEnd(12,'0')}`;
  try{const{error}=await supabase.rpc('stayz_send_message',{p_thread:id,p_body:text.trim(),p_key:nonce.current});if(error)throw error;if(active.current){setText('');nonce.current=null;await reload()}}catch{if(active.current)setFailure('Message could not be confirmed. Retry to check the same message.')}finally{sendingRef.current=false;if(active.current)setSending(false)}
 };
 return <Pg title={title||'Property messages'} onBack={app.back} onRefresh={()=>void reload()} refreshing={messages.l&&!!messages.d}>
  {messages.e?<ErrBox e={messages.e} retry={reload}/>:null}
  {messages.l&&!messages.d?<Loading n={3}/>:messages.e&&!(messages.d??[]).length?null:!(messages.d??[]).length?<Empty title="No messages yet"/>:(messages.d??[]).map(message=><View key={message.id} style={[s.card,{alignSelf:message.mine?'flex-end':'flex-start',maxWidth:'90%',backgroundColor:message.mine?theme.soft:theme.card}]}><Text style={s.title}>{message.body}</Text><Text style={s.mut}>{new Date(message.createdAt).toLocaleString()}</Text></View>)}
  {failure?<Text style={{color:theme.bad}}>{failure}</Text>:null}
  <TextInput accessibilityLabel="Message the guest" multiline maxLength={2000} editable={!sending} value={text} onChangeText={value=>{nonce.current=null;setText(value)}} placeholder="Message" placeholderTextColor={theme.mute} style={{minHeight:52,borderWidth:1,borderColor:theme.line,borderRadius:12,padding:12,color:theme.ink,backgroundColor:theme.card}}/>
  <Btn label="Send" busy={sending} disabled={!text.trim()} onPress={()=>void send()}/>
 </Pg>;
}
