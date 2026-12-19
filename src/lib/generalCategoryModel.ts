export type GeneralCategory={
 id:string;parent_id:string|null;name_en:string;name_fr:string|null;name_ht:string|null;name_es?:string|null;name_zh_hans?:string|null;
 sort_order:number;is_leaf:boolean;product_count:number;cover_product_id:string|null;
 thumbnail_revision?:number|null;thumbnail_custom?:boolean;
};
export const taxonomyToken=(id:string)=>'@taxonomy:'+id;
export function categoryName(node:GeneralCategory,locale:string='en'){
 return (locale==='fr'?node.name_fr:locale==='ht'?node.name_ht:locale==='es'?node.name_es:locale==='zh-Hans'?node.name_zh_hans:null)||node.name_en;
}
export function taxonomyIndex(rows:readonly GeneralCategory[]){
 const byId=new Map(rows.map(row=>[row.id,row]));
 const children=new Map<string|null,GeneralCategory[]>();
 for(const row of rows){const branch=children.get(row.parent_id)??[];branch.push(row);children.set(row.parent_id,branch);}
 for(const branch of children.values())branch.sort((a,b)=>a.sort_order-b.sort_order||a.id.localeCompare(b.id));
 const path=(id:string)=>{
  const nodes:GeneralCategory[]=[];const seen=new Set<string>();
  let row=byId.get(id);
  while(row&&!seen.has(row.id)){seen.add(row.id);nodes.unshift(row);row=row.parent_id===null?undefined:byId.get(row.parent_id);}
  return nodes;
 };
 return {byId,children,path};
}
export const normalizeCategorySearch=(value:string)=>value.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase().trim();
export function searchGeneralCategories(rows:readonly GeneralCategory[],query:string,locale:string,leafOnly=false){
 const needle=normalizeCategorySearch(query);
 if(!needle)return [];
 const index=taxonomyIndex(rows);
 return rows.filter(row=>(!leafOnly||row.is_leaf)&&(
  normalizeCategorySearch([row.name_en,row.name_fr,row.name_ht,row.name_es,row.name_zh_hans,...index.path(row.id).flatMap(n=>[n.name_en,n.name_fr,n.name_ht,n.name_es,n.name_zh_hans])].filter(Boolean).join(' '))
 ).includes(needle)).sort((a,b)=>{
  const rank=(n:GeneralCategory)=>normalizeCategorySearch(categoryName(n,locale))===needle?0:normalizeCategorySearch(categoryName(n,locale)).includes(needle)?1:2;
  return rank(a)-rank(b)||a.sort_order-b.sort_order||a.id.localeCompare(b.id);
 });
}

export type ArtRef={id:string;revision:number};
export function directCategoryArt(node:GeneralCategory):ArtRef|undefined{
 return node.thumbnail_revision!=null?{id:node.id,revision:node.thumbnail_revision}:undefined;
}
export function artKey(ref:ArtRef){return ref.id+':'+ref.revision;}
