import {getPreviewProduct, PREVIEW_PRODUCTS} from './previewCatalog';
import {addPreviewCartLine, normalizePreviewSelection, previewCartKey, previewCartLineCents, previewPurchaseUnitCents} from './previewState';
import {getPreviewVisualRailOption, initialPreviewSelection, type PreviewCartLine, type PreviewProduct, type PreviewSelection} from './previewTypes';

/** WTX-TB-002: local shopping workspace. Never a source eligibility or stock authority. */
export type CartAvailability='available'|'lowStock'|'delisted'|'variantUnavailable'|'merchantClosed';
export type CartLine=PreviewCartLine & {availability?:CartAvailability};
export type CartRow={line:CartLine;product:PreviewProduct;status:CartAvailability};
export type CartGroup={id:string;name:string;rows:CartRow[]};
export type CartQuick='all'|'offers'|'drops'|'groups'|'again';
export type CartFilter={categories:string[];statuses:('lowStock'|'unavailable')[]};
export type CartWorkspace={excluded:string[];pinned:string[];order:string[];groups:Record<string,string[]>};
export const emptyCartWorkspace=():CartWorkspace=>({excluded:[],pinned:[],order:[],groups:{}});
export const emptyCartFilter=():CartFilter=>({categories:[],statuses:[]});
export const cartAvailable=(line:CartLine)=>!line.availability||line.availability==='available'||line.availability==='lowStock';
export const cartStatusText:Record<CartAvailability,string>={available:'',lowStock:'Almost sold out',delisted:'Product no longer available',variantUnavailable:'Selected variant is no longer available',merchantClosed:'Merchant has closed'};
export const cartOptions=(row:CartRow)=>row.product.options.map(option=>row.line.options[option.id]).filter(Boolean).join(' · ');
export function cartImage(row:CartRow){
 const visual=getPreviewVisualRailOption(row.product);
 const index=visual?visual.values.indexOf(row.line.options[visual.id]):0;
 return row.product.images[Math.max(0,Math.min(index,row.product.images.length-1))]??row.product.images[0];
}
export function cartSelection(row:CartRow):PreviewSelection{
 const visual=getPreviewVisualRailOption(row.product);
 return normalizePreviewSelection(row.product,{options:{...row.line.options},quantity:row.line.quantity,mediaIndex:visual?Math.max(0,visual.values.indexOf(row.line.options[visual.id])):0});
}
export function resolveCartRows(lines:readonly CartLine[]):CartRow[]{
 return lines.flatMap(line=>{const product=getPreviewProduct(line.productId);if(!product)return [];return [{line,product,status:line.availability??'available'}];});
}
export function selectedCartLines(lines:readonly CartLine[],excluded:readonly string[]):CartLine[]{
 const omit=new Set(excluded);return lines.filter(line=>cartAvailable(line)&&!!getPreviewProduct(line.productId)&&!omit.has(line.key));
}
export function checkoutCartLines(lines:readonly CartLine[],keys?:readonly string[]):CartLine[]{
 const allowed=keys===undefined?null:new Set(keys);
 return lines.filter(line=>cartAvailable(line)&&!!getPreviewProduct(line.productId)&&(!allowed||allowed.has(line.key))).map(line=>({...line,options:{...line.options}}));
}
export function toggleCartKeys(selected:readonly string[],keys:readonly string[]):string[]{
 if(!keys.length)return [...selected];const current=new Set(selected);
 const all=keys.every(key=>current.has(key));for(const key of keys){if(all)current.delete(key);else current.add(key);}
 return [...current];
}
export function setCartPurchaseKeys(workspace:CartWorkspace,lines:readonly CartLine[],keys:readonly string[]):CartWorkspace{
 const eligible=new Set(lines.filter(cartAvailable).map(line=>line.key));
 const targets=[...new Set(keys)].filter(key=>eligible.has(key));
 const selected=new Set(selectedCartLines(lines,workspace.excluded).map(line=>line.key));
 const next=toggleCartKeys([...selected],targets);
 const keep=new Set(next);
 return {...workspace,excluded:[...eligible].filter(key=>!keep.has(key))};
}
export function pruneCartWorkspace(workspace:CartWorkspace,lines:readonly CartLine[]):CartWorkspace{
 const keys=new Set(lines.map(line=>line.key));const merchants=new Set(resolveCartRows(lines).map(row=>row.product.sellerId));
 return {...workspace,excluded:workspace.excluded.filter(key=>keys.has(key)),pinned:workspace.pinned.filter(id=>merchants.has(id)),order:workspace.order.filter(id=>merchants.has(id)),groups:Object.fromEntries(Object.entries(workspace.groups).map(([name,ids])=>[name,ids.filter(key=>keys.has(key))]))};
}
export function groupCartRows(rows:readonly CartRow[],workspace:CartWorkspace=emptyCartWorkspace()):CartGroup[]{
 const byId=new Map<string,CartGroup>();
 for(const row of rows){const id=row.product.sellerId;let group=byId.get(id);if(!group){group={id,name:row.product.sellerName,rows:[]};byId.set(id,group);}group.rows.push(row);}
 const rank=(id:string)=>{const n=workspace.order.indexOf(id);return n<0?Number.MAX_SAFE_INTEGER:n;};
 return [...byId.values()].sort((a,b)=>Number(workspace.pinned.includes(b.id))-Number(workspace.pinned.includes(a.id))||rank(a.id)-rank(b.id));
}
export function moveCartMerchant(workspace:CartWorkspace,rows:readonly CartRow[],id:string,delta:number):CartWorkspace{
 const order=groupCartRows(rows,workspace).map(g=>g.id);const i=order.indexOf(id),j=i+delta;
 if(i<0||j<0||j>=order.length||workspace.pinned.includes(id)!==workspace.pinned.includes(order[j]))return workspace;
 [order[i],order[j]]=[order[j],order[i]];return {...workspace,order};
}
export function toggleCartPin(workspace:CartWorkspace,id:string):CartWorkspace{return {...workspace,pinned:workspace.pinned.includes(id)?workspace.pinned.filter(key=>key!==id):[...workspace.pinned,id]};}
export function cartCategoryCounts(rows:readonly CartRow[]):[string,number][]{
 const result=new Map<string,number>();for(const row of rows)result.set(row.product.category,(result.get(row.product.category)??0)+1);return [...result.entries()];
}
export function cartLineAmounts(row:CartRow){
 const {line,product}=row;const unit=line.pricing==='recording'?previewPurchaseUnitCents(product,line.options):Math.round(product.price*100);
 const base=unit*line.quantity,net=previewCartLineCents(product,line);
 const markdown=Math.max(0,Math.round(((product.originalPrice??product.price)-product.price)*100))*line.quantity;
 return {gross:base+markdown,merchantSaving:markdown,platformSaving:Math.max(0,base-net),net};
}
export function filterCartRows(rows:readonly CartRow[],filter:CartFilter,quick:CartQuick='all',groupKeys?:readonly string[]):CartRow[]{
 return rows.filter(row=>{
  if(filter.categories.length&&!filter.categories.includes(row.product.category))return false;
  if(filter.statuses.length&&!filter.statuses.some(status=>status==='lowStock'?row.status==='lowStock':!cartAvailable(row.line)))return false;
  if(quick==='offers'&&(!cartAvailable(row.line)||cartLineAmounts(row).gross<=cartLineAmounts(row).net))return false;
  if(quick==='drops'&&(!cartAvailable(row.line)||cartLineAmounts(row).merchantSaving===0))return false;
  if(quick==='groups'&&groupKeys&&!groupKeys.includes(row.line.key))return false;
  if(quick==='again'&&!cartAgainProducts().some(product=>product.id===row.product.id))return false;
  return true;
 });
}
export function cartAgainProducts(){return PREVIEW_PRODUCTS.filter((_,index)=>index%7===0).slice(0,7);}
export function cartSimilarProducts(row:CartRow){return PREVIEW_PRODUCTS.filter(product=>product.id!==row.product.id&&product.category===row.product.category).slice(0,6);}
export function cartExampleLines(existing:readonly CartLine[]):CartLine[]{
 // Explicit, non-destructive population. No fixture changes the global catalogue.
 const next=[...existing];
 for(const [index,product] of PREVIEW_PRODUCTS.slice(0,16).entries()){
  const selection=initialPreviewSelection(product),key=previewCartKey(product.id,selection.options);
  if(next.some(line=>line.key===key))continue;
  const status:CartAvailability=index===2?'delisted':index===5?'variantUnavailable':index===6?'merchantClosed':index===8?'lowStock':'available';
  const line=addPreviewCartLine([],product,{...selection,quantity:index===3?2:1},'recording')[0];
  next.push({...line,availability:status});
 }
 return next;
}
export function replaceCartConfiguration(lines:readonly CartLine[],key:string,input:PreviewSelection):CartLine[]{
 const line=lines.find(row=>row.key===key);const product=line&&getPreviewProduct(line.productId);
 if(!line||!product||!cartAvailable(line))return [...lines];
 const selection=normalizePreviewSelection(product,input),nextKey=previewCartKey(product.id,selection.options);
 const collision=lines.find(row=>row.key===nextKey&&row.key!==key);
 if(collision&&(!cartAvailable(collision)||collision.quantity+selection.quantity>99))return [...lines];
 return lines.flatMap(row=>row.key===key?(collision?[]:[{...row,key:nextKey,options:selection.options,quantity:selection.quantity}]):row.key===nextKey&&collision?[{...row,quantity:row.quantity+selection.quantity}]:[row]);
}
