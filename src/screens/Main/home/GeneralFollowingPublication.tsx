import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,Alert,Pressable,ScrollView,Text,TextInput,View} from 'react-native';
import {discoverGeneralProducts,generalOperationId,generalMoney,type GeneralProduct} from '../../../lib/generalCommerce';
import {isFavsStreamUrl,publishFavs,setFavsStream,readMyFavs,withdrawFavs,readFavsReview,moderateFavs,type FavsOwnPost,type FavsReview} from '../../../lib/generalFavs';
import type {PublicationKind,PublicationLayout} from './discovery/previewFollowingModel';
import {FollowingPanel} from './discovery/PreviewFollowingActionsSheet';
import {FollowingIcon} from './discovery/PreviewFollowingPost';
import {colors as baseColors} from './discovery/PreviewPrimitives';
import {followingFeedStyles} from './discovery/PreviewFollowingFeed';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';

type SheetProps={marketId:string;onClose:()=>void;onChanged:()=>void;reducedMotion:boolean};
const kinds:readonly PublicationKind[]=['merchant','creator','buyer'];
const layouts:readonly PublicationLayout[]=['portrait','mosaic2','mosaic3','prices'];
const labels:Record<PublicationKind,string>={merchant:'Shop update',creator:'Creator post',buyer:'Verified buyer story'};
const layoutLabels:Record<PublicationLayout,string>={portrait:'Portrait',mosaic2:'Two columns',mosaic3:'Three columns',prices:'Price grid'};

