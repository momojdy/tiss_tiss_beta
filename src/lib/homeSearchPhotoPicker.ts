import * as ImagePicker from 'expo-image-picker';

// Invoke the OS picker in the actual press handler, not after opening a
// React Native modal or from a mount effect. Only a selected photo navigates.
export function createHomeSearchPhotoPicker(web=false){
 let sequence=0,pending=false;
 return {
  invalidate(){sequence++;pending=false;},
  async open(onSelected:(asset:ImagePicker.ImagePickerAsset)=>void,onError:()=>void){
   // On web the OS/browser may never report cancellation. A new press
   // supersedes the previous request; native presses remain single-flight.
   if(pending&&!web)return;
   const current=++sequence;pending=true;
   try{
    const chosen=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],allowsMultipleSelection:false});
    if(current!==sequence||chosen.canceled)return;
    const asset=chosen.assets[0];
    if(asset?.uri)onSelected(asset);
   }catch{
    if(current===sequence)onError();
   }finally{
    if(current===sequence)pending=false;
   }
  },
 };
}
