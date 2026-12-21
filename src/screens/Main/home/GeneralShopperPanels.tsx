import {generalShoppingText} from '../../../lib/generalShoppingCopy';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import React,{useEffect,useRef,useState,type ReactNode} from 'react';
import {ActivityIndicator,Alert,Pressable,ScrollView,Switch,Text,TextInput,View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {MaterialCommunityIcons} from '@expo/vector-icons';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {colors} from './discovery/PreviewPrimitives';
import {F_INTER} from './homeConstants';
import {generalMoney,type GeneralProduct} from '../../../lib/generalCommerce';
import {compareGeneralOffers,readProductWatch,saveProductWatch,type GeneralOffer,type ProductWatch} from '../../../lib/generalShopper';
import {useCover} from './GeneralProductPresentation';

function Panel({title,onBack,children}:{title:string;onBack:()=>void;children:ReactNode}){
 const {colors:c}=useCommerceTheme({},colors);
 const {locale}=useWantissLanguage();
 return <SafeAreaView edges={['bottom']} style={{flex:1,backgroundColor:c.surface}}>
  <View style={{height:100,flexDirection:'row',alignItems:'flex-end',paddingHorizontal:12,paddingBottom:13,borderBottomWidth:.5,borderColor:c.line}}>
   <Pressable accessibilityRole="button" accessibilityLabel={generalShoppingText("Go back",locale)} onPress={onBack} style={{width:36,height:30,justifyContent:'center'}}><MaterialCommunityIcons name="arrow-left" size={22} color={c.ink}/></Pressable>
   <Text style={{fontFamily:F_INTER,fontSize:17,fontWeight:'400',color:c.ink,height:30,textAlignVertical:'center',paddingTop:4}}>{generalShoppingText(title,locale)}</Text>
  </View>
  {children}
 </SafeAreaView>;
}
function Action({label,onPress,disabled=false,strong=false}:{label:string;onPress:()=>void;disabled?:boolean;strong?:boolean}){
 const {colors:c}=useCommerceTheme({},colors);
 const {locale}=useWantissLanguage();
 return <Pressable accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={{minHeight:42,paddingHorizontal:12,justifyContent:'center',alignItems:'center',borderRadius:7,backgroundColor:strong?c.accent:c.soft,opacity:disabled ? .5 : 1}}><Text style={{fontFamily:F_INTER,fontSize:13,fontWeight:'400',color:strong?'#fff':c.ink}}>{generalShoppingText(label,locale)}</Text></Pressable>;
}
const availableText=(stock:number,locale:ReturnType<typeof useWantissLanguage>['locale'])=>generalShoppingText(stock>0?'In stock · {count}':'Out of stock',locale,{count:stock});
function VariantChoices({product,selected,onSelect}:{product:GeneralProduct;selected:string;onSelect:(id:string)=>void}){
 const {colors:c}=useCommerceTheme({},colors);
 if(product.skus.length<=1)return null;
 return <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:6,paddingVertical:8}}>{product.skus.map(s=><Pressable key={s.id} accessibilityRole="radio" accessibilityState={{selected:s.id===selected}} onPress={()=>onSelect(s.id)} style={{borderWidth:.5,borderColor:s.id===selected?c.accent:c.line,borderRadius:6,minHeight:36,justifyContent:'center',paddingHorizontal:10}}><Text style={{fontFamily:F_INTER,color:s.id===selected?c.accent:c.ink,fontSize:12}}>{s.name}</Text></Pressable>)}</ScrollView>;
}
export function GeneralComparisonScreen({marketId,product,skuId,onBack,onOpen}:{marketId:string;product:GeneralProduct;skuId:string;onBack:()=>void;onOpen:(productId:string,skuId:string)=>Promise<void>}) {
 const {locale}=useWantissLanguage(),t=(source:string)=>generalShoppingText(source,locale);
 const {colors:c}=useCommerceTheme({},colors),cover=useCover(marketId);
 const [rows,setRows]=useState<GeneralOffer[]|null>(null),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0),[opening,setOpening]=useState(false);
 const [selectedSku,setSelectedSku]=useState(skuId);const sku=product.skus.find(k=>k.id===selectedSku);
 useEffect(()=>{let active=true;setRows(null);setFailed(false);void compareGeneralOffers(marketId,product.id,selectedSku).then(v=>{if(active)setRows(v);}).catch(()=>{if(active)setFailed(true);});return()=>{active=false;};},[marketId,product.id,selectedSku,attempt]);
 const row=(r:GeneralOffer,source=false)=><View key={r.sku_id} style={{paddingVertical:12,flexDirection:'row',gap:10,borderBottomWidth:.5,borderColor:c.line,alignItems:'center'}}>
  {cover(r.product_id,{width:62,height:62,borderRadius:6})}<View style={{flex:1}}><Text style={{fontFamily:F_INTER,color:c.ink,fontSize:14}}>{r.merchant_name}</Text><Text style={{fontFamily:F_INTER,color:c.muted,fontSize:12,marginTop:3}}>{r.sku_name} · {availableText(r.stock,locale)}</Text><Text style={{fontFamily:F_INTER,color:c.accent,fontSize:14,marginTop:4}}>{generalMoney(r.price_minor,r.currency)}</Text></View>
  {source?<Text style={{fontFamily:F_INTER,color:c.muted,fontSize:11}}>{t('Current seller')}</Text>:<Action label="View" disabled={opening} onPress={()=>{setOpening(true);void onOpen(r.product_id,r.sku_id).catch(()=>Alert.alert('Unavailable','This product is no longer available.')).finally(()=>setOpening(false));}}/>}
 </View>;
 return <Panel title="Compare sellers" onBack={onBack}><ScrollView contentContainerStyle={{padding:14}}>
  <Text style={{fontFamily:F_INTER,fontSize:14,color:c.ink,marginBottom:6}}>{product.title}</Text>
  <VariantChoices product={product} selected={selectedSku} onSelect={setSelectedSku}/>
  {sku?row({product_id:product.id,sku_id:sku.id,sku_name:sku.name,merchant_name:product.merchant_name,currency:product.currency,price_minor:sku.price_minor,stock:sku.stock??0},true):null}
  <Text style={{fontFamily:F_INTER,color:c.muted,fontSize:12,marginVertical:12}}>{t('Only the same verified supplier item and exact variant in your shopping country. Delivery is checked separately.')}</Text>
  {failed?<Action label="Could not load sellers · Retry" onPress={()=>setAttempt(v=>v+1)}/>:rows===null?<ActivityIndicator color={c.accent}/>:rows.length?rows.map(x=>row(x)):<Text style={{fontFamily:F_INTER,color:c.muted,fontSize:13,paddingVertical:14}}>{t('No verified matching sellers are available for this variant.')}</Text>}
 </ScrollView></Panel>;
}
export function GeneralWatchScreen({marketId,product,skuId,onBack}:{marketId:string;product:GeneralProduct;skuId:string;onBack:()=>void}){
 const {locale}=useWantissLanguage(),t=(source:string)=>generalShoppingText(source,locale);
 const {colors:c}=useCommerceTheme({},colors);
 const [watch,setWatch]=useState<ProductWatch>(),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0),[busy,setBusy]=useState(false),[saved,setSaved]=useState(false);
 const [selectedSku,setSelectedSku]=useState(skuId);const sku=product.skus.find(x=>x.id===selectedSku);
 useEffect(()=>{let active=true;setWatch(undefined);setFailed(false);void readProductWatch(marketId,selectedSku).then(v=>{if(active)setWatch(v);}).catch(()=>{if(active)setFailed(true);});return()=>{active=false;};},[marketId,selectedSku,attempt]);
 const choices=[['price_drop','Price drops'],['restock','Back in stock'],['promotion','New promotions']] as const;
 const save=()=>{if(!watch||busy)return;setBusy(true);void saveProductWatch(marketId,selectedSku,watch).then(v=>{setWatch(v);setSaved(true);}).catch(()=>Alert.alert('Could not save alerts','Please retry.')).finally(()=>setBusy(false));};
 return <Panel title="Shopping alerts" onBack={onBack}><ScrollView contentContainerStyle={{padding:14,gap:8}}>
  <Text style={{fontFamily:F_INTER,color:c.ink,fontSize:15}}>{product.title}</Text>
  <VariantChoices product={product} selected={selectedSku} onSelect={id=>{if(!busy){setSaved(false);setSelectedSku(id);}}}/>
  <Text style={{fontFamily:F_INTER,color:c.muted,fontSize:13}}>{sku?.name} · {sku?generalMoney(sku.price_minor,product.currency):''}</Text>
  {failed?<Action label="Could not load alerts · Retry" onPress={()=>setAttempt(v=>v+1)}/>:!watch?<ActivityIndicator color={c.accent}/>:<>
   {choices.map(([key,label])=><View key={key} style={{minHeight:48,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:.5,borderColor:c.line}}><Text style={{fontFamily:F_INTER,color:c.ink,fontSize:14}}>{t(label)}</Text><Switch accessibilityLabel={t(label)} disabled={busy} value={watch[key]} onValueChange={value=>{setSaved(false);setWatch(old=>old?{...old,[key]:value}:old);}} trackColor={{true:c.accent}}/></View>)}
   <Action label={busy?'Saving…':saved?'Saved':'Save alerts'} strong disabled={busy||saved} onPress={save}/>
   <Text style={{fontFamily:F_INTER,color:c.muted,fontSize:12,marginTop:5}}>{t('Notifications appear in Wantiss. Alerts follow this exact variant and start from the current price and stock.')}</Text>
   <Text style={{fontFamily:F_INTER,color:c.ink,fontSize:15,marginTop:16}}>{t('Observed price history')}</Text>
   {watch.history.length?watch.history.map(h=><View key={h.observed_at} style={{flexDirection:'row',justifyContent:'space-between',paddingVertical:10,borderBottomWidth:.5,borderColor:c.line}}><Text style={{fontFamily:F_INTER,color:c.muted,fontSize:12}}>{new Date(h.observed_at).toLocaleString(locale==='ht'?'fr-HT':locale)}</Text><Text style={{fontFamily:F_INTER,color:c.ink,fontSize:13}}>{generalMoney(h.price_minor,h.currency)}</Text></View>):<Text style={{fontFamily:F_INTER,color:c.muted,fontSize:12}}>{t('No observed price changes yet. Turn on an alert to begin tracking.')}</Text>}
  </>}
 </ScrollView></Panel>;
}
export type SavedCartSelection={skuId:string;quantity:number};
export function GeneralSavedManage({marketId,products,collection,onBack,onAdd,onRename,onRemoveCollection}:{marketId:string;products:GeneralProduct[];collection:string;onBack:()=>void;onAdd:(rows:SavedCartSelection[])=>Promise<void>;onRename:(name:string)=>Promise<void>;onRemoveCollection:()=>Promise<void>}) {
 const {locale}=useWantissLanguage(),t=(source:string)=>generalShoppingText(source,locale);
 const {colors:c}=useCommerceTheme({},colors),cover=useCover(marketId);
 const [picked,setPicked]=useState<Record<string,SavedCartSelection|undefined>>({}),[busy,setBusy]=useState(false),[name,setName]=useState(collection),[editName,setEditName]=useState(false);
 const lock=useRef(false);
 const selected=Object.values(picked).filter((x):x is SavedCartSelection=>!!x);
 const perform=async(fn:()=>Promise<void>,success:string)=>{if(lock.current)return;lock.current=true;setBusy(true);try{await fn();Alert.alert('Saved products',success);}catch{Alert.alert('Could not complete','Availability or cart contents may have changed. Refresh and retry.');}finally{lock.current=false;setBusy(false);}};
 return <Panel title="Manage saved products" onBack={onBack}>
  <ScrollView automaticallyAdjustKeyboardInsets keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={{paddingHorizontal:14,paddingBottom:22}}>
   {collection?<View style={{paddingVertical:10,borderBottomWidth:.5,borderColor:c.line,gap:8}}>
    <Text style={{fontFamily:F_INTER,color:c.ink,fontSize:14}}>{collection}</Text>
    {editName?<><TextInput accessibilityLabel="Collection name" value={name} onChangeText={setName} maxLength={40} style={{borderWidth:.5,borderColor:c.line,borderRadius:7,padding:10,color:c.ink,fontFamily:F_INTER}}/><Action label="Save name" disabled={busy||!name.trim()} onPress={()=>void perform(async()=>{await onRename(name.trim());setEditName(false);},'Collection renamed.')}/></>:<View style={{flexDirection:'row',gap:8}}><Action label="Rename collection" disabled={busy} onPress={()=>setEditName(true)}/><Action label="Delete collection" disabled={busy} onPress={()=>Alert.alert('Delete collection?','Products stay saved.',[{text:'Cancel',style:'cancel'},{text:'Delete',style:'destructive',onPress:()=>void perform(onRemoveCollection,'Collection removed.')}])}/></View>}
   </View>:null}
   <Text style={{fontFamily:F_INTER,color:c.muted,fontSize:12,paddingVertical:12}}>Select the exact variant of each product to add it to your existing cart.</Text>
   {products.length?products.map(product=><View key={product.id} style={{paddingVertical:11,borderBottomWidth:.5,borderColor:c.line,gap:7}}>
    <View style={{flexDirection:'row',gap:10,alignItems:'center'}}>{cover(product.id,{width:55,height:55,borderRadius:6})}<View style={{flex:1}}><Text style={{fontFamily:F_INTER,color:c.ink,fontSize:13}} numberOfLines={2}>{product.title}</Text><Text style={{fontFamily:F_INTER,color:c.muted,fontSize:12,marginTop:3}}>{product.merchant_name}</Text></View>{picked[product.id]?<Action label="Remove" disabled={busy} onPress={()=>setPicked(old=>({...old,[product.id]:undefined}))}/>:null}</View>
    {product.skus.filter(s=>s.available&&(s.stock??0)>0).length?product.skus.filter(s=>s.available&&(s.stock??0)>0).map(sku=><Pressable key={sku.id} accessibilityRole="radio" accessibilityState={{selected:picked[product.id]?.skuId===sku.id,disabled:busy}} disabled={busy} onPress={()=>setPicked(old=>({...old,[product.id]:{skuId:sku.id,quantity:1}}))} style={{paddingVertical:8,paddingHorizontal:10,borderRadius:6,borderWidth:.5,borderColor:picked[product.id]?.skuId===sku.id?c.accent:c.line,flexDirection:'row',alignItems:'center',gap:7}}><MaterialCommunityIcons name={picked[product.id]?.skuId===sku.id?'radiobox-marked':'radiobox-blank'} size={18} color={picked[product.id]?.skuId===sku.id?c.accent:c.muted}/><Text style={{fontFamily:F_INTER,color:c.ink,flex:1,fontSize:12}}>{sku.name}</Text><Text style={{fontFamily:F_INTER,color:c.ink,fontSize:12}}>{generalMoney(sku.price_minor,product.currency)}</Text></Pressable>):<Text style={{fontFamily:F_INTER,color:c.muted,fontSize:12}}>{t('Unavailable')}</Text>}
    {picked[product.id]?<View style={{flexDirection:'row',alignItems:'center',gap:12}}><Action label="−" disabled={busy||picked[product.id]!.quantity<=1} onPress={()=>setPicked(old=>({...old,[product.id]:{...old[product.id]!,quantity:Math.max(1,old[product.id]!.quantity-1)}}))}/><Text style={{fontFamily:F_INTER,color:c.ink}}>{picked[product.id]!.quantity}</Text><Action label="+" disabled={busy||picked[product.id]!.quantity>=(product.skus.find(s=>s.id===picked[product.id]!.skuId)?.stock??0)} onPress={()=>setPicked(old=>({...old,[product.id]:{...old[product.id]!,quantity:old[product.id]!.quantity+1}}))}/></View>:null}
   </View>):<Text style={{fontFamily:F_INTER,color:c.muted}}>{t('No available saved products.')}</Text>}
  </ScrollView>
  <View style={{padding:12,borderTopWidth:.5,borderColor:c.line}}><Action label={busy?'Adding…':'Add '+selected.length+' to cart'} strong disabled={busy||!selected.length} onPress={()=>void perform(async()=>{await onAdd(selected);setPicked({});},'Selected variants added to your cart.')}/></View>
 </Panel>;
}
export function GeneralHiddenScreen({marketId,ids,products,onBack,onRestore}:{marketId:string;ids:string[];products:GeneralProduct[];onBack:()=>void;onRestore:(id:string)=>Promise<void>}){
 const {locale}=useWantissLanguage(),t=(source:string)=>generalShoppingText(source,locale);
 const {colors:c}=useCommerceTheme({},colors),cover=useCover(marketId);const [busy,setBusy]=useState(false);
 return <Panel title="Hidden products" onBack={onBack}><ScrollView contentContainerStyle={{padding:14}}>
  {ids.length?ids.map(id=>{const p=products.find(x=>x.id===id);return <View key={id} style={{paddingVertical:12,flexDirection:'row',alignItems:'center',gap:10,borderBottomWidth:.5,borderColor:c.line}}>{p?cover(id,{width:48,height:48,borderRadius:5}):null}<Text style={{fontFamily:F_INTER,color:c.ink,flex:1,fontSize:13}}>{p?.title??t('Unavailable product')}</Text><Action label="Restore" disabled={busy} onPress={()=>{setBusy(true);void onRestore(id).catch(()=>Alert.alert('Could not restore product')).finally(()=>setBusy(false));}}/></View>}):<Text style={{fontFamily:F_INTER,color:c.muted,fontSize:13}}>{t('No hidden products.')}</Text>}
 </ScrollView></Panel>;
}
