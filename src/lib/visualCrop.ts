// Normalized coordinates keep a crop independent of the viewport and source resolution.
export type VisualCrop={x:number;y:number;width:number;height:number};
export type CropHandle='move'|'nw'|'ne'|'sw'|'se';
export const FULL_VISUAL_CROP:VisualCrop={x:0,y:0,width:1,height:1};
const clamp=(n:number,min:number,max:number)=>Math.max(min,Math.min(max,n));
export function changeVisualCrop(rect:VisualCrop,handle:CropHandle,dx:number,dy:number,min=.12):VisualCrop{
 if(handle==='move')return {...rect,x:clamp(rect.x+dx,0,1-rect.width),y:clamp(rect.y+dy,0,1-rect.height)};
 let left=rect.x,top=rect.y,right=rect.x+rect.width,bottom=rect.y+rect.height;
 if(handle.includes('w'))left=clamp(left+dx,0,right-min);else right=clamp(right+dx,left+min,1);
 if(handle.includes('n'))top=clamp(top+dy,0,bottom-min);else bottom=clamp(bottom+dy,top+min,1);
 return {x:left,y:top,width:right-left,height:bottom-top};
}
export function visualCropPixels(rect:VisualCrop,width:number,height:number){
 if(!Number.isSafeInteger(width)||!Number.isSafeInteger(height)||width<1||height<1||![rect.x,rect.y,rect.width,rect.height].every(Number.isFinite))throw Error('Invalid crop');
 const originX=clamp(Math.round(rect.x*width),0,width-1),originY=clamp(Math.round(rect.y*height),0,height-1);
 return {originX,originY,width:clamp(Math.round((rect.x+rect.width)*width)-originX,1,width-originX),height:clamp(Math.round((rect.y+rect.height)*height)-originY,1,height-originY)};
}
export const cropsClose=(a:VisualCrop,b:VisualCrop)=>Math.max(Math.abs(a.x-b.x),Math.abs(a.y-b.y),Math.abs(a.width-b.width),Math.abs(a.height-b.height))<.008;
export const isFullVisualCrop=(crop:VisualCrop)=>crop.x===0&&crop.y===0&&crop.width===1&&crop.height===1;
export function visualSheetHeight(candidate:number,height:number,inset:number,photoSpace=0){
 const max=Math.max(1,height-inset-8-photoSpace);
 return clamp(candidate,Math.min(max,Math.max(220,height*.30)),max);
}
