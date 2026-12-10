import {groupCartRows,resolveCartRows,type CartLine,type CartRow,type CartWorkspace} from './previewCartModel';

/** Insertion, not a distant swap. Invalid targets never alter existing data. */
function insertId(ids:readonly string[],source:string,target:string):string[]|null{
 const from=ids.indexOf(source),to=ids.indexOf(target);
 if(from<0||to<0||from===to)return null;
 const next=[...ids];next.splice(from,1);next.splice(to,0,source);return next;
}
export function reorderCartMerchant(workspace:CartWorkspace,rows:readonly CartRow[],source:string,target:string):CartWorkspace{
 if(workspace.pinned.includes(source)!==workspace.pinned.includes(target))return workspace;
 const order=insertId(groupCartRows(rows,workspace).map(group=>group.id),source,target);
 return order?{...workspace,order}:workspace;
}
export function reorderCartLines(lines:CartLine[],source:string,target:string):CartLine[]{
 const group=groupCartRows(resolveCartRows(lines)).find(row=>row.rows.some(item=>item.line.key===source));
 if(!group)return lines;
 const ids=group.rows.map(row=>row.line.key),ordered=insertId(ids,source,target);
 if(!ordered)return lines;
 const keys=new Set(ids),byKey=new Map(group.rows.map(row=>[row.line.key,row.line]));
 let cursor=0;
 return lines.map(line=>keys.has(line.key)?byKey.get(ordered[cursor++])!:line);
}

export type CartDragEntry={id:string;y:number;height:number};
export type CartDragSlot={sourceIndex:number;targetIndex:number;translation:number;shift:number};
/** Measurements are in the list's content coordinate space. Use the leading
 * or trailing edge of the held row so mixed-height shop groups reorder reliably. */
export function cartDragSlot(entries:readonly CartDragEntry[],id:string,delta:number):CartDragSlot|null{
 const sourceIndex=entries.findIndex(entry=>entry.id===id);
 if(sourceIndex<0||entries.length<2||!Number.isFinite(delta))return null;
 if(entries.some((entry,index)=>!Number.isFinite(entry.y)||!Number.isFinite(entry.height)||entry.height<=0||(index>0&&entry.y<entries[index-1].y+entries[index-1].height-.5)))return null;
 const source=entries[sourceIndex],last=entries[entries.length-1];
 const translation=Math.min(last.y+last.height-source.y-source.height,Math.max(entries[0].y-source.y,delta));
 let targetIndex=sourceIndex;
 if(translation>0){
  for(let i=sourceIndex+1;i<entries.length;i++){
   if(source.y+source.height+translation>=entries[i].y+entries[i].height/2)targetIndex=i;else break;
  }
 }else if(translation<0){
  for(let i=sourceIndex-1;i>=0;i--){
   if(source.y+translation<=entries[i].y+entries[i].height/2)targetIndex=i;else break;
  }
 }
 const gap=targetIndex>sourceIndex?entries[sourceIndex+1].y-(source.y+source.height):targetIndex<sourceIndex?source.y-(entries[sourceIndex-1].y+entries[sourceIndex-1].height):0;
 return {sourceIndex,targetIndex,translation,shift:source.height+Math.max(0,gap)};
}
export function cartDragPeerOffset(slot:CartDragSlot,index:number):number{
 if(slot.targetIndex>slot.sourceIndex&&index>slot.sourceIndex&&index<=slot.targetIndex)return -slot.shift;
 if(slot.targetIndex<slot.sourceIndex&&index>=slot.targetIndex&&index<slot.sourceIndex)return slot.shift;
 return 0;
}
export function cartDragScrollStep(fingerY:number,viewportTop:number,viewportHeight:number):number{
 if(!Number.isFinite(fingerY)||!Number.isFinite(viewportTop)||viewportHeight<=0)return 0;
 const edge=Math.min(72,viewportHeight/4);
 const local=fingerY-viewportTop;
 if(local<edge)return -Math.min(24,Math.max(0,(edge-local)/edge*24));
 if(local>viewportHeight-edge)return Math.min(24,Math.max(0,(local-viewportHeight+edge)/edge*24));
 return 0;
}
