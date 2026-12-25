/** Build buyer option groups from the catalogue's structured SKU metadata.
 * The resolved SKU ID is the sole identifier sent to cart/checkout.
 */
export type GeneralOptionSku={id:string;name:string;available:boolean;stock:number;priceMinor:number;optionValues?:Record<string,string>|null;displayOptionValues?:Record<string,string>|null;displayName?:string;photoIndex?:number;sharedStock?:boolean};
export type VariantChoice={id:string;label:string;displayLabel?:string;skuIds:string[]};
export type VariantGroup={id:string;label:string;visual:boolean;choices:VariantChoice[]};
export type VariantDraft=Record<string,string>;
const isColor=(key:string)=>/^(colou?r|colourway)$/i.test(key);
const isDesign=(key:string)=>/^(design|style|pattern|finish)$/i.test(key);
const isSize=(key:string)=>/^size$/i.test(key);
const sizeOrder=['XXS','XS','S','M','L','XL','2XL','3XL','4XL','5XL','6XL','7XL','8XL'];
const available=(sku:GeneralOptionSku)=>sku.available&&sku.stock>0;
const labelKey=(key:string)=>key.replace(/[_-]+/g,' ').replace(/^./,c=>c.toUpperCase());
const validValues=(value:unknown):value is Record<string,string>=>!!value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length>0&&Object.values(value).every(v=>typeof v==='string'&&v.trim().length>0);
/** Legacy imports have explicit dimension labels in their genuine SKU names.
 * Only decode an exact recognized format, never infer from photos or split on
 * arbitrary slashes. The entire matrix must be unique before it is grouped. */
