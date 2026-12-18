/** Explicit seller/supplier size data only. No inferred body or shoe measurements. */
export type GeneralSizeRow={size:string;lengthMm:number}|{size:string;height:[number,number];weight:[number,number]};
export type GeneralSizeGuide={kind:'shoe'|'garment';rows:GeneralSizeRow[]};
export function readGeneralSizeGuide(description:string,sizes:readonly string[]):GeneralSizeGuide|null{
 const allowed=new Set(sizes);
 const line=description.split(/\r?\n/).find(v=>/^Supplier size chart — (shoe internal length \(mm\)|height\/weight \(cm\/kg\)):/i.test(v));
 if(!line)return null;
 const kind=line.includes('shoe internal length')?'shoe':'garment';
 const rows:GeneralSizeRow[]=[];const seen=new Set<string>();
 for(const item of line.slice(line.indexOf(':')+1).trim().replace(/\.$/,'').split(';')){
  const m=kind==='shoe'?item.trim().match(/^([^=]+)=(\d{2,3})$/):item.trim().match(/^([^=]+)=(\d{2,3})[–-](\d{2,3})\/(\d{2,3})[–-](\d{2,3})$/);
  if(!m)return null;
  const size=m[1].trim();if(!allowed.has(size)||seen.has(size))return null;
  seen.add(size);
  if(kind==='shoe'){
   const lengthMm=Number(m[2]);if(lengthMm<100||lengthMm>400)return null;
   rows.push({size,lengthMm});
  }else{
   const [h1,h2,w1,w2]=m.slice(2).map(Number);
   if(h1<50||h2>250||h1>h2||w1<10||w2>300||w1>w2)return null;
   rows.push({size,height:[h1,h2],weight:[w1,w2]});
  }
 }
 return rows.length>1?{kind,rows}:null;
}
/** Match only a supplied chart row, not a made-up fit estimate. */
export function matchGeneralSize(guide:GeneralSizeGuide,available:readonly string[],first:number,second?:number):string|null{
 if(!Number.isFinite(first)||first<=0)return null;
 const matches=guide.rows.filter(row=>available.includes(row.size)&&('lengthMm'in row?row.lengthMm===first:
  Number.isFinite(second)&&first>=row.height[0]&&first<=row.height[1]&&second!>=row.weight[0]&&second!<=row.weight[1]));
 return matches.length===1?matches[0].size:null;
}
