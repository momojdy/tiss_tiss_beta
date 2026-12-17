import {useManagedScreenText} from '../../../../lib/useManagedAccountCopy';
import React,{useEffect,useRef,useState} from 'react';
import {Animated,Image,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {Glyph,Header,photos,type Palette} from '../profilePrimitives';

export type WardrobeMode='album'|'camera';
export function WardrobeSourceSheet({c,reduce,close,choose}:{c:Palette;reduce:boolean;close:()=>void;choose:(v:WardrobeMode)=>void}){
 const managed=useManagedScreenText('dictionary.account.me.wardrobeimportpreview');
 const insets=useSafeAreaInsets();const y=useRef(new Animated.Value(reduce?0:220)).current;
 useEffect(()=>{if(reduce){y.setValue(0);return;}const a=Animated.timing(y,{toValue:0,duration:230,useNativeDriver:true});a.start();return()=>a.stop();},[reduce,y]);
 return <View testID="wardrobe-source-sheet" style={[StyleSheet.absoluteFill,{zIndex:100,justifyContent:'flex-end',backgroundColor:'#0006'}]} accessibilityViewIsModal>
  <Pressable accessibilityRole="button" accessibilityLabel={managed("Dismiss media source")} style={StyleSheet.absoluteFill} onPress={close}/>
  <Animated.View style={{backgroundColor:c.surface,borderTopLeftRadius:20,borderTopRightRadius:20,paddingHorizontal:16,paddingTop:12,paddingBottom:insets.bottom+10,transform:[{translateY:y}]}}>
   {([['album','Upload from album','shirt'],['camera','Take a photo','camera']] as const).map(([mode,label,icon])=><Pressable key={mode} testID={'wardrobe-source-'+mode} accessibilityRole="button" onPress={()=>choose(mode)} style={{flexDirection:'row',alignItems:'center',minHeight:48,gap:12,borderBottomWidth:StyleSheet.hairlineWidth,borderColor:c.line}}><Glyph name={icon} color={c.ink} size={24}/><Text style={{fontSize:14,color:c.ink,fontWeight:'400'}}>{managed(label)}</Text></Pressable>)}
   <Pressable accessibilityRole="button" onPress={close} style={{marginTop:12,borderRadius:24,backgroundColor:c.raised,minHeight:44,justifyContent:'center',alignItems:'center'}}><Text style={{fontSize:14,color:c.ink}}>{managed("Cancel")}</Text></Pressable>
  </Animated.View>
 </View>;
}
export function WardrobeMediaPreview({c,mode,back,save,edit}:{c:Palette;mode:WardrobeMode;back:()=>void;save:(count:number)=>void;edit:()=>void}){
 const managed=useManagedScreenText('dictionary.account.me.wardrobeimportpreview');
 const {width}=useWindowDimensions();const insets=useSafeAreaInsets();const [chosen,setChosen]=useState<number[]>([]);const images=[0,1,9];
 return <View style={{flex:1,backgroundColor:c.bg}}><Header c={c} title={managed(mode==='album'?'Choose photos':'Take a photo')} back={back}/>
  <ScrollView contentContainerStyle={{padding:12,gap:12,paddingBottom:insets.bottom+12}}>
   {mode==='album'?<View style={{flexDirection:'row',flexWrap:'wrap',gap:6}}>{images.map(i=><Pressable key={i} accessibilityRole="button" accessibilityLabel={managed('Wardrobe photo {number}').replace('{number}',String(i+1))} accessibilityState={{selected:chosen.includes(i)}} onPress={()=>setChosen(p=>p.includes(i)?p.filter(x=>x!==i):[...p,i])} style={{width:(width-36)/3,aspectRatio:1,borderRadius:7,overflow:'hidden',borderWidth:chosen.includes(i)?2:0,borderColor:c.accent}}><Image source={photos[i]} style={{width:'100%',height:'100%'}}/>{chosen.includes(i)?<View style={{position:'absolute',right:4,top:4,backgroundColor:c.accent,borderRadius:10,padding:3}}><Glyph name="check" color="#fff" size={13}/></View>:null}</Pressable>)}</View>:<View style={{backgroundColor:'#24212A',height:240,borderRadius:10,alignItems:'center',justifyContent:'center',gap:12}}>{chosen.length?<Image source={photos[0]} style={{height:180,width:150,borderRadius:6}}/>:<Glyph name="camera" size={48} color="#fff"/>}<Pressable accessibilityRole="button" onPress={()=>setChosen([0])} style={{padding:10,borderRadius:22,backgroundColor:'#fff'}}><Text style={{color:'#24212A',fontSize:12}}>{managed(chosen.length?'Retake':'Simulate capture')}</Text></Pressable></View>}
   <Pressable testID="wardrobe-import-confirm" accessibilityRole="button" accessibilityState={{disabled:!chosen.length}} disabled={!chosen.length} onPress={()=>save(chosen.length)} style={{backgroundColor:chosen.length?c.accent:c.raised,padding:13,borderRadius:20,alignItems:'center'}}><Text style={{color:chosen.length?'#fff':c.muted,fontSize:13}}>{managed('Import photos')}{chosen.length?' ('+chosen.length+')':''}</Text></Pressable>
   <Pressable onPress={edit} accessibilityRole="button" style={{padding:12,alignItems:'center'}}><Text style={{fontSize:12,color:c.muted}}>{managed('Edit wardrobe details')}</Text></Pressable>
  </ScrollView>
 </View>;
}
