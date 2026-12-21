import type {ChannelFeature} from './homeChannelContract';
import {FEATURE_ENTRY_BASELINE} from './featureEntryRegistry';
import type {Footprint} from './footprintModel';

export type FootprintFeature={ [K in ChannelFeature]:typeof FEATURE_ENTRY_BASELINE[K] extends 'unavailable'?never:K }[ChannelFeature];
export function isFootprintFeature(value:unknown):value is FootprintFeature{
 return typeof value==='string'&&Object.prototype.hasOwnProperty.call(FEATURE_ENTRY_BASELINE,value)&&FEATURE_ENTRY_BASELINE[value as ChannelFeature]!=='unavailable';
}
export const featureFootprintId=(feature:FootprintFeature)=>'feature:'+feature;
export function footprintFeature(id:string):FootprintFeature|undefined{
 const feature=id.startsWith('feature:')?id.slice(8):undefined;
 return isFootprintFeature(feature)?feature:undefined;
}
/** Import existing hub recents once, without fabricating visit dates or overwriting newer entries. */
export function mergeDirectoryRecents(rows:Footprint[],raw:string|null):Footprint[]{
 let recent:unknown;
 try{recent=JSON.parse(raw??'null')?.recent;}catch{return rows;}
 if(!Array.isArray(recent))return rows;
 const seen=new Set(rows.filter(row=>row.kind==='channels').map(row=>row.id));
 const imported:Footprint[]=[];
 for(const feature of recent.slice(0,10)){
  if(!isFootprintFeature(feature))continue;
  const id=featureFootprintId(feature);
  if(seen.has(id))continue;
  seen.add(id);imported.push({kind:'channels',id,viewedAt:null});
 }
 return [...rows,...imported];
}
export type FootprintReturn={scope:string;feature:FootprintFeature;stage:'feature'|'resume';itemId?:string};
export function shouldReturnToFootprints(token:FootprintReturn|null,scope:string|null,feature:FootprintFeature){
 return !!scope&&token?.scope===scope&&token.feature===feature&&token.stage==='feature';
}
