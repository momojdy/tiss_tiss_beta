import {visualSearchFailure,remainingSearchSeconds,type VisualSearchFailure} from '../../../lib/visualSearchLimit';
import {cropSearchPhoto} from '../../../lib/cropSearchPhoto';
import {FULL_VISUAL_CROP,cropsClose,type VisualCrop} from '../../../lib/visualCrop';
import React,{useEffect,useRef,useState} from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, Text, View } from 'react-native';
import { Camera, CameraView, useCameraPermissions, type BarcodeScanningResult } from 'expo-camera';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import {findGeneralPhoto,type GeneralVisualResults,type GeneralProduct} from '../../../lib/generalCommerce';
import {HomePhotoCamera} from './HomePhotoCamera';
import {HomeVisualSearchView} from './HomeVisualSearchView';
import {DEFAULT_VISUAL_FILTERS,type VisualFilters} from '../../../lib/homeVisualSearchModel';
import {generalShoppingText} from '../../../lib/generalShoppingCopy';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import { SafeAreaView } from 'react-native-safe-area-context';
import { GoodiesDiscoveryCards } from '../../../lib/GoodiesDiscoveryCards';
import { makeGoodiesIntent,type GoodiesDiscoveryIntent } from '../../../lib/homeGoodiesDiscovery';
import { listingPhotoSignature,parseListingScan,readHomeListingLookup,type ListingLookup } from '../../../lib/homeListingLookup';
import type { HomeSearchPage } from '../../../lib/homeSearch';
import { useHome } from './HomeContentContext';
import { MAGENTA,F_INTER } from './homeConstants';
import {useMainAppearance} from '../../../shared/appearance/useAppearance';
import {MAIN_DARK} from '../../../shared/appearance/mainStyles';

export type PhotoSearchResume={photo:string;visual?:GeneralVisualResults;found?:{page:HomeSearchPage;deadline:number};filters:VisualFilters;offset:number;sourceAsset?:ImagePicker.ImagePickerAsset;sourceJpeg?:string;crop?:VisualCrop};
type Props={ownerId?:string;initialResume?:PhotoSearchResume;mode:'scan'|'photo';marketId?:string;offline:boolean;embedded?:boolean;initialAsset?:ImagePicker.ImagePickerAsset;initialPhoto?:string;onRememberPhoto?:(jpeg:string)=>void;onClose:()=>void;onOpen?:(intent:GoodiesDiscoveryIntent)=>void;onOpenGeneral?:(product:GeneralProduct,resume?:PhotoSearchResume)=>void;onOpenGeneralShop?:(product:GeneralProduct,resume?:PhotoSearchResume)=>void};

