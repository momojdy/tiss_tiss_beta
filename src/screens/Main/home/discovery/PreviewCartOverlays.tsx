import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React,{useEffect,useMemo,useState,type MutableRefObject} from 'react';
import {ActivityIndicator,Pressable,ScrollView,StyleSheet,Text,View} from 'react-native';
import {colors,PreviewImage} from './PreviewPrimitives';
import {CartAction,CartButton,CartCheck,CartChip,CartEmpty,CartIcon,CartIconButton,CartSheet,CartText,cartUI as lightCartUI,money} from './PreviewCartControls';
import {cartAvailable,cartCategoryCounts,cartImage,cartLineAmounts,cartOptions,cartSelection,compareFromLine,compareFromProduct,emptyCartFilter,groupCartRows,resolveCartRows,toggleCartComparison,type CartCompareItem,type CartFilter,type CartLine,type CartRow} from './previewCartModel';
import {cartQuote} from './previewCheckoutQuote';
import {getPreviewProduct,PREVIEW_PRODUCTS} from './previewCatalog';
import {getPreviewVisualRailOption,initialPreviewSelection,type PreviewSelection} from './previewTypes';
import {previewCartLineCents} from './previewState';
import {chosenDemoAddress,demoShipping,type DemoDelivery} from './previewProductDisclosureModel';

const toggle=<T,>(values:readonly T[],value:T):T[]=>values.includes(value)?values.filter(item=>item!==value):[...values,value];

export function CartFilterSheet({rows,value,onClose,onApply}:{rows:readonly CartRow[];value:CartFilter;onClose:()=>void;onApply:(value:CartFilter)=>void}){
 const {styles:s}=useTheme();
 const {styles:u}=useCommerceTheme(lightCartUI,{});
 const [draft,setDraft]=useState<CartFilter>(()=>({categories:[...value.categories],statuses:[...value.statuses]}));
 const statuses=[{id:'lowStock' as const,label:'Almost sold out',count:rows.filter(row=>row.status==='lowStock').length},{id:'unavailable' as const,label:'Unavailable',count:rows.filter(row=>!cartAvailable(row.line)).length}];
 return <CartSheet title="All filters" height="56%" onClose={onClose} testID="preview-cart-filters" footer={<View style={u.footerRow}><View style={u.flex}><CartButton label="Reset" secondary onPress={()=>setDraft(emptyCartFilter())}/></View><View style={u.flex}><CartButton label="Confirm" onPress={()=>onApply(draft)}/></View></View>}>
  <CartText>Product categories</CartText>
  <View style={s.filterGrid}>{cartCategoryCounts(rows).map(([category,count])=><View key={category} style={s.filterCell}><CartChip label={category+' '+count} selected={draft.categories.includes(category)} onPress={()=>setDraft(previous=>({...previous,categories:toggle(previous.categories,category)}))}/></View>)}</View>
  <View style={u.line}/><CartText>Product status</CartText>
  <View style={s.filterGrid}>{statuses.map(status=><View key={status.id} style={s.statusCell}><CartChip label={status.label+' '+status.count} selected={draft.statuses.includes(status.id)} onPress={()=>setDraft(previous=>({...previous,statuses:toggle(previous.statuses,status.id)}))}/></View>)}</View>
 </CartSheet>;
}