export function legacyGeneralOptionValues(name:string):Record<string,string>|null{
 const labeled=/^(?:Color|Colour|Design|Style):\s*(.+?);\s*Size:\s*(.+)$/i.exec(name.trim());
 const slash=/^(.+?)\s+\/\s+Size\s+([^/;]+)$/i.exec(name.trim());
 const packageSize=/^([^;:]+);\s*Package Size:\s*([^;:]+)$/i.exec(name.trim());
 if(packageSize)return {design:packageSize[1].trim(),size:packageSize[2].trim()};
 const simpleColor=/^(Black|Brown|White|Off-White|Pink|Blue|Khaki|Green|Silver|Yellow|Gray|Purple|Red|Light Blue|Wine Red|Dark Blue|Light Pink|Ebony Color|Dark Brown|Yellow Brown|White with Black|White with Brown|Light Purple|Pearl White|Sky Blue|Off-White with Black|Azure|Pink with White|Silver Gray|Deep Pink|Pink with Silver|Milky White|Mocha Brown|White with Khaki|Denim Blue|Black and White|Fruit Green|Milk Tea Color|Brown Gray|Off-White with Pink|Blue with White|Denim White|Mint Green|Rose Red|Light Brown|Dark Gray|Off-White with Blue|Camel|Pu Black|Pu Brown|Light Green)$/i;
 if(simpleColor.test(name.trim()))return {color:name.trim()};
 const match=labeled??slash;
 if(!match)return null;
 const appearance=match[1].trim(),size=match[2].trim();
 if(!appearance||!size||appearance.length>160||size.length>100||/[;:]/.test(size))return null;
 return {[slash?'design':/^design:|^style:/i.test(name)?'design':'color']:appearance,size};
}
export function resolvedGeneralOptionValues(sku:Pick<GeneralOptionSku,'name'|'optionValues'>){
 return validValues(sku.optionValues)?sku.optionValues:legacyGeneralOptionValues(sku.name);
}
export function buildGeneralVariantGroups(input:readonly GeneralOptionSku[]):VariantGroup[]{
 const skus=input.map(sku=>({...sku,optionValues:resolvedGeneralOptionValues(sku)}));
 if(!skus.length)return [];
 const sample=skus[0].optionValues;
 const keys=validValues(sample)?Object.keys(sample).sort():[];
 const combinations=new Set<string>();
 const structured=keys.length>0&&skus.every(sku=>{
  const values=sku.optionValues;
  if(!validValues(values)||Object.keys(values).sort().join('\u0000')!==keys.join('\u0000'))return false;
  const id=JSON.stringify(keys.map(k=>values[k]));
  if(combinations.has(id))return false;
  combinations.add(id);return true;
 });
 if(!structured){
  // Repeated legacy labels are not proof of distinct choices. Show the
  // identical label once, retaining every ID. An ambiguous in-stock
  // combination must never resolve to an arbitrary SKU.
  const choices:VariantChoice[]=[];
  for(const sku of skus){
   const label=sku.displayName??sku.name;
   const repeated=choices.find(choice=>choice.label===sku.name&&(choice.displayLabel??choice.label)===label);
   if(repeated){repeated.skuIds.push(sku.id);continue;}
   choices.push({id:sku.id,label:sku.name,...(label!==sku.name?{displayLabel:label}:{}),skuIds:[sku.id]});
  }
  return [{id:'variant',label:'Variant',visual:choices.length>1&&skus.some(s=>s.photoIndex!==undefined),choices}];
 }
 const visualKeys=[...keys.filter(isDesign),...keys.filter(isColor)];
 const parts=[...(visualKeys.length?[{id:'appearance',keys:visualKeys,visual:true,label:visualKeys.some(isColor)&&visualKeys.some(isDesign)?'Design / Color':labelKey(visualKeys[0])}]:[]),
  ...keys.filter(k=>!visualKeys.includes(k)&&!isSize(k)).map(key=>({id:key,keys:[key],visual:false,label:labelKey(key)})),
  ...keys.filter(isSize).map(key=>({id:key,keys:[key],visual:false,label:labelKey(key)}))];
 return parts.map(part=>{
  const choices=new Map<string,VariantChoice>();
  for(const sku of skus){
   const values=part.keys.map(key=>sku.optionValues![key]),id=JSON.stringify(values);
   const existing=choices.get(id);
   if(existing)existing.skuIds.push(sku.id);
   else {const label=values.join(' – '),display=part.keys.map(key=>sku.displayOptionValues?.[key]??sku.optionValues![key]).join(' – ');choices.set(id,{id,label,...(display!==label?{displayLabel:display}:{}),skuIds:[sku.id]});}
  }
  const sorted=[...choices.values()].sort((a,b)=>{
   if(part.keys.length===1&&isSize(part.keys[0])){
    const x=sizeOrder.indexOf(a.label.toUpperCase().replace(/^XXL$/,'2XL')),y=sizeOrder.indexOf(b.label.toUpperCase().replace(/^XXL$/,'2XL'));
    if(x>=0&&y>=0)return x-y;
   }
   return a.label.localeCompare(b.label,undefined,{numeric:true});
  });
  return {id:part.id,label:part.label,visual:part.visual,choices:sorted};
 });
}
const draftKey=(id:string)=>'variant:'+id;
export function readVariantDraft(groups:readonly VariantGroup[],options:Record<string,string>):VariantDraft{
 const result:VariantDraft={};
 for(const group of groups){
  const explicit=options[draftKey(group.id)];
  const choice=explicit?group.choices.find(c=>c.id===explicit):group.choices.find(c=>c.skuIds.includes(options.sku));
  if(choice)result[group.id]=choice.id;
 }
 return result;
}
export function candidateVariants(skus:readonly GeneralOptionSku[],groups:readonly VariantGroup[],draft:VariantDraft):GeneralOptionSku[]{
 return skus.filter(sku=>groups.every(group=>!draft[group.id]||group.choices.some(choice=>choice.id===draft[group.id]&&choice.skuIds.includes(sku.id))));
}
export function availableVariantChoices(skus:readonly GeneralOptionSku[],groups:readonly VariantGroup[],draft:VariantDraft,groupIndex:number,choice:VariantChoice){
 const prior=Object.fromEntries(groups.slice(0,groupIndex).filter(g=>draft[g.id]).map(g=>[g.id,draft[g.id]]));
 const candidates=candidateVariants(skus,groups.slice(0,groupIndex+1),{...prior,[groups[groupIndex].id]:choice.id});
 return candidates;
}
export function chooseGeneralVariant(skus:readonly GeneralOptionSku[],groups:readonly VariantGroup[],draft:VariantDraft,index:number,choiceId:string){
 const group=groups[index],choice=group?.choices.find(c=>c.id===choiceId);
 if(!choice||!availableVariantChoices(skus,groups,draft,index,choice).some(available))return null;
 const next:VariantDraft={...draft,[group.id]:choiceId};
 // Preserve later choices only if they still lead to an available combination.
 // Clearing an incompatible size is intentional; never silently choose another.
 for(let j=index+1;j<groups.length;j++){
  const later=groups[j];
  if(!next[later.id]||!candidateVariants(skus,groups.slice(0,j+1),next).some(available)){
   for(const g of groups.slice(j))delete next[g.id];break;
  }
 }
 const complete=groups.every(g=>!!next[g.id]);
 const match=complete?candidateVariants(skus,groups,next).filter(available):[];
 const sku=match.length===1?match[0]:undefined;
 const options:Record<string,string>={sku:sku?.id??''};
 for(const [key,value] of Object.entries(next))options[draftKey(key)]=value;
 return {options,sku,draft:next};
}