export function HomeSearchCapture({mode,marketId,ownerId,offline,embedded=false,initialAsset,initialPhoto,initialResume,onRememberPhoto,onClose,onOpen,onOpenGeneral,onOpenGeneralShop}:Props){
  const {copy}=useHome();
  const {locale}=useWantissLanguage(),t=(source:string)=>generalShoppingText(source,locale);
  const {dark}=useMainAppearance();
  const tint=dark?MAIN_DARK.accent:MAGENTA;
  const [permission,requestPermission]=useCameraPermissions();
  const [scanning,setScanning]=useState(false);
  const [cameraOpen,setCameraOpen]=useState(mode==='photo'&&!initialResume&&!initialAsset&&!initialPhoto);
  const [busy,setBusy]=useState(!initialResume&&!!(initialAsset||initialPhoto)&&!!marketId&&!offline);
  const [notice,setNotice]=useState('');
  const [visual,setVisual]=useState<GeneralVisualResults|undefined>(initialResume?.visual);
  const [photo,setPhoto]=useState<string|undefined>(initialResume?.photo??initialAsset?.uri??(initialPhoto?'data:image/jpeg;base64,'+initialPhoto:undefined));
  const [filters,setFilters]=useState<VisualFilters>(initialResume?.filters??DEFAULT_VISUAL_FILTERS);
  const [sourceAsset,setSourceAsset]=useState(initialResume?.sourceAsset??initialAsset);
  const [sourceJpeg,setSourceJpeg]=useState(initialResume?.sourceJpeg??initialPhoto);
  const [cropSearching,setCropSearching]=useState(false);
  const [crop,setCrop]=useState<VisualCrop>(initialResume?.crop??FULL_VISUAL_CROP);
  const committedCrop=useRef<VisualCrop|undefined>(initialResume?.crop);
  const cropTimer=useRef<ReturnType<typeof setTimeout>|undefined>(undefined);
  const queuedCrop=useRef<VisualCrop|undefined>(undefined);
  const cropInFlight=useRef(false);
  const cropResults=useRef<{crop:VisualCrop;result:GeneralVisualResults}[]>([]);
  const cropRequest=useRef(0);
  const offset=useRef(initialResume?.offset??0);
  const [visualError,setVisualError]=useState(false);
  const [visualFailure,setVisualFailure]=useState<VisualSearchFailure>();
  const quotaUntil=useRef<number|undefined>(undefined);
  const showVisualFailure=(error:unknown)=>{const failure=visualSearchFailure(error);quotaUntil.current=failure.retryAt;setVisualError(true);setVisualFailure(failure);};
  const [found,setFound]=useState<{page:HomeSearchPage;deadline:number}|undefined>(initialResume?.found&&initialResume.found.deadline>performance.now()?initialResume.found:undefined);
  const alive=useRef(true);
  const lock=useRef(false);
  const request=useRef<AbortController|null>(null);
  useEffect(()=>{alive.current=true;return()=>{alive.current=false;request.current?.abort();clearTimeout(cropTimer.current);};},[]);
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
      if(alive.current&&request.current===controller&&(mode==='scan'||!onOpenGeneral))setNotice('Search timed out. Try again.');
      controller.abort();
    },8000);
    try{
      const page=await readHomeListingLookup(marketId,value,controller.signal);
      if(!alive.current||controller.signal.aborted)return;
      const deadline=start+Date.parse(page.validUntil)-Date.parse(page.serverTime);
      if(deadline<=performance.now()){if(mode==='scan'||!onOpenGeneral)setNotice('These results expired. Try again.');return;}
      if(page.entries.length)setFound({page,deadline});
      else if(mode==='scan'||!onOpenGeneral)setNotice(mode==='scan'?'No eligible listing matches this code.':'No exact listing matches this photo.');
    }catch{
      if(alive.current&&!controller.signal.aborted&&(mode==='scan'||!onOpenGeneral))setNotice('Search could not load. Try again.');
    }finally{clearTimeout(timeout);}
  };

  const reset=()=>{setNotice('');setFound(undefined);setVisual(undefined);setVisualError(false);setVisualFailure(undefined);setFilters(DEFAULT_VISUAL_FILTERS);offset.current=0;};
  const run=async(action:()=>Promise<void>,clear=true)=>{
    if(lock.current||!marketId||offline)return;
    lock.current=true;setBusy(true);if(clear)reset();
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
    clearTimeout(cropTimer.current);queuedCrop.current=undefined;cropResults.current=[];cropRequest.current++;committedCrop.current=undefined;setCrop(FULL_VISUAL_CROP);setCropSearching(false);setPhoto(uri);setSourceAsset(asset);setSourceJpeg(undefined);
    const original=async()=>{try{const signature=await listingPhotoSignature(uri);if(alive.current)await lookup({mode:'image',value:signature});}catch{if(alive.current&&!onOpenGeneral)setNotice('This photo could not be read. Try again.');}};
    const general=async()=>{
      if(!onOpenGeneral||!marketId)return;
      try{
        const resize=asset.width>=asset.height?{width:Math.min(768,asset.width)}:{height:Math.min(768,asset.height)};
        const image=await ImageManipulator.manipulateAsync(uri,[{resize}],{format:ImageManipulator.SaveFormat.JPEG,compress:0.78,base64:true});
        if(!image.base64||image.base64.length>690000)throw Error('IMAGE_SIZE');
        if(alive.current)setSourceJpeg(image.base64);
        const result=await findGeneralPhoto(marketId,image.base64);
        if(alive.current){
          setVisual(result);cropResults.current=[{crop:FULL_VISUAL_CROP,result}];
          if(onRememberPhoto){
            if(image.base64.length<=340000)onRememberPhoto(image.base64);
            else try{
              const smallResize=asset.width>=asset.height?{width:Math.min(384,asset.width)}:{height:Math.min(384,asset.height)};
              const small=await ImageManipulator.manipulateAsync(uri,[{resize:smallResize}],{format:ImageManipulator.SaveFormat.JPEG,compress:0.67,base64:true});
              if(alive.current&&small.base64&&small.base64.length<=340000)onRememberPhoto(small.base64);
            }catch{/* History retention must not turn successful visual search into an error. */}
          }
        }
      }catch(error){if(alive.current){showVisualFailure(error);}}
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
    reset();
    if(mode==='scan'){
      const codes=await Camera.scanFromURLAsync(uri,['qr','ean13','ean8','upc_a','upc_e','code128','code39']);
      const values=codes.map(code=>parseListingScan(code.type,code.data)).filter((value):value is ListingLookup=>!!value);
      if(values.length!==1){setNotice('Choose a photo with one supported listing code.');return;}
      await lookup(values[0]);
    }else await searchPhoto(asset);
  },false);

  // A repeated photo search sends only the explicitly selected image, never
  // the rest of the user's local history. A fresh photo is already selected
  // by the system picker before this results screen mounts.
  const initialHandled=useRef(!!initialResume);
  useEffect(()=>{
    if(initialHandled.current||mode!=='photo'||!marketId||offline)return;
    if(initialPhoto){
      initialHandled.current=true;
      if(!onOpenGeneral){setBusy(false);setNotice('Sign in to search by photo.');return;}
      void run(async()=>{try{const result=await findGeneralPhoto(marketId,initialPhoto);if(alive.current){setVisual(result);cropResults.current=[{crop:FULL_VISUAL_CROP,result}];onRememberPhoto?.(initialPhoto);}}catch(error){if(alive.current){showVisualFailure(error);}}});
    }else if(initialAsset){
      initialHandled.current=true;
      void run(()=>searchPhoto(initialAsset));
    }
  },[mode,marketId,offline,initialPhoto,initialAsset]);
  const searchCrop=async(value:VisualCrop)=>{
    if(!photo||!marketId||offline)return;
    if(remainingSearchSeconds(quotaUntil.current)>0){committedCrop.current=value;return;}
    if(cropInFlight.current){queuedCrop.current=value;return;}
    const cached=cropResults.current.find(entry=>cropsClose(entry.crop,value));
    committedCrop.current=value;
    if(cached){reset();setVisual(cached.result);return;}
    cropInFlight.current=true;
    const sequence=++cropRequest.current;
    setCropSearching(true);setBusy(true);reset();
    try{
      const jpeg=await cropSearchPhoto(photo,value);
      if(!alive.current||sequence!==cropRequest.current)return;
      const result=await findGeneralPhoto(marketId,jpeg);
      if(alive.current&&sequence===cropRequest.current){setVisual(result);setSourceJpeg(jpeg);cropResults.current=[{crop:value,result},...cropResults.current].slice(0,8);}
    }catch(error){if(alive.current&&sequence===cropRequest.current){showVisualFailure(error);}}
    finally{
      cropInFlight.current=false;
      if(alive.current&&sequence===cropRequest.current){
        setBusy(false);setCropSearching(false);
        const next=queuedCrop.current;queuedCrop.current=undefined;
        if(next&&!cropsClose(next,value))void searchCrop(next);
      }
    }
  };
  const commitCrop=(value:VisualCrop)=>{
    setCrop(value);clearTimeout(cropTimer.current);
    if(cropsClose(value,committedCrop.current??FULL_VISUAL_CROP))return;
    cropTimer.current=setTimeout(()=>{if(alive.current)void searchCrop(value);},600);
  };
  const retry=()=>{if(remainingSearchSeconds(quotaUntil.current)>0)return;clearTimeout(cropTimer.current);if(committedCrop.current){void searchCrop(committedCrop.current);return;}void run(async()=>{
    if(sourceAsset)await searchPhoto(sourceAsset);
    else if(sourceJpeg&&marketId){
      try{const result=await findGeneralPhoto(marketId,sourceJpeg);if(alive.current){setVisual(result);onRememberPhoto?.(sourceJpeg);}}catch(error){if(alive.current){showVisualFailure(error);}}
    }else setVisualError(true);
  });};
  const resume=():PhotoSearchResume|undefined=>photo?{photo,visual,found:found&&performance.now()<found.deadline?found:undefined,filters,offset:offset.current,sourceAsset,sourceJpeg,crop:committedCrop.current}:undefined;
  const exactMatches=found?<GoodiesDiscoveryCards dark={dark} entries={found.page.entries} copy={copy}
    onOpen={onOpen?entry=>{
      if(performance.now()>=found.deadline)return;
      const intent=makeGoodiesIntent(entry,marketId!,found.page.contextRevision);
      if(intent){onClose();onOpen({...intent,surface:'search'});}
    }:undefined}/>:undefined;
  const cameraBody=<HomePhotoCamera enabled={!!marketId&&!offline} offline={offline}
    onClose={()=>{if(photo)setCameraOpen(false);else onClose();}}
    onSelected={asset=>{if(lock.current||offline||!marketId)return;setCameraOpen(false);void run(()=>searchPhoto(asset));}}/>;
  const photoBody=<HomeVisualSearchView dark={dark} marketId={marketId} ownerId={ownerId} offline={offline}
    busy={busy} photo={photo} visual={visual} failed={visualError} failure={visualFailure} notice={notice} filters={filters} onFilters={setFilters}
    initialOffset={initialResume?.offset} onOffset={value=>{offset.current=value;}} onClose={onClose}
    onTake={()=>setCameraOpen(true)} onChoose={()=>setCameraOpen(true)} onRetry={retry} crop={crop} cropSearching={cropSearching} onCropChange={setCrop} onCropCommit={commitCrop}
    onProduct={onOpenGeneral?product=>onOpenGeneral(product,resume()):undefined}
    onShop={onOpenGeneralShop?product=>onOpenGeneralShop(product,resume()):undefined} exactMatches={exactMatches}/>;
  if(mode==='photo'){const content=cameraOpen?cameraBody:photoBody;return embedded?content:<Modal visible animationType="slide" onRequestClose={onClose}>{content}</Modal>;}
  const button=(label:string,onPress:()=>void)=><Pressable accessibilityRole="button" disabled={busy||offline||!marketId}
    onPress={onPress} style={{padding:12}}><Text style={{color:tint,fontWeight:'400',fontFamily:F_INTER}}>{t(label)}</Text></Pressable>;
  const body=<SafeAreaView edges={['bottom']} style={{flex:1,backgroundColor:dark?MAIN_DARK.background:'#fff'}}>
      <View style={{height:100,flexDirection:'row',alignItems:'flex-end',gap:12,paddingHorizontal:12,paddingBottom:14,backgroundColor:dark?MAIN_DARK.pink:'#FBE8EF'}}>
        <Pressable accessibilityRole="button" accessibilityLabel={t('Back')} onPress={onClose} style={{minHeight:36,justifyContent:'center'}}><Text style={{color:tint}}>{t('Back')}</Text></Pressable>
        <Text accessibilityRole="header" style={{fontWeight:'400',fontFamily:F_INTER,fontSize:15,color:dark?MAIN_DARK.ink:'#29232A',minHeight:36,textAlignVertical:'center',paddingTop:8}}>{t('Scan a listing code')}</Text>
      </View>
      {!marketId||offline?<Text style={{padding:12,color:dark?MAIN_DARK.ink:undefined}}>{t(offline?'Reconnect to search.':'Choose a shopping country to search.')}</Text>:null}
      {button('Open scanner',()=>void run(async()=>{
        const grant=permission?.granted?permission:await requestPermission();
        if(!alive.current)return;
        if(grant?.granted)setScanning(true);else setNotice('Camera permission is required.');
      }))}
      {button('Choose from photos',()=>take(false))}
      {scanning&&permission?.granted?<CameraView style={{height:260,margin:12}} facing="back"
        barcodeScannerSettings={{barcodeTypes:['qr','ean13','ean8','upc_a','upc_e','code128','code39']}}
        onBarcodeScanned={scan}/>:null}
      {busy?<ActivityIndicator color={tint}/>:null}
      {notice?<Text accessibilityLiveRegion="polite" style={{padding:12,color:dark?MAIN_DARK.muted:'#605567'}}>{t(notice)}</Text>:null}
      {exactMatches?<ScrollView style={{flex:1}}>{exactMatches}</ScrollView>:null}
    </SafeAreaView>;
  return embedded?body:<Modal visible animationType="slide" onRequestClose={onClose}>{body}</Modal>;
}
