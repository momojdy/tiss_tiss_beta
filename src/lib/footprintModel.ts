export const FOOTPRINT_KINDS=['products','shops','channels','live','articles','videos'] as const;
export type FootprintKind=typeof FOOTPRINT_KINDS[number];
export type Footprint={kind:FootprintKind;id:string;viewedAt:number|null};
export const FOOTPRINT_LIMIT=100;
const validId=(value:unknown):value is string=>typeof value==='string'&&value.length>0&&value.length<=100;
export function decodeFootprints(raw:string|null):Footprint[]{
 if(raw===null)return [];
 try{
  const rows:unknown=JSON.parse(raw);if(!Array.isArray(rows))return [];
  const result:Footprint[]=[],seen=new Set<string>(),counts=new Map<FootprintKind,number>();
  for(const row of rows){
   if(!row||!FOOTPRINT_KINDS.includes(row.kind)||!validId(row.id)||!(row.viewedAt===null||(typeof row.viewedAt==='number'&&Number.isFinite(row.viewedAt)&&row.viewedAt>0&&row.viewedAt<=8640000000000000)))continue;
   const kind:FootprintKind=row.kind,key=kind+':'+row.id,count=counts.get(kind)??0;
   if(seen.has(key)||count>=FOOTPRINT_LIMIT)continue;seen.add(key);counts.set(kind,count+1);result.push({kind,id:row.id,viewedAt:row.viewedAt});
  }
  return result;
 }catch{return [];}
}
export function migrateLegacyFootprints(raw:string|null):Footprint[]{
 try{const ids:unknown=JSON.parse(raw??'[]');return Array.isArray(ids)?[...new Set(ids.filter(validId))].slice(0,FOOTPRINT_LIMIT).map(id=>({kind:'products',id,viewedAt:null})):[];}catch{return [];}
}
export function recordFootprint(rows:Footprint[],kind:FootprintKind,id:string,now=Date.now()):Footprint[]{
 if(!validId(id))return rows;
 return decodeFootprints(JSON.stringify([{kind,id,viewedAt:now},...rows.filter(row=>row.kind!==kind||row.id!==id)]));
}
export function removeFootprintRecords(rows:Footprint[],kind:FootprintKind,ids?:readonly string[]):Footprint[]{
 const selected=ids&&new Set(ids);return rows.filter(row=>row.kind!==kind||(selected!==undefined&&!selected.has(row.id)));
}
export function footprintDay(timestamp:number|null):string{
 if(timestamp===null)return 'earlier';
 const d=new Date(timestamp),pad=(n:number)=>String(n).padStart(2,'0');return d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
}
export function groupFootprints<T extends {entry:Footprint}>(rows:readonly T[]):{day:string;items:T[]}[]{
 const days=new Map<string,T[]>();for(const row of rows){const day=footprintDay(row.entry.viewedAt);const items=days.get(day)??[];items.push(row);days.set(day,items);}
 return [...days].sort(([a],[b])=>a==='earlier'?1:b==='earlier'?-1:b.localeCompare(a)).map(([day,items])=>({day,items}));
}
