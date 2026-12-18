import {Directory} from 'expo-file-system';
import {Platform} from 'react-native';

// Export only actual, freshly authorized stored JPEGs. Never use a supplier URL.
export async function downloadGeneralPhoto(loadUrl:()=>Promise<string>,mediaId:string):Promise<boolean>{
 const filename='wantiss-product-'+mediaId+'-'+Date.now()+'.jpg';
 let directory:Directory|undefined;
 if(Platform.OS!=='web'){
  try{directory=await Directory.pickDirectoryAsync();}
  catch(e){if(/cancel/i.test(String(e)))return false;throw e;}
 }
 // Obtain a fresh merchant-authorized signed URL after the user chooses a folder.
 const url=await loadUrl();
 const response=await fetch(url);
 if(!response.ok)throw new Error('PHOTO_DOWNLOAD_FAILED');
 const type=response.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase();
 if(type!=='image/jpeg')throw new Error('PHOTO_DOWNLOAD_FORMAT');
 const bytes=new Uint8Array(await response.arrayBuffer());
 if(bytes.length<4||bytes.length>5*1024*1024||bytes[0]!==255||bytes[1]!==216||bytes[2]!==255)throw new Error('PHOTO_DOWNLOAD_FORMAT');
 if(Platform.OS==='web'){
  const objectUrl=URL.createObjectURL(new Blob([bytes],{type:'image/jpeg'}));
  const link=document.createElement('a');
  link.href=objectUrl;link.download=filename;document.body.appendChild(link);
  try{link.click();}finally{link.remove();setTimeout(()=>URL.revokeObjectURL(objectUrl),30000);}
 }else{
  if(!directory)throw new Error('PHOTO_DOWNLOAD_DESTINATION');
  // Use a timestamped filename so repeat exports do not overwrite each other.
  const file=directory.createFile(filename,'image/jpeg');
  try{await file.write(bytes);}
  catch(e){try{file.delete();}catch{/* Preserve the original error. */}throw e;}
 }
 return true;
}
