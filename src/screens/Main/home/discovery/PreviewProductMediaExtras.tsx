import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React,{useEffect,useState} from 'react';
import {AppState,Pressable,StyleSheet,Text,View} from 'react-native';
import {Feather} from '@expo/vector-icons';
import {colors,PreviewImage} from './PreviewPrimitives';
import {getPreviewGarmentSizeOption} from './PreviewProductDeepSections';
import {previewCampaignEnd,previewRepeatPicks,storeCampaignSeconds,storeCampaignLabel} from './previewStorefrontModel';
import {BodyFigure,BodyAvatarEditor,useProfilePreview} from '../../profilePreview/ProfilePreviewContext';
import {palette} from '../../profilePreview/profilePrimitives';
import {useMainAppearance} from '../../../../shared/appearance/useAppearance';
import type {PreviewProduct,PreviewSelection} from './previewTypes';

function useForeground(){
 const [foreground,setForeground]=useState(AppState.currentState===null||AppState.currentState==='active');
 useEffect(()=>{const sub=AppState.addEventListener('change',value=>setForeground(value==='active'));return ()=>sub.remove();},[]);
 return foreground;
}

/** No actual video source exists. The player demonstrably plays sample photos. */
export function PreviewProductMotion({product,start,onPhoto}:{product:PreviewProduct;start:number;onPhoto:(index:number)=>void}){
 const {styles:s,colors}=useTheme();
 const count=product.images.length;
 const [frame,setFrame]=useState(()=>Math.max(0,Math.min(count-1,start)));
 const [playing,setPlaying]=useState(false);
 const foreground=useForeground();
 useEffect(()=>{
  if(!playing||!foreground||count<2)return;
  const timer=setInterval(()=>setFrame(previous=>(previous+1)%count),1800);
  return ()=>clearInterval(timer);
 },[playing,foreground,count]);
 return <View style={s.content} testID="preview-product-motion-player">
  <View style={s.media}><PreviewImage source={product.images[frame]??product.images[0]} style={s.image} contentFit="contain" showSkeleton/>
   <Text style={s.mediaLabel}>PHOTO MOTION PREVIEW</Text>
  </View>
  <View style={s.controls}>
   <Pressable testID="preview-motion-play" accessibilityRole="button" accessibilityLabel={playing?'Pause photo preview':'Play photo preview'} disabled={count<2} onPress={()=>setPlaying(value=>!value)} style={s.control}><Feather name={playing?'pause':'play'} size={20} color={colors.ink}/></Pressable>
   <View style={s.timeline}>{product.images.map((_source,index)=><Pressable key={index} accessibilityRole="button" accessibilityLabel={'Show photo '+(index+1)} accessibilityState={{selected:frame===index}} onPress={()=>{setPlaying(false);setFrame(index);}} style={s.timelineTouch}><View style={[s.progress,frame===index&&s.selectedProgress]}/></Pressable>)}</View>
   <View accessible accessibilityLabel="Silent photo preview; no audio available" style={s.control}><Feather name="volume-x" size={19} color={colors.muted}/></View>
  </View>
  <Text style={s.note}>{frame+1} / {count} · Silent sequence of existing sample photos. No actual video or audio track is available.</Text>
  <Pressable accessibilityRole="button" onPress={()=>onPhoto(frame)} style={s.primary}><Text style={s.primaryText}>View this photo</Text></Pressable>
 </View>;
}
export function PreviewTryOnDesign({product,selection,onChoose}:{product:PreviewProduct;selection:PreviewSelection;onChoose:(id:string,value:string)=>void}){
 const {styles:s}=useTheme();
 const size=getPreviewGarmentSizeOption(product);
 const choices=size?[size]:product.options.slice(0,1);
 const [draft,setDraft]=useState(()=>({...selection.options}));
 const {avatar,saveAvatar}=useProfilePreview();const {dark}=useMainAppearance();const c=palette(dark);const [editingAvatar,setEditingAvatar]=useState(false);
 return <View testID="preview-product-try-on" style={s.content}>
  {editingAvatar?<BodyAvatarEditor c={c} initial={avatar} onSave={value=>{saveAvatar(value);setEditingAvatar(false);}}/>:<><View style={{flexDirection:'row',alignItems:'center',gap:10,backgroundColor:c.pink,borderRadius:8,padding:10}}><BodyFigure avatar={avatar??undefined} width={112} height={214}/><View style={{flex:1}}><PreviewImage source={product.images[selection.mediaIndex]??product.images[0]} style={s.fitImage} contentFit="contain" showSkeleton/><Text style={s.note}>{avatar?'Your saved preview avatar':'Sample body avatar'}</Text></View></View><Pressable accessibilityRole="button" onPress={()=>setEditingAvatar(true)} style={s.primary}><Text style={s.primaryText}>{avatar?'Edit my avatar':'Create my avatar'}</Text></Pressable></> }
  <Text style={s.title}>Explore the look</Text>
  <Text style={s.note}>Design preview: your avatar and the selected product are shown together. No virtual fitting, camera or personal image processing is connected.</Text>
  {choices.map(option=><View key={option.id} style={s.content}><Text style={s.title}>{option.label}</Text><View style={s.choices}>{option.values.map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:draft[option.id]===value}} accessibilityLabel={option.label+': '+value} onPress={()=>setDraft(previous=>({...previous,[option.id]:value}))} style={[s.choice,draft[option.id]===value&&s.selectedChoice]}><Text style={s.copy}>{value}</Text></Pressable>)}</View></View>)}
  {choices[0]?.values.length?<Pressable accessibilityRole="button" onPress={()=>onChoose(choices[0].id,draft[choices[0].id]??choices[0].values[0])} style={s.primary}><Text style={s.primaryText}>Keep this option</Text></Pressable>:null}
 </View>;
}
export function PreviewProductCampaign({product,active,onOffer}:{product:PreviewProduct;active:boolean;onOffer:()=>void}){
 const {styles:s,colors}=useTheme();
 const [end]=useState(()=>previewCampaignEnd(product,Date.now()));
 const [remaining,setRemaining]=useState(()=>storeCampaignSeconds(end??0,Date.now()));
 const foreground=useForeground();
 useEffect(()=>{
  if(end===null||!active||!foreground)return;
  const update=()=>setRemaining(storeCampaignSeconds(end,Date.now()));
  update();const timer=setInterval(update,1000);return ()=>clearInterval(timer);
 },[end,active,foreground]);
 if(end===null)return null;
 return <Pressable testID="preview-product-campaign" accessibilityRole="button" accessibilityLabel="View sample campaign offer" onPress={onOffer} style={s.campaign}><Feather name="clock" color={colors.accent} size={12}/><Text numberOfLines={1} style={s.campaignText}>{remaining>0?'Sample offer ends in '+storeCampaignLabel(remaining):'Sample campaign ended'}</Text><Feather name="chevron-right" color={colors.accent} size={12}/></Pressable>;
}
export function PreviewPopularity({product}:{product:PreviewProduct}){
 const {styles:s}=useTheme();
 const repeats=previewRepeatPicks(product);
 return repeats>0?<Text testID="preview-product-repeat-picks" numberOfLines={1} style={s.popularity}>{repeats.toLocaleString('en-PH')} sample repeat picks</Text>:null;
}
const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({
 content:{gap:10},media:{aspectRatio:1.4,backgroundColor:colors.soft,borderRadius:6,overflow:'hidden'},image:{width:'100%',height:'100%'},
 mediaLabel:{position:'absolute',top:8,left:8,paddingHorizontal:7,paddingVertical:4,backgroundColor:'rgba(35,23,33,.65)',borderRadius:4,fontSize:9,color:'#fff'},
 controls:{flexDirection:'row',alignItems:'center',gap:9},control:{width:40,height:40,alignItems:'center',justifyContent:'center'},
 timeline:{flex:1,flexDirection:'row',gap:4},timelineTouch:{flex:1,height:36,justifyContent:'center'},progress:{height:3,borderRadius:2,backgroundColor:colors.line},selectedProgress:{backgroundColor:colors.accent},
 note:{fontSize:11,lineHeight:16,color:colors.muted},title:{fontSize:13,fontWeight:'500',color:colors.ink},copy:{fontSize:12,color:colors.ink},
 primary:{backgroundColor:colors.accent,minHeight:42,borderRadius:9,alignItems:'center',justifyContent:'center'},primaryText:{color:'#fff',fontSize:13,fontWeight:'500'},
 fitImage:{width:'100%',aspectRatio:1.4,backgroundColor:colors.soft,borderRadius:5},
 choices:{flexDirection:'row',flexWrap:'wrap',gap:6},choice:{borderWidth:.5,borderColor:colors.line,paddingHorizontal:12,paddingVertical:9,borderRadius:5},selectedChoice:{borderColor:colors.accent,backgroundColor:colors.blush},
 campaign:{flexDirection:'row',alignItems:'center',alignSelf:'flex-start',gap:4,minHeight:24},campaignText:{fontSize:10,color:colors.accent},popularity:{fontSize:10,lineHeight:15,color:colors.muted,marginTop:3},
});
