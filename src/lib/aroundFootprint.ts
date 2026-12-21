// Item-level recents use the existing account-private media-history journal.
// The former Articles tab does not show General shopping guides any longer.
// Prefixes distinguish these entries from legacy articles and feature launches.
export const AROUND_FEATURES=['gatherz','artsLits','stayz','goodies'] as const;
export type AroundFeature=typeof AROUND_FEATURES[number];
export type AroundEntry={feature:AroundFeature;route:string;label:string};
const names:Record<AroundFeature,string>={gatherz:'Gatherz',artsLits:'Arts & Lits',stayz:'Stayz',goodies:'Goodies'};
export const aroundFeatureName=(feature:AroundFeature)=>names[feature];
const safe=(value:string)=>value.replace(/[\u0000-\u001f\u007f]/g,' ').trim();
export function makeAroundId(feature:AroundFeature,route:string,label:string):string|undefined{
 if(!AROUND_FEATURES.includes(feature)||!route||route.includes('|')||safe(route)!==route)return;
 const prefix='around|'+feature+'|'+route+'|';
 if(prefix.length>=100)return;
 const title=safe(label).slice(0,100-prefix.length).replace(/[\uD800-\uDBFF]$/,'');
 return title?prefix+title:undefined;
}
export function decodeAroundId(id:string):AroundEntry|undefined{
 const match=/^around\|([^|]+)\|([^|]+)\|(.+)$/.exec(id);
 if(!match||id.length>100||!AROUND_FEATURES.includes(match[1] as AroundFeature)||safe(match[2])!==match[2]||!safe(match[3]))return;
 return {feature:match[1] as AroundFeature,route:match[2],label:match[3]};
}
export function aroundIdentity(id:string):string|undefined{const value=decodeAroundId(id);return value?value.feature+'|'+value.route:undefined;}
export function uniqueAroundItems<T extends {id:string}>(rows:readonly T[]):T[]{
 const seen=new Set<string>();return rows.filter(row=>{const id=aroundIdentity(row.id);if(!id||seen.has(id))return false;seen.add(id);return true;});
}
