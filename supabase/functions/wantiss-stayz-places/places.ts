export type Place={label:string;sub:string;lat:number;lng:number;country?:string;city?:string};
export function normalizeQuery(input:unknown):string|null{
 if(typeof input!=='string'||/[\u0000-\u001f\u007f]/.test(input))return null;
 const query=input.trim().replace(/\s+/g,' ');
 return query.length>=3&&query.length<=120?query:null;
}
export function normalizePlaces(results:unknown[]):Place[]{
 const places:Place[]=[];
 const seen=new Set<string>();
 const string=(value:unknown)=>typeof value==='string'?value.trim().slice(0,180):'';
 for(const value of results){
  if(!value||typeof value!=='object')continue;
  const row=value as Record<string,unknown>;
  const lat=row.lat,lng=row.lon;
  if(typeof lat!=='number'||typeof lng!=='number'||!Number.isFinite(lat)||!Number.isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180)continue;
  const label=string(row.address_line1)||string(row.name)||string(row.city);
  const country=string(row.country),city=string(row.city);
  if(!label||!country)continue;
  const sub=string(row.address_line2)||[city,string(row.state),country].filter((s,i,all)=>s&&s!==label&&all.indexOf(s)===i).join(', ');
  const key=label.toLowerCase()+':'+lat.toFixed(4)+':'+lng.toFixed(4);
  if(seen.has(key))continue;
  seen.add(key);places.push({label,sub,lat,lng,country,city});
  if(places.length>=8)break;
 }
 return places;
}
