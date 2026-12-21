import React,{useEffect,useRef,useState} from 'react';
import {ActivityIndicator,AppState,Linking,Pressable,StatusBar,StyleSheet,Text,View} from 'react-native';
import {CameraView,useCameraPermissions} from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import {MaterialCommunityIcons as Icon} from '@expo/vector-icons';
import {SafeAreaView} from 'react-native-safe-area-context';
import {generalShoppingText} from '../../../lib/generalShoppingCopy';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import {MAGENTA} from './homeConstants';

type Props={enabled:boolean;offline:boolean;onClose:()=>void;onSelected:(asset:ImagePicker.ImagePickerAsset)=>void};

/** The photo-search entry is the actual camera, not a camera/gallery chooser. */
export function HomePhotoCamera({enabled,offline,onClose,onSelected}:Props){
 const {locale}=useWantissLanguage(),t=(label:string)=>generalShoppingText(label,locale);
 const [permission,requestPermission,getPermission]=useCameraPermissions();
 const [active,setActive]=useState(AppState.currentState!=='background'&&AppState.currentState!=='inactive');
 const [ready,setReady]=useState(false),[torch,setTorch]=useState(false);
 const [pending,setPending]=useState<'capture'|'gallery'|null>(null);
 const [notice,setNotice]=useState(''),[mountFailed,setMountFailed]=useState(false);
 const camera=useRef<CameraView>(null),alive=useRef(true),locked=useRef(false),asked=useRef(false);
 useEffect(()=>{alive.current=true;return()=>{alive.current=false;};},[]);
 useEffect(()=>{
  const sub=AppState.addEventListener('change',state=>{
   setActive(state==='active');
   if(state!=='active')setReady(false);
   else void getPermission().catch(()=>undefined);
  });
  return()=>sub.remove();
 },[getPermission]);
 useEffect(()=>{
  if(!enabled||!permission||permission.granted||!permission.canAskAgain||asked.current)return;
  asked.current=true;
  void requestPermission().catch(()=>{if(alive.current)setNotice('Camera permission is required.');});
 },[enabled,permission,requestPermission]);
 const authorize=()=>{
  setNotice('');
  if(permission?.canAskAgain)void requestPermission().catch(()=>{if(alive.current)setNotice('Camera permission is required.');});
  else void Linking.openSettings().catch(()=>{if(alive.current)setNotice('Camera permission is required.');});
 };
 const select=async(source:'capture'|'gallery')=>{
  if(!enabled||locked.current||source==='capture'&&(!ready||!camera.current))return;
  locked.current=true;setPending(source);setNotice('');
  try{
   let asset:ImagePicker.ImagePickerAsset|undefined;
   if(source==='capture'){
    const photo=await camera.current?.takePictureAsync({quality:.85});
    if(photo?.uri&&photo.width>0&&photo.height>0)asset={uri:photo.uri,width:photo.width,height:photo.height,type:'image'};
    else if(alive.current)setNotice('This input could not be read. Try again.');
   }else{
    setReady(false);
    const result=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:false});
    if(!result.canceled)asset=result.assets?.[0];
   }
   if(alive.current&&asset?.uri&&asset.width>0&&asset.height>0)onSelected(asset);
  }catch{
   if(alive.current)setNotice(source==='gallery'?'Could not open your photo library. Try again.':'This input could not be read. Try again.');
  }finally{
   locked.current=false;
   if(alive.current)setPending(null);
  }
 };
 const live=enabled&&active&&permission?.granted&&pending!=='gallery'&&!mountFailed;
 return <View style={s.root} testID="home-photo-camera">
  <StatusBar barStyle="light-content" backgroundColor="#000" />
  {live?<CameraView ref={camera} facing="back" enableTorch={torch} style={StyleSheet.absoluteFill}
   onCameraReady={()=>setReady(true)} onMountError={()=>{setReady(false);setMountFailed(true);}}/>:null}
  <SafeAreaView edges={['top','bottom']} style={s.controls} pointerEvents="box-none">
   <View style={s.top} pointerEvents="box-none">
    <Pressable accessibilityRole="button" accessibilityLabel={t('Cancel')} onPress={onClose} style={s.round} testID="visual-camera-close"><Icon name="close" size={27} color="#fff"/></Pressable>
    {permission?.granted&&!mountFailed?<Pressable accessibilityRole="button" accessibilityLabel={t('Flash')} accessibilityState={{selected:torch}} onPress={()=>setTorch(v=>!v)} style={s.round}><Icon name={torch?'flash':'flash-off'} size={24} color="#fff"/></Pressable>:null}
   </View>
   <View style={s.center} pointerEvents="box-none">
    {!enabled?<Text style={s.message}>{t(offline?'Reconnect to search.':'Choose a shopping country to search.')}</Text>
    :permission&&!permission.granted?<View style={s.permission}>
     <Text style={s.message}>{t('Camera permission is required.')}</Text>
     <Pressable accessibilityRole="button" onPress={authorize} style={s.permissionButton}><Text style={s.action}>{t('Open camera')}</Text></Pressable>
    </View>:mountFailed?<View style={s.permission}>
     <Text style={s.message}>{t('This input could not be read. Try again.')}</Text>
     <Pressable accessibilityRole="button" onPress={()=>{setReady(false);setMountFailed(false);}} style={s.permissionButton}><Text style={s.action}>{t('Retry')}</Text></Pressable>
    </View>:!ready&&pending!=='gallery'?<ActivityIndicator color="#fff"/>:null}
   </View>
   {notice?<Text accessibilityLiveRegion="polite" style={[s.message,{marginHorizontal:28,marginBottom:14}]}>{t(notice)}</Text>:null}
   <View style={s.bottom}>
    <View style={s.side}><Pressable accessibilityRole="button" accessibilityLabel={t('Choose from photos')} disabled={!enabled||!!pending} onPress={()=>void select('gallery')} style={s.round} testID="visual-camera-gallery"><Icon name="image-multiple-outline" color="#fff" size={25}/></Pressable>
     <Text numberOfLines={2} style={s.caption}>{t('Choose from photos')}</Text></View>
    <Pressable accessibilityRole="button" accessibilityLabel={t('Take a photo')} disabled={!live||!ready||!!pending} onPress={()=>void select('capture')} style={[s.shutter,{opacity:live&&ready&&!pending?1:.45}]} testID="visual-camera-shutter">
     {pending==='capture'?<ActivityIndicator color={MAGENTA}/>:<View style={s.shutterCenter}/>}
    </Pressable>
    <View style={s.side}/>
   </View>
  </SafeAreaView>
 </View>;
}
const s=StyleSheet.create({
 root:{flex:1,backgroundColor:'#000'},
 controls:{flex:1},
 top:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:15,paddingTop:7},
 round:{height:46,width:46,borderRadius:23,alignItems:'center',justifyContent:'center',backgroundColor:'#0008'},
 center:{flex:1,alignItems:'center',justifyContent:'center',paddingHorizontal:22},
 permission:{alignItems:'center',gap:14},
 message:{fontSize:15,color:'#fff',textAlign:'center',backgroundColor:'#0008',padding:10,borderRadius:8},
 permissionButton:{minHeight:44,paddingHorizontal:20,borderRadius:22,backgroundColor:MAGENTA,alignItems:'center',justifyContent:'center'},
 action:{color:'#fff',fontSize:15,fontWeight:'500'},
 bottom:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:'#0008',paddingHorizontal:15,paddingVertical:15},
 side:{width:96,alignItems:'center',gap:5},
 caption:{color:'#fff',fontSize:10,textAlign:'center'},
 shutter:{width:74,height:74,borderRadius:37,borderWidth:3,borderColor:'#fff',alignItems:'center',justifyContent:'center'},
 shutterCenter:{height:58,width:58,borderRadius:29,backgroundColor:'#fff'},
});