export function CartAmountDetails({quote,onClose,checkout=false}:{quote:ReturnType<typeof cartQuote>;onClose:()=>void;checkout?:boolean}){
 const {styles:s,colors}=useTheme();
 const {styles:u}=useCommerceTheme(lightCartUI,{});
 const [expanded,setExpanded]=useState<string[]>([]);
 const row=(label:string,value:number,discount=false)=><View style={u.between}><CartText style={u.hint}>{label}</CartText><CartText style={discount?u.accent:undefined}>{discount?'−':''}{money(value)}</CartText></View>;
 const detail=(id:string,label:string,value:number,key:'merchantSaving'|'platformSaving'|'coupon'|'wantiss')=>value>0?<View key={id}>
  <Pressable accessibilityRole="button" accessibilityState={{expanded:expanded.includes(id)}} onPress={()=>setExpanded(previous=>toggle(previous,id))} style={s.amountRow}><CartText>{label}</CartText><View style={u.flex}/><CartText style={u.accent}>−{money(value)}</CartText><CartIcon name={expanded.includes(id)?'up':'down'} size={13} color={colors.muted}/></Pressable>
  {expanded.includes(id)?<View style={s.amountDetail}>{quote.groups.filter(group=>group[key]>0).map(group=><React.Fragment key={group.id}>{row(group.name,group[key],true)}</React.Fragment>)}</View>:null}
 </View>:null;
 return <CartSheet title="Amount details" height="56%" onClose={onClose} testID="preview-cart-amount" footer={<View style={u.between}><View><CartText style={u.hint}>{checkout?'Amount payable':'Selected total'}</CartText><CartText style={u.price}>{money(checkout?quote.payable:quote.net)}</CartText></View><CartButton label="Done" secondary onPress={onClose}/></View>}>
  <CartText>{quote.count} selected {quote.count===1?'item':'items'} · {quote.units} {quote.units===1?'unit':'units'}</CartText>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.thumbnails}>{quote.groups.flatMap(group=>group.rows).map(item=><View key={item.line.key} style={s.thumbnailCell}><PreviewImage source={cartImage(item)} style={s.thumbnail}/><CartText style={u.hint} lines={1}>×{item.line.quantity}</CartText></View>)}</ScrollView>
  <View style={u.line}/>{row('Merchandise total',quote.gross)}
  {detail('merchant','Merchant discounts',quote.merchantSaving,'merchantSaving')}
  {detail('platform','Quantity savings',quote.platformSaving,'platformSaving')}
  {detail('coupon','Shop vouchers',quote.coupon,'coupon')}
   {detail('wantiss','Wantiss voucher',quote.wantiss,'wantiss')}
  {checkout?row('Delivery',quote.shipping):null}<View style={u.line}/>
  <View style={u.between}><CartText>Total savings</CartText><CartText style={u.accent}>{money(quote.saving)}</CartText></View>
  <View style={u.between}><CartText>Items after savings</CartText><CartText>{money(quote.net)}</CartText></View>
 </CartSheet>;
}

export function CartVariantSheet({row,onClose,onApply}:{row:CartRow;onClose:()=>void;onApply:(selection:PreviewSelection)=>boolean}){
 const {styles:s,colors}=useTheme();
 const {styles:u}=useCommerceTheme(lightCartUI,{});
 const [selection,setSelection]=useState(()=>cartSelection(row));
 const [grid,setGrid]=useState(true);
 const visual=getPreviewVisualRailOption(row.product);
 const choose=(id:string,value:string,index:number)=>setSelection(previous=>({...previous,options:{...previous.options,[id]:value},mediaIndex:id===visual?.id?Math.min(index,row.product.images.length-1):previous.mediaIndex}));
 const price=previewCartLineCents(row.product,{...row.line,options:selection.options,quantity:selection.quantity});
 return <CartSheet title="Edit selection" height="86%" onClose={onClose} testID="preview-cart-variant" footer={<CartButton label={'Confirm · '+money(price)} onPress={()=>{if(onApply(selection))onClose();}}/>}>
  <View style={u.row}><PreviewImage source={row.product.images[selection.mediaIndex]??row.product.images[0]} style={s.bigImage}/><View style={u.flex}><CartText lines={2}>{row.product.title}</CartText><CartText style={u.price}>{money(price)}</CartText><View style={u.row}><CartIconButton name="minus" label="Decrease quantity" disabled={selection.quantity<=1} onPress={()=>setSelection(p=>({...p,quantity:p.quantity-1}))}/><CartText>{selection.quantity}</CartText><CartIconButton name="plus" label="Increase quantity" disabled={selection.quantity>=99} onPress={()=>setSelection(p=>({...p,quantity:p.quantity+1}))}/></View></View></View>
  {row.product.options.map(option=><View key={option.id} style={{gap:7}}><View style={u.between}><CartText>{option.label}</CartText>{option.id===visual?.id?<CartAction label={grid?'List':'Grid'} icon={grid?'list':'grid'} onPress={()=>setGrid(v=>!v)}/>:null}</View>
   <View style={option.id===visual?.id&&grid?s.variantGrid:{gap:6,flexDirection:option.id===visual?.id?'column':'row',flexWrap:'wrap'}}>
    {option.values.map((value,index)=>option.id===visual?.id?<Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:selection.options[option.id]===value}} onPress={()=>choose(option.id,value,index)} style={[grid?s.variantCell:s.variantList,selection.options[option.id]===value&&s.selected]}><PreviewImage source={row.product.images[Math.min(index,row.product.images.length-1)]} style={grid?s.variantImage:s.variantSmallImage}/><CartText style={{fontSize:11,padding:5,color:selection.options[option.id]===value?colors.accent:colors.ink}}>{value}</CartText></Pressable>:<CartChip key={value} label={value} selected={selection.options[option.id]===value} onPress={()=>choose(option.id,value,index)}/>)}
   </View>
  </View>)}
 </CartSheet>;
}

