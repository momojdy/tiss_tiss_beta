import * as ImageManipulator from 'expo-image-manipulator';
import * as FileSystem from 'expo-file-system/legacy';
import {Platform} from 'react-native';
import {visualCropPixels,type VisualCrop} from './visualCrop';

// Only the explicitly selected pixels are uploaded. Temporary decoded/downloaded
// files are removed, and the original photo is never modified.
export async function cropSearchPhoto(source:string,rect:VisualCrop):Promise<string>{
 const temporary:string[]=[];
 let local=source;
 try{
  if(/^https:\/\//i.test(source)){
   if(Platform.OS==='web'){
    const response=await fetch(source);if(!response.ok)throw Error('Photo unavailable');
    const blob=await response.blob();
    local=await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onerror=reject;reader.onload=()=>typeof reader.result==='string'?resolve(reader.result):reject(Error('Photo unavailable'));reader.readAsDataURL(blob);});
   }else{
    if(!FileSystem.cacheDirectory)throw Error('Photo cache unavailable');
    local=FileSystem.cacheDirectory+'visual-crop-'+Date.now()+'-'+Math.random().toString(36).slice(2)+'.jpg';temporary.push(local);
    const download=await FileSystem.downloadAsync(source,local);if(download.status!==200)throw Error('Photo unavailable');
   }
  }
  const decoded=await ImageManipulator.manipulateAsync(local,[],{format:ImageManipulator.SaveFormat.JPEG,compress:1});
  if(decoded.uri!==local)temporary.push(decoded.uri);
  const crop=visualCropPixels(rect,decoded.width,decoded.height);
  const resize=crop.width>=crop.height?{width:Math.min(768,crop.width)}:{height:Math.min(768,crop.height)};
  const image=await ImageManipulator.manipulateAsync(decoded.uri,[{crop},{resize}],{format:ImageManipulator.SaveFormat.JPEG,compress:.78,base64:true});
  temporary.push(image.uri);
  if(!image.base64||image.base64.length>690000)throw Error('Photo too large');
  return image.base64;
 }finally{
  if(Platform.OS!=='web')await Promise.all(temporary.filter(uri=>uri!==source).map(uri=>FileSystem.deleteAsync(uri,{idempotent:true}).catch(()=>{})));
 }
}
