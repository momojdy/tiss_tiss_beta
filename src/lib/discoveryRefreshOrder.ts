/** A manual discovery refresh surfaces a different window of freshly authorized rows.
 * Never invent a row, fetch from another market, or alter the server pagination cursor.
 * Explicit sorted/filtered views keep their server order. */
export function refreshedDiscoveryRows<T extends {id:string}>(fresh:readonly T[],previous:readonly T[],visible:(row:T)=>boolean=()=>true):T[]{
 const rows=[...fresh],current=previous.filter(visible);
 if(rows.length<2||!current.length)return rows;
 const previouslyShown=new Set(previous.map(row=>row.id));
 const first=rows.findIndex(visible);
 if(first<0||!previouslyShown.has(rows[first].id))return rows;
 const oldLead=current[0].id,oldTop=new Set(current.slice(0,4).map(row=>row.id));
 const lead=rows.findIndex(row=>row.id===oldLead);
 const start=lead<0?first:(lead+1)%rows.length;
 const cyclic=Array.from({length:rows.length},(_,i)=>(start+i)%rows.length);
 const next=cyclic.find(i=>visible(rows[i])&&!oldTop.has(rows[i].id))??cyclic.find(i=>visible(rows[i])&&rows[i].id!==oldLead);
 if(next===undefined)return rows;
 return [...rows.slice(next),...rows.slice(0,next)];
}
export function retainDiscoveryOrder<T extends {id:string}>(fresh:readonly T[],previous:readonly T[]):T[]{
 const remaining=new Map(fresh.map(row=>[row.id,row])),ordered:T[]=[];
 for(const row of previous){const next=remaining.get(row.id);if(next){ordered.push(next);remaining.delete(row.id);}}
 return [...ordered,...remaining.values()];
}
