export type DirectoryDropdown='status'|'category'|'sort';
export type DirectoryMenu=DirectoryDropdown|'filters'|'more'|'group'|null;

export function directoryDropdown(menu:DirectoryMenu):DirectoryDropdown|null {
 return menu==='status'||menu==='category'||menu==='sort'?menu:null;
}

export const DIRECTORY_SELECTION_LIMIT=100;

type SelectableShop={business_id:string;followed_at:string|null};
export async function selectDirectoryShops(
 loaded:readonly SelectableShop[],total:number,limit:number,
 read:(offset:number)=>Promise<readonly SelectableShop[]>,current:()=>boolean,
):Promise<string[]|null>{
 if(!current())return null;
 const target=Math.min(total,limit);
 const ids=new Set(loaded.filter(row=>row.followed_at).map(row=>row.business_id));
 for(let at=loaded.length;ids.size<target&&at<total;){
  const rows=await read(at);
  if(!current())return null;
  if(!rows.length)break;
  for(const row of rows)if(row.followed_at)ids.add(row.business_id);
  at+=rows.length;
 }
 return current()?[...ids].slice(0,limit):null;
}