type CompareSource='Recently browsed'|'Cart'|'Saved';
function candidateRow(item:CartCompareItem):CartRow|null{
 const product=getPreviewProduct(item.productId);
 return product?{line:{...item},product,status:'available'}:null;
}
export function CartComparisonSheet({lines,selectedKeys,savedIds,recentIds,delivery,selectionFor,onClose,onProduct,backRef}:{lines:readonly CartLine[];selectedKeys:readonly string[];savedIds:readonly string[];recentIds:readonly string[];delivery:DemoDelivery;selectionFor:(id:string)=>PreviewSelection;onClose:()=>void;onProduct:(id:string,selection?:PreviewSelection)=>void;backRef:MutableRefObject<(()=>void)|null>}){
 const {styles:s,colors}=useTheme();
 const {styles:u}=useCommerceTheme(lightCartUI,{});
 const [items,setItems]=useState<CartCompareItem[]>(()=>lines.filter(line=>cartAvailable(line)&&selectedKeys.includes(line.key)).slice(0,4).map(compareFromLine));
 const [source,setSource]=useState<CompareSource>('Cart');
 const [category,setCategory]=useState(()=>getPreviewProduct(items[0]?.productId??'')?.category??'All');
 const [loading,setLoading]=useState(true);
 const [categoryPicker,setCategoryPicker]=useState(false);
 const [result,setResult]=useState(false);
 const close=()=>{if(categoryPicker)setCategoryPicker(false);else if(result)setResult(false);else onClose();};
 useEffect(()=>{backRef.current=close;return()=>{if(backRef.current===close)backRef.current=null;};},[categoryPicker,result,onClose,backRef]);
 useEffect(()=>{setLoading(true);const timeout=setTimeout(()=>setLoading(false),200);return()=>clearTimeout(timeout);},[source,category]);
 const sourceItems=useMemo(()=>{
  const unavailable=new Set(lines.filter(line=>!cartAvailable(line)).map(line=>line.key));
  const fromIds=(ids:readonly string[])=>ids.flatMap(id=>{const product=getPreviewProduct(id);if(!product)return [];const item=compareFromProduct(product,selectionFor(id));return unavailable.has(item.key)?[]:[item];});
  if(source==='Cart')return lines.filter(cartAvailable).map(compareFromLine);
  if(source==='Saved')return fromIds(savedIds);
  return fromIds([...new Set(recentIds)]);
 },[lines,source,savedIds,recentIds,selectionFor]);
 const categories=['All',...new Set([...sourceItems,...items].map(item=>getPreviewProduct(item.productId)?.category).filter((name):name is string=>!!name))];
 const candidates=sourceItems.filter(item=>category==='All'||getPreviewProduct(item.productId)?.category===category).map(candidateRow).filter((row):row is CartRow=>!!row);
 const picked=new Set(items.map(item=>item.key));
 const chosenRows=items.map(candidateRow).filter((row):row is CartRow=>!!row);
 const selectGroup=(rows:CartRow[])=>setItems(previous=>{
  const all=rows.every(row=>previous.some(item=>item.key===row.line.key));
  if(all)return previous.filter(item=>!rows.some(row=>row.line.key===item.key));
  return [...previous,...rows.filter(row=>!previous.some(item=>item.key===row.line.key)).map(row=>compareFromLine(row.line))].slice(0,4);
 });
 const tabs=<View style={{gap:8,paddingHorizontal:14,paddingBottom:10}}>
  <View style={s.tabs}>{(['Recently browsed','Cart','Saved'] as const).map(tab=><Pressable key={tab} accessibilityRole="tab" accessibilityState={{selected:source===tab}} onPress={()=>{setSource(tab);setCategory('All');setCategoryPicker(false);}} style={[s.tab,source===tab&&s.tabActive]}><CartText style={{color:source===tab?colors.accent:colors.muted}}>{tab}</CartText></Pressable>)}</View>
  <View style={u.row}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.chipRail} style={u.flex}>{categories.map(value=><CartChip key={value} label={value} selected={category===value} onPress={()=>{setCategory(value);setCategoryPicker(false);}}/>)}</ScrollView><CartAction icon="filter" label="Filter" onPress={()=>setCategoryPicker(value=>!value)}/></View>
 </View>;
 if(result)return <CartSheet title="Compare products" height="90%" onClose={close} testID="preview-cart-comparison-results" footer={<CartButton label="Back to selection" secondary onPress={()=>setResult(false)}/>}>
  <CartText style={u.hint}>Compare the selected offers and configurations.</CartText>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.comparisonColumns}>
   {chosenRows.map(row=><View key={row.line.key} style={s.compareColumn}>
    <CartIconButton name="close" label={'Remove '+row.product.title} onPress={()=>{setItems(previous=>previous.filter(item=>item.key!==row.line.key));if(items.length<=2)setResult(false);}} size={15}/>
    <Pressable accessibilityRole="button" onPress={()=>onProduct(row.product.id,cartSelection(row))}><PreviewImage source={cartImage(row)} style={s.compareImage}/></Pressable>
    <CartText lines={3} style={{minHeight:50}}>{row.product.title}</CartText><CartText style={u.price}>{money(cartLineAmounts(row).net/row.line.quantity)}</CartText>
    {[['Merchant',row.product.sellerName],['Variant',cartOptions(row)||'Standard'],['Quantity',String(row.line.quantity)],['Line total',money(cartLineAmounts(row).net)],['Rating',row.product.rating.toFixed(1)+' · '+row.product.reviewCount],['Delivery',demoShipping(chosenDemoAddress(delivery)).days],['Category',row.product.category],['Material / contents',row.product.specs.find(spec=>spec.label==='Material / contents')?.value??'—'],['Size / format',row.product.specs.find(spec=>spec.label==='Size / format')?.value??'—'],['Returns','See merchant terms']].map(([label,value])=><View key={label} style={s.compareAttribute}><CartText style={u.hint}>{label}</CartText><CartText style={{fontSize:12}}>{value}</CartText></View>)}
    <CartButton label="View product" secondary onPress={()=>onProduct(row.product.id,cartSelection(row))}/>
   </View>)}
  </ScrollView>
 </CartSheet>;
 return <CartSheet title="Select products" height="90%" onClose={close} toolbar={tabs} testID="preview-cart-compare" footer={<><CartText style={[u.hint,{textAlign:'center',marginBottom:5}]}>{items.length}/4 selected · Choose at least two</CartText><CartButton label={'Confirm selection ('+items.length+')'} disabled={items.length<2} onPress={()=>{setCategoryPicker(false);setResult(true);}}/></>}>
  {categoryPicker?<View style={s.filterGrid}>{categories.map(value=><View key={value} style={s.filterCell}><CartChip label={value} selected={category===value} onPress={()=>{setCategory(value);setCategoryPicker(false);}}/></View>)}</View>:loading?<View style={{paddingTop:28,gap:10}}>{[0,1,2].map(value=><View key={value} style={u.row}><View style={s.skeletonImage}/><View style={u.flex}><View style={s.skeletonLine}/><View style={[s.skeletonLine,{width:'55%'}]}/></View></View>)}<ActivityIndicator size="small" color={colors.accent}/></View>:candidates.length?groupCartRows(candidates).map(group=>{
   const count=group.rows.filter(row=>picked.has(row.line.key)).length;
   return <View key={group.id} style={{gap:5}}><View style={u.row}><CartCheck label={'Select products from '+group.name} checked={count===group.rows.length} partial={count>0&&count<group.rows.length} disabled={items.length>=4&&count===0} onPress={()=>selectGroup(group.rows)}/><CartText>{group.name}</CartText></View>
    {group.rows.map(row=><View key={row.line.key} style={s.compareRow}><CartCheck label={'Compare '+row.product.title+' '+cartOptions(row)} checked={picked.has(row.line.key)} disabled={!picked.has(row.line.key)&&items.length>=4} onPress={()=>setItems(previous=>toggleCartComparison(previous,compareFromLine(row.line)))}/><PreviewImage source={cartImage(row)} style={s.compareThumb}/><Pressable accessibilityRole="button" style={u.flex} onPress={()=>setItems(previous=>toggleCartComparison(previous,compareFromLine(row.line)))}><CartText lines={2}>{row.product.title}</CartText><CartText style={u.hint} lines={2}>{cartOptions(row)}</CartText><CartText style={u.price}>{money(cartLineAmounts(row).net/row.line.quantity)}</CartText></Pressable></View>)}
   </View>;
  }):<CartEmpty title="No products here" detail={source==='Recently browsed'&&!recentIds.length?'Products you view will appear here.':'Choose another category or source.'} action={()=>setCategory('All')} label="View all"/>}
 </CartSheet>;
}
const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({
 filterGrid:{flexDirection:'row',flexWrap:'wrap',gap:7},filterCell:{width:'31.7%'},statusCell:{minWidth:'43%'},amountRow:{flexDirection:'row',alignItems:'center',gap:5,minHeight:32},amountDetail:{backgroundColor:colors.soft,padding:8,borderRadius:5,gap:5},thumbnails:{gap:8},thumbnailCell:{alignItems:'center'},thumbnail:{width:55,height:55,borderRadius:5},bigImage:{width:85,height:85,borderRadius:5},variantGrid:{flexDirection:'row',flexWrap:'wrap',gap:7},variantCell:{width:'31.7%',backgroundColor:colors.soft,borderRadius:5,overflow:'hidden',borderWidth:0.5,borderColor:'transparent'},variantList:{flexDirection:'row',alignItems:'center',gap:6,backgroundColor:colors.soft,borderRadius:5,borderWidth:0.5,borderColor:'transparent'},selected:{backgroundColor:colors.blush,borderColor:colors.accent},variantImage:{width:'100%',aspectRatio:1},variantSmallImage:{width:55,height:55,borderRadius:4},tabs:{flexDirection:'row',gap:20,alignItems:'center'},tab:{minHeight:36,justifyContent:'center',borderBottomWidth:1,borderBottomColor:'transparent'},tabActive:{borderBottomColor:colors.accent},chipRail:{gap:6},compareRow:{flexDirection:'row',alignItems:'center',gap:7,paddingBottom:8},compareThumb:{width:76,height:76,borderRadius:5},skeletonImage:{width:72,height:72,borderRadius:5,backgroundColor:colors.soft},skeletonLine:{height:10,width:'90%',borderRadius:4,backgroundColor:colors.soft,marginVertical:5},comparisonColumns:{gap:8,paddingBottom:8},compareColumn:{width:155,paddingHorizontal:7,gap:7,borderRightWidth:0.5,borderRightColor:colors.line},compareImage:{width:'100%',aspectRatio:1,borderRadius:5},compareAttribute:{minHeight:64,paddingVertical:7,borderTopWidth:0.5,borderTopColor:colors.line,gap:3}
});
