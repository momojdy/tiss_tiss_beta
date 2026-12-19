import React,{useEffect,useRef,useState} from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text } from 'react-native';
import { Camera, CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import {findGeneralPhoto,type GeneralVisualResults,type GeneralProduct} from '../../../lib/generalCommerce';
import {GeneralProductGrid} from './GeneralShopping';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GoodiesDiscoveryCards } from '../../../lib/GoodiesDiscoveryCards';
import { makeGoodiesIntent,type GoodiesDiscoveryIntent } from '../../../lib/homeGoodiesDiscovery';
import { listingPhotoSignature,parseListingScan,readHomeListingLookup,type ListingLookup } from '../../../lib/homeListingLookup';
import type { HomeSearchPage } from '../../../lib/homeSearch';
import { useHome } from './HomeContentContext';
import { MAGENTA,F_INTER } from './homeConstants';
import {useMainAppearance} from '../../../shared/appearance/useAppearance';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';

type Props={mode:'scan'|'photo';marketId?:string;offline:boolean;embedded?:boolean;initialAsset?:ImagePicker.ImagePickerAsset;initialPhoto?:string;onRememberPhoto?:(jpeg:string)=>void;onClose:()=>void;onOpen?:(intent:GoodiesDiscoveryIntent)=>void;onOpenGeneral?:(product:GeneralProduct)=>void};