export function GeneralPublicationComposer({marketId,onClose,onChanged,reducedMotion}:SheetProps){
 const {styles:s,colors}=useCommerceTheme(followingFeedStyles,baseColors);
 const [query,setQuery]=useState(''),[rows,setRows]=useState<GeneralProduct[]>([]),[selected,setSelected]=useState<GeneralProduct[]>([]);
 const [kind,setKind]=useState<PublicationKind>('creator'),[layout,setLayout]=useState<PublicationLayout>('portrait');
 const [streamUrl,setStreamUrl]=useState('');
 const [caption,setCaption]=useState(''),[seasonal,setSeasonal]=useState(false),[teaser,setTeaser]=useState(false),[loading,setLoading]=useState(false),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const sequence=useRef(0),operation=useRef(generalOperationId()),locked=useRef(false);
 const input={borderWidth:.5,borderColor:colors.line,borderRadius:5,padding:10,color:colors.ink,fontSize:13};
 const search=async()=>{
  const ticket=++sequence.current;setLoading(true);setError('');
  try{const result=await discoverGeneralProducts(marketId,{query:query.trim()});if(ticket===sequence.current)setRows(result);}
  catch{if(ticket===sequence.current)setError('Could not load products. Try again.');}
  finally{if(ticket===sequence.current)setLoading(false);}
 };
 useEffect(()=>()=>{sequence.current++;},[]);
 const toggle=(product:GeneralProduct)=>{
  setError('');
  if(selected.some(row=>row.id===product.id)){setSelected(value=>value.filter(row=>row.id!==product.id));return;}
  if(selected.length>=6||selected.some(row=>row.business_id!==product.business_id)){setError('Choose up to six products from the same shop.');return;}
  setSelected(value=>[...value,product]);
 };
 const submit=async()=>{
  if(locked.current||!selected.length||!caption.trim())return;
  if(kind==='merchant'&&streamUrl.trim()&&!isFavsStreamUrl(streamUrl.trim())){setError('Enter an official YouTube Live or Twitch broadcast URL.');return;}
  locked.current=true;setBusy(true);setError('');
  try{await publishFavs(marketId,operation.current,selected.map(row=>row.id),caption.trim(),kind,layout,seasonal,teaser,kind==='merchant'?streamUrl.trim()||null:null);onChanged();onClose();}
  catch(e){const message=String((e as {message?:string})?.message??'');setError(message.includes('VERIFIED_PURCHASE')?'A buyer story requires a delivered, paid purchase of each selected product.':message.includes('MERCHANT_REQUIRED')?'Only authorized members of this shop can publish shop updates.':'Could not submit this publication. Please try again.');}
  finally{locked.current=false;setBusy(false);}
 };
 return <FollowingPanel title="Create publication" onClose={()=>{if(!busy)onClose();}} reducedMotion={reducedMotion} testID="general-favs-compose">
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:16,paddingBottom:20,gap:10}}>
   <Text style={s.filterText}>Publication type</Text>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{kinds.map(value=><Pressable key={value} accessibilityRole="button" accessibilityState={{selected:kind===value}} onPress={()=>setKind(value)} disabled={busy} style={[s.filter,value===kind&&s.selectedFilter]}><Text style={s.filterText}>{labels[value]}</Text></Pressable>)}</View>
   <Text style={s.filterText}>Products</Text>
   <View style={{flexDirection:'row',gap:6}}><TextInput accessibilityLabel="Search General products" placeholder="Search products" placeholderTextColor={colors.muted} value={query} onChangeText={setQuery} onSubmitEditing={()=>void search()} style={[input,{flex:1}]} editable={!busy}/><Pressable disabled={loading||busy} onPress={()=>void search()} style={[s.filter,s.selectedFilter]}><Text style={s.filterText}>Search</Text></Pressable></View>
   {loading?<ActivityIndicator color={colors.accent}/>:null}
   {selected.map(product=><Pressable key={product.id} style={[s.filter,s.selectedFilter]} onPress={()=>toggle(product)} disabled={busy}><Text numberOfLines={1} style={{...s.filterText,flex:1}}>{product.title}</Text><FollowingIcon name="close" size={14}/></Pressable>)}
   {rows.filter(product=>!selected.some(row=>row.id===product.id)).map(product=><Pressable key={product.id} onPress={()=>toggle(product)} disabled={busy} style={{paddingVertical:9,borderBottomWidth:.5,borderColor:colors.line}}><Text style={s.filterText}>{product.title}</Text><Text style={s.previewText}>{product.merchant_name} · {generalMoney(product.price_minor,product.currency)}</Text></Pressable>)}
   {kind==='merchant'?<><Text style={s.filterText}>Broadcast link (optional)</Text><TextInput accessibilityLabel="Live broadcast URL" placeholder="YouTube Live or Twitch URL" placeholderTextColor={colors.muted} autoCapitalize="none" keyboardType="url" value={streamUrl} onChangeText={setStreamUrl} editable={!busy} style={input}/></>:null}
   <Text style={s.filterText}>Caption</Text><TextInput accessibilityLabel="Publication caption" value={caption} onChangeText={setCaption} multiline maxLength={1000} editable={!busy} style={[input,{minHeight:90,textAlignVertical:'top'}]}/>
   <Text style={s.filterText}>Layout</Text><View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{layouts.map(value=><Pressable key={value} accessibilityRole="button" accessibilityState={{selected:layout===value}} onPress={()=>setLayout(value)} disabled={busy} style={[s.filter,value===layout&&s.selectedFilter]}><Text style={s.filterText}>{layoutLabels[value]}</Text></Pressable>)}</View>
   <Pressable accessibilityRole="checkbox" accessibilityState={{checked:seasonal}} onPress={()=>setSeasonal(v=>!v)} disabled={busy} style={[s.filter,seasonal&&s.selectedFilter]}><Text style={s.filterText}>{seasonal?'✓ ':''}Seasonal publication</Text></Pressable>
   <Pressable accessibilityRole="checkbox" accessibilityState={{checked:teaser}} onPress={()=>setTeaser(v=>!v)} disabled={busy} style={[s.filter,teaser&&s.selectedFilter]}><Text style={s.filterText}>{teaser?'✓ ':''}Upcoming publication</Text></Pressable>
   {error?<Text accessibilityRole="alert" style={{color:colors.red,fontSize:12}}>{error}</Text>:null}
   <Pressable accessibilityRole="button" disabled={busy||!caption.trim()||!selected.length} onPress={()=>void submit()} style={[s.filter,s.selectedFilter,{opacity:busy||!caption.trim()||!selected.length?0.5:1}]}><Text style={s.filterText}>{busy?'Submitting…':'Submit for review'}</Text></Pressable>
  </ScrollView>
 </FollowingPanel>;
}
export function GeneralMyPublications({marketId,onClose,onChanged,reducedMotion}:SheetProps){
 const {styles:s,colors}=useCommerceTheme(followingFeedStyles,baseColors);
 const [rows,setRows]=useState<FavsOwnPost[]|null>(null),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const alive=useRef(true);
 const load=async()=>{setError('');try{const value=await readMyFavs(marketId);if(alive.current)setRows(value);}catch{if(alive.current)setError('Could not load your publications.');}};
 useEffect(()=>{alive.current=true;void load();return()=>{alive.current=false;};},[marketId]);
 const stream=(row:FavsOwnPost)=>{
  const execute=async()=>{if(busy)return;setBusy(true);try{await setFavsStream(marketId,row.id,!row.live_active);await load();onChanged();}catch{setError('Could not update the broadcast.');}finally{if(alive.current)setBusy(false);}};
  if(row.live_active)void execute();else Alert.alert('Start live broadcast?','Confirm that your approved broadcast is already running. The badge expires after two hours.',[{text:'Cancel',style:'cancel'},{text:'Start live',onPress:()=>void execute()}]);
 };
 const withdraw=async(id:string)=>{if(busy)return;setBusy(true);try{if(!await withdrawFavs(marketId,id))throw Error();await load();onChanged();}catch{setError('Could not withdraw this publication.');}finally{if(alive.current)setBusy(false);}};
 return <FollowingPanel title="My publications" onClose={onClose} reducedMotion={reducedMotion} testID="general-favs-my-posts">
  <ScrollView contentContainerStyle={{padding:16,gap:12}}>
   {!rows&&!error?<ActivityIndicator color={colors.accent}/>:null}
   {rows?.map(row=><View key={row.id} style={{gap:5,paddingBottom:8,borderBottomWidth:.5,borderColor:colors.line}}><Text style={s.filterText}>{row.caption}</Text><Text style={s.previewText}>{row.state}{row.live_active?' · Live':''}</Text>{row.state==='approved'&&row.live_url?<Pressable disabled={busy} onPress={()=>stream(row)}><Text style={[s.filterText,{color:colors.accent}]}>{row.live_active?'End live':'Start live'}</Text></Pressable>:null}{row.moderation_reason&&row.state==='rejected'?<Text style={s.previewText}>{row.moderation_reason}</Text>:null}<Pressable disabled={busy} onPress={()=>void withdraw(row.id)}><Text style={[s.filterText,{color:colors.accent}]}>Withdraw</Text></Pressable></View>)}
   {rows?.length===0?<Text style={s.info}>No publications yet.</Text>:null}
   {error?<><Text accessibilityRole="alert" style={s.filterText}>{error}</Text><Pressable onPress={()=>void load()}><Text style={s.link}>Retry</Text></Pressable></>:null}
  </ScrollView>
 </FollowingPanel>;
}
export function GeneralPublicationModeration({marketId,onClose,onChanged,reducedMotion}:SheetProps){
 const {styles:s,colors}=useCommerceTheme(followingFeedStyles,baseColors);
 const [review,setReview]=useState<FavsReview|null>(null),[reason,setReason]=useState(''),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 const alive=useRef(true);
 const load=async()=>{setError('');try{const result=await readFavsReview(marketId);if(alive.current)setReview(result);}catch{if(alive.current)setError('Moderation is unavailable.');}};
 useEffect(()=>{alive.current=true;void load();return()=>{alive.current=false;};},[marketId]);
 const resolve=async(id:string,kind:'post'|'comment',decision:'approve'|'reject'|'dismiss')=>{
  if(busy||reason.trim().length<3)return;setBusy(true);setError('');
  try{await moderateFavs(marketId,id,kind,decision,reason.trim());setReason('');await load();onChanged();}
  catch{setError('Could not save the moderation decision.');}finally{if(alive.current)setBusy(false);}
 };
 const action=(id:string,kind:'post'|'comment',decision:'approve'|'reject'|'dismiss',label:string)=><Pressable disabled={busy||reason.trim().length<3} onPress={()=>void resolve(id,kind,decision)} style={[s.filter,s.selectedFilter]}><Text style={s.filterText}>{label}</Text></Pressable>;
 return <FollowingPanel title="Publication moderation" onClose={onClose} reducedMotion={reducedMotion} testID="general-favs-moderation">
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,gap:10}}>
   {!review&&!error?<ActivityIndicator color={colors.accent}/>:null}
   <TextInput accessibilityLabel="Moderation reason" placeholder="Reason for decision" placeholderTextColor={colors.muted} value={reason} onChangeText={setReason} maxLength={500} style={{borderWidth:.5,borderColor:colors.line,padding:10,borderRadius:5,color:colors.ink}}/>
   {review?.pending.map(row=><View key={row.id} style={{gap:6}}><Text style={s.filterText}>{row.caption}</Text><Text style={s.previewText}>{labels[row.kind]}</Text>{row.live_url?<Text selectable style={s.previewText}>{row.live_url}</Text>:null}<View style={{flexDirection:'row',gap:6}}>{action(row.id,'post','approve','Approve')}{action(row.id,'post','reject','Reject')}</View></View>)}
   {review?.reports.map((row,index)=><View key={row.target_id+index} style={{gap:6}}><Text style={s.filterText}>{row.content}</Text><Text style={s.previewText}>{row.reason}</Text><View style={{flexDirection:'row',gap:6}}>{action(row.target_id,row.target_kind,'dismiss','Dismiss report')}{action(row.target_id,row.target_kind,'reject',row.target_kind==='comment'?'Remove comment':'Remove publication')}</View></View>)}
   {review&&!review.pending.length&&!review.reports.length?<Text style={s.info}>No publications or reports awaiting review.</Text>:null}
   {error?<Text accessibilityRole="alert" style={s.filterText}>{error}</Text>:null}
  </ScrollView>
 </FollowingPanel>;
}
