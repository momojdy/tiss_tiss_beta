import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,AppState,Platform,Pressable,Text,View} from 'react-native';
import {AudioModule,RecordingPresets,setAudioModeAsync,useAudioPlayer,useAudioPlayerStatus,useAudioRecorder,useAudioRecorderState} from 'expo-audio';
import {supabase} from '../../lib/supabase';
import Svg,{Path} from 'react-native-svg';
import {ComposerIcon} from '../../screens/Main/home/discovery/PreviewChatComposerExtras';
import {discardVoiceDraft,MAX_VOICE_MS,readVoiceNote,VOICE_BUCKET,voiceDraft,voiceTime,type VoiceDraft,type VoiceMime} from './voiceNotes';

type Tone={ink:string;muted:string;surface:string;accent:string};
type Translate=(s:string)=>string;
const identity:Translate=s=>s;
function recordingMime():VoiceMime{
 if(Platform.OS!=='web')return 'audio/mp4';
 if(typeof MediaRecorder!=='undefined'&&MediaRecorder.isTypeSupported('audio/webm'))return 'audio/webm';
 if(typeof MediaRecorder!=='undefined'&&MediaRecorder.isTypeSupported('audio/mp4'))return 'audio/mp4';
 return 'audio/ogg';
}
export function VoiceRecorder({tone,translate=identity,disabled,onSend,onClose}:{tone:Tone;translate?:Translate;disabled?:boolean;onSend:(draft:VoiceDraft)=>Promise<boolean>;onClose:()=>void}){
 const [mime]=useState(recordingMime);
 const recorder=useAudioRecorder({...RecordingPresets.HIGH_QUALITY,numberOfChannels:1,web:{...RecordingPresets.HIGH_QUALITY.web,mimeType:mime}});
 const status=useAudioRecorderState(recorder,200);
 const [phase,setPhase]=useState<'idle'|'starting'|'recording'|'stopping'|'ready'|'sending'>('idle');
 const [draft,setDraft]=useState<VoiceDraft|null>(null),[error,setError]=useState('');
 const alive=useRef(true),busy=useRef(false),recording=useRef(false),draftRef=useRef<VoiceDraft|null>(null),started=useRef(0);
 const timeout=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 const stop=async(discard=false)=>{
  if(!recording.current||busy.current)return;
  busy.current=true;recording.current=false;clearTimeout(timeout.current);if(alive.current)setPhase('stopping');
  try{
   const duration=recorder.getStatus().durationMillis||Date.now()-started.current;
   await recorder.stop();
   const uri=recorder.uri;
   if(uri){
    const next=voiceDraft(uri,duration,mime);
    if(discard||!alive.current)discardVoiceDraft(next);
    else if(duration>=300){draftRef.current=next;setDraft(next);setPhase('ready');}
    else{discardVoiceDraft(next);setError(translate('Recording too short. Try again.'));setPhase('idle');}
   }else if(alive.current){setPhase('idle');setError(translate('Recording unavailable. Try again.'));}
   if(discard&&alive.current){setPhase('idle');setError(translate('Recording stopped. Start again when ready.'));}
  }catch{if(alive.current){setPhase('idle');setError(translate('Recording unavailable. Try again.'));}}
  finally{busy.current=false;void setAudioModeAsync({allowsRecording:false,playsInSilentMode:true}).catch(()=>{});}
 };
 useEffect(()=>{
  alive.current=true;
  const sub=AppState.addEventListener('change',state=>{if(state!=='active')void stop(true);});
  return()=>{alive.current=false;sub.remove();clearTimeout(timeout.current);if(recording.current)void stop(true);if(draftRef.current)discardVoiceDraft(draftRef.current);};
 },[recorder]);
 const start=async()=>{
  if(disabled||busy.current||recording.current)return;busy.current=true;setPhase('starting');setError('');
  try{
   const permission=await AudioModule.requestRecordingPermissionsAsync();
   if(!permission.granted)throw Error(translate('Allow microphone access in Settings to record a voice message.'));
   if(!alive.current||(AppState.currentState!=null&&AppState.currentState!=='active'))return;
   await setAudioModeAsync({allowsRecording:true,playsInSilentMode:true,allowsBackgroundRecording:false});
   await recorder.prepareToRecordAsync();
   if(!alive.current||(AppState.currentState!=null&&AppState.currentState!=='active')){await recorder.stop().catch(()=>{});return;}
   recorder.record();recording.current=true;started.current=Date.now();setPhase('recording');timeout.current=setTimeout(()=>void stop(),MAX_VOICE_MS);
  }catch(e){if(alive.current)setError(e instanceof Error?e.message:translate('Could not access the microphone.'));}
  finally{busy.current=false;if(!recording.current){if(alive.current)setPhase('idle');void setAudioModeAsync({allowsRecording:false}).catch(()=>{});}}
 };
 const send=async()=>{if(!draft||disabled||busy.current)return;busy.current=true;setPhase('sending');setError('');try{if(await onSend(draft)){discardVoiceDraft(draft);draftRef.current=null;if(alive.current){setDraft(null);onClose();}}else if(alive.current){setError(translate('Voice message not confirmed. Retry to send the same recording.'));setPhase('ready');}}catch{if(alive.current){setError(translate('Voice message not confirmed. Retry to send the same recording.'));setPhase('ready');}}finally{busy.current=false;}};
 const clear=()=>{if(busy.current)return;if(recording.current){void stop(true);return;}if(draft)discardVoiceDraft(draft);draftRef.current=null;setDraft(null);setError('');setPhase('idle');onClose();};
 return <View style={{paddingHorizontal:12,paddingVertical:8,gap:8,backgroundColor:tone.surface}}>
  {error?<Text accessibilityRole="alert" style={{color:tone.muted,fontSize:12}}>{error}</Text>:null}
  <View style={{flexDirection:'row',alignItems:'center',gap:12}}>
   <Pressable accessibilityRole="button" accessibilityLabel={translate('Cancel recording')} disabled={phase==='sending'||phase==='starting'||phase==='stopping'} onPress={clear} style={{padding:8}}><ComposerIcon name="x" color={tone.muted}/></Pressable>
   {draft?<View style={{flex:1}}><VoicePlayback uri={draft.uri} duration={draft.duration_ms} tone={tone} translate={translate}/></View>:<Pressable accessibilityRole="button" accessibilityLabel={translate(phase==='recording'?'Stop recording':'Record voice message')} disabled={disabled||phase==='starting'||phase==='stopping'} onPress={()=>phase==='recording'?void stop():void start()} style={{flex:1,minHeight:44,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:8}}><ComposerIcon name="mic" color={tone.accent}/><Text style={{fontSize:14,color:tone.ink}}>{phase==='recording'?voiceTime(status.durationMillis)+' / 1:00':translate(phase==='starting'?'Opening microphone…':phase==='stopping'?'Saving recording…':'Tap to record')}</Text></Pressable>}
   {draft?<Pressable accessibilityRole="button" accessibilityLabel={translate('Send voice message')} disabled={disabled||phase==='sending'} onPress={()=>void send()} style={{padding:10}}>{phase==='sending'?<ActivityIndicator color={tone.accent}/>:<Text style={{color:tone.accent,fontSize:14}}>{translate('Send')}</Text>}</Pressable>:phase==='recording'?<Text style={{color:tone.accent,fontSize:12}}>{translate('Stop')}</Text>:null}
  </View>
 </View>;
}
function VoicePlayback({uri,resolveUri,duration,tone,translate}:{uri?:string;resolveUri?:()=>Promise<string>;duration:number;tone:Tone;translate:Translate}){
 const player=useAudioPlayer(uri??null),status=useAudioPlayerStatus(player);
 const [error,setError]=useState(false),[loading,setLoading]=useState(false);
 const alive=useRef(true),request=useRef(false),issuedAt=useRef(0),watchdog=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;clearTimeout(watchdog.current);};},[]);
 useEffect(()=>{if(status.playing||status.didJustFinish){clearTimeout(watchdog.current);setLoading(false);}},[status.playing,status.didJustFinish]);
 const play=async()=>{
  if(request.current)return;
  if(player.playing){clearTimeout(watchdog.current);player.pause();setLoading(false);return;}
  request.current=true;setError(false);setLoading(true);clearTimeout(watchdog.current);
  try{
   await setAudioModeAsync({allowsRecording:false,playsInSilentMode:true});
   if(!alive.current)return;
   if(resolveUri&&(error||!issuedAt.current||Date.now()-issuedAt.current>=240_000||status.didJustFinish)){
    const fresh=await resolveUri();if(!alive.current)return;
    player.replace(fresh);issuedAt.current=Date.now();
   }else if(status.didJustFinish||status.currentTime>=status.duration&&status.duration>0)await player.seekTo(0);
   if(!alive.current)return;
   player.play();
   watchdog.current=setTimeout(()=>{if(alive.current&&!player.playing){player.pause();issuedAt.current=0;setError(true);setLoading(false);}else if(alive.current){setLoading(false);}},12000);
  }catch{if(alive.current){issuedAt.current=0;setError(true);setLoading(false);}}
  finally{request.current=false;}
 };
 return <Pressable accessibilityRole="button" accessibilityLabel={translate(status.playing?'Pause voice message':error?'Voice message unavailable · Retry':'Play voice message')} disabled={loading&&!status.playing} onPress={()=>void play()} style={{flexDirection:'row',alignItems:'center',gap:8,minHeight:40,minWidth:120}}>
  {loading&&!status.playing?<ActivityIndicator size="small" color={tone.accent}/>:<Svg accessible={false} width={23} height={23} viewBox="0 0 24 24"><Path d={status.playing?'M9 5v14M15 5v14':'M8 5l12 7-12 7z'} strokeWidth={1.25} stroke={tone.ink} fill="none" strokeLinecap="round" strokeLinejoin="round"/></Svg>}<View style={{flex:1,gap:5}}><View style={{height:3,borderRadius:2,backgroundColor:tone.muted,overflow:'hidden'}}><View style={{height:3,backgroundColor:tone.accent,width:Math.min(100,100*status.currentTime/Math.max(.01,status.duration||duration/1000))+'%' as `${number}%`}}/></View><Text style={{fontSize:11,color:tone.ink}}>{error?translate('Voice message unavailable · Retry'):voiceTime(status.currentTime*1000)+' / '+voiceTime(duration)}</Text></View>
 </Pressable>;
}
export function VoiceMessage({body,conversationId,senderId,messageId,tone,translate=identity}:{body:string;conversationId:string;senderId:string;messageId:string;tone:Tone;translate?:Translate}){
 const note=readVoiceNote(body,conversationId,senderId,messageId);
 if(!note)return <Text style={{color:tone.muted,fontSize:12}}>{translate('Voice message unavailable')}</Text>;
 return <VoicePlayback key={note.path} resolveUri={async()=>{
  const {data,error}=await supabase.storage.from(VOICE_BUCKET).createSignedUrl(note.path,300);
  if(error||!data?.signedUrl)throw error??Error('Voice message unavailable');
  return data.signedUrl;
 }} duration={note.duration_ms} tone={tone} translate={translate}/>;
}
