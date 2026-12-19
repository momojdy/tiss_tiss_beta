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

export const SHOP_MENU_WIDTH=218;
export const SHOP_MENU_HEIGHT=92;
type MenuBounds={x:number;y:number;width:number;height:number};
export function floatingShopMenuPosition(anchor:MenuBounds,host:MenuBounds,height=SHOP_MENU_HEIGHT){
 const inset=8,gap=4,width=Math.min(SHOP_MENU_WIDTH,Math.max(0,host.width-inset*2));
 const x=anchor.x-host.x,y=anchor.y-host.y;
 const below=y+anchor.height+gap,above=y-gap-height;
 return {width,left:Math.max(inset,Math.min(x+anchor.width-width,host.width-width-inset)),top:Math.max(inset,Math.min(below+height<=host.height-inset?below:above,host.height-height-inset))};
}