export function HomeSearchCapture({mode,marketId,offline,embedded=false,initialAsset,initialPhoto,onRememberPhoto,onClose,onOpen,onOpenGeneral}:Props){
  const {copy}=useHome();
  const {dark}=useMainAppearance();
  const tint=dark?MAIN_DARK.accent:MAGENTA;
  const [permission,requestPermission]=useCameraPermissions();
  const [scanning,setScanning]=useState(false);
  const [busy,setBusy]=useState(false);
  const [notice,setNotice]=useState('');
  const [visual,setVisual]=useState<GeneralVisualResults>();
  const [visualError,setVisualError]=useState(false);
  const [found,setFound]=useState<{page:HomeSearchPage;deadline:number}>();
  const alive=useRef(true);
  const lock=useRef(false);
  const request=useRef<AbortController|null>(null);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;request.current?.abort();};},[]);
  useEffect(()=>{
    if(!found)return;
    const timer=setTimeout(()=>{setFound(undefined);setNotice('These results expired. Try again.');},Math.max(1,found.deadline-performance.now()));
    return()=>clearTimeout(timer);
  },[found]);

  const lookup=async(value:ListingLookup)=>{
    if(!marketId||offline)return;
    const controller=new AbortController();
    request.current=controller;
    const start=performance.now();
    const timeout=setTimeout(()=>{
      if(alive.current&&request.current===controller)setNotice('Search timed out. Try again.');
      controller.abort();
    },8000);
    try{
      const page=await readHomeListingLookup(marketId,value,controller.signal);
      if(!alive.current||controller.signal.aborted)return;
      const deadline=start+Date.parse(page.validUntil)-Date.parse(page.serverTime);
      if(deadline<=performance.now()){setNotice('These results expired. Try again.');return;}
      if(page.entries.length)setFound({page,deadline});
      else setNotice(mode==='scan'?'No eligible listing matches this code.':'No exact listing matches this photo.');
    }catch{
      if(alive.current&&!controller.signal.aborted)setNotice('Search could not load. Try again.');
    }finally{clearTimeout(timeout);}
  };

  const run=async(action:()=>Promise<void>)=>{
    if(lock.current||!marketId||offline)return;
    lock.current=true;setBusy(true);setNotice('');setFound(undefined);setVisual(undefined);setVisualError(false);
    try{await action();}
    catch{if(alive.current)setNotice('This input could not be read. Try again.');}
    finally{lock.current=false;if(alive.current)setBusy(false);}
  };
  const scan=({type,data}:BarcodeScanningResult)=>{
    if(lock.current)return;
    setScanning(false);
    const value=parseListingScan(type,data);
    if(!value){setNotice('Use a verified Wantiss listing QR code or a supported barcode.');return;}
    void run(()=>lookup(value));
  };
  const searchPhoto=async(asset:ImagePicker.ImagePickerAsset)=>{
    const uri=asset.uri;
    const original=async()=>{try{const signature=await listingPhotoSignature(uri);if(alive.current)await lookup({mode:'image',value:signature});}catch{if(alive.current&&!onOpenGeneral)setNotice('This photo could not be read. Try again.');}};
    const general=async()=>{
      if(!onOpenGeneral||!marketId)return;
      try{
        const resize=asset.width>=asset.height?{width:Math.min(768,asset.width)}:{height:Math.min(768,asset.height)};
        const image=await ImageManipulator.manipulateAsync(uri,[{resize}],{format:ImageManipulator.SaveFormat.JPEG,compress:0.78,base64:true});
        if(!image.base64||image.base64.length>690000)throw Error('IMAGE_SIZE');
        const result=await findGeneralPhoto(marketId,image.base64);
        if(alive.current){
          setVisual(result);
          if(onRememberPhoto){
            if(image.base64.length<=340000)onRememberPhoto(image.base64);
            else try{
              const smallResize=asset.width>=asset.height?{width:Math.min(384,asset.width)}:{height:Math.min(384,asset.height)};
              const small=await ImageManipulator.manipulateAsync(uri,[{resize:smallResize}],{format:ImageManipulator.SaveFormat.JPEG,compress:0.67,base64:true});
              if(alive.current&&small.base64&&small.base64.length<=340000)onRememberPhoto(small.base64);
            }catch{/* History retention must not turn successful visual search into an error. */}
          }
        }
      }catch{if(alive.current)setVisualError(true);}
    };
    await Promise.allSettled([original(),general()]);
  };
  const take=(camera:boolean)=>void run(async()=>{
    if(camera){
      const grant=await ImagePicker.requestCameraPermissionsAsync();
      if(!grant.granted){setNotice('Camera permission is required.');return;}
    }
    const chosen=await (camera?ImagePicker.launchCameraAsync:ImagePicker.launchImageLibraryAsync)({mediaTypes:['images'],allowsMultipleSelection:false});
    const asset=chosen.assets?.[0],uri=asset?.uri;
    if(chosen.canceled||!asset||!uri||!alive.current)return;
    if(mode==='scan'){
      const codes=await Camera.scanFromURLAsync(uri,['qr','ean13','ean8','upc_a','upc_e','code128','code39']);
      const values=codes.map(code=>parseListingScan(code.type,code.data)).filter((value):value is ListingLookup=>!!value);
      if(values.length!==1){setNotice('Choose a photo with one supported listing code.');return;}
      await lookup(values[0]);
    }else await searchPhoto(asset);
  });

  // A repeated photo search sends only the explicitly selected image, never
  // the rest of the user's local history. A fresh photo is already selected
  // by the system picker before this results screen mounts.
  const initialHandled=useRef(false);
  useEffect(()=>{
    if(initialHandled.current||mode!=='photo'||!marketId||offline)return;
    if(initialPhoto){
      initialHandled.current=true;
      void run(async()=>{try{const result=await findGeneralPhoto(marketId,initialPhoto);if(alive.current){setVisual(result);onRememberPhoto?.(initialPhoto);}}catch{if(alive.current)setVisualError(true);}});
    }else if(initialAsset){
      initialHandled.current=true;
      void run(()=>searchPhoto(initialAsset));
    }
  },[mode,marketId,offline,initialPhoto,initialAsset]);
  const button=(label:string,onPress:()=>void)=><Pressable accessibilityRole="button" disabled={busy||offline||!marketId}
    onPress={onPress} style={{padding:12}}><Text style={{color:tint,fontWeight:'400',fontFamily:F_INTER}}>{label}</Text></Pressable>;
  const body=<SafeAreaView style={{flex:1,backgroundColor:dark?MAIN_DARK.background:'#fff'}}>
      <Pressable accessibilityRole="button" onPress={onClose} style={{padding:12}}><Text style={{color:tint}}>Back</Text></Pressable>
      <Text accessibilityRole="header" style={{fontWeight:'400',fontFamily:F_INTER,fontSize:15,padding:12,color:dark?MAIN_DARK.ink:undefined}}>{mode==='scan'?'Scan a listing code':'Search with a photo'}</Text>
      {!marketId||offline?<Text style={{padding:12,color:dark?MAIN_DARK.ink:undefined}}>{offline?'Reconnect to search.':'Choose a shopping country to search.'}</Text>:null}
      {mode==='scan'?button('Open scanner',()=>void run(async()=>{
        const grant=permission?.granted?permission:await requestPermission();
        if(!alive.current)return;
        if(grant?.granted)setScanning(true);else setNotice('Camera permission is required.');
      })):button('Take a photo',()=>take(true))}
      {button('Choose from photos',()=>take(false))}
      {scanning&&permission?.granted?<CameraView style={{height:260,margin:12}} facing="back"
        barcodeScannerSettings={{barcodeTypes:['qr','ean13','ean8','upc_a','upc_e','code128','code39']}}
        onBarcodeScanned={scan}/>:null}
      {busy?<ActivityIndicator color={tint}/>:null}
      {notice?<Text accessibilityLiveRegion="polite" style={{padding:12,color:dark?MAIN_DARK.muted:'#605567'}}>{notice}</Text>:null}
      {found||visual||visualError?<ScrollView style={{flex:1}}>{visual?<><Text style={{padding:12,color:dark?MAIN_DARK.ink:'#242424',fontWeight:'400',fontFamily:F_INTER}}>Similar General products{visual.indexPending?' · indexing in progress':''}</Text>{visual.products.length&&marketId&&onOpenGeneral?<GeneralProductGrid marketId={marketId} products={visual.products} onProduct={product=>{onClose();onOpenGeneral(product);}}/>:<Text style={{padding:12,color:dark?MAIN_DARK.muted:'#605567'}}>{visual.indexPending?'No matching photos indexed yet. Try again later.':'No visually similar products found.'}</Text>}</>:null}{visualError?<Text style={{padding:12,color:dark?MAIN_DARK.muted:'#605567'}}>General photo search unavailable. Choose a photo to retry.</Text>:null}{found?<GoodiesDiscoveryCards dark={dark} entries={found.page.entries} copy={copy}
        onOpen={onOpen?entry=>{
          if(performance.now()>=found.deadline)return;
          const intent=makeGoodiesIntent(entry,marketId!,found.page.contextRevision);
          if(intent){onClose();onOpen({...intent,surface:'search'});}
        }:undefined}/>:null}</ScrollView>:null}
    </SafeAreaView>;
  return embedded?body:<Modal visible animationType="slide" onRequestClose={onClose}>{body}</Modal>;
}
