import {GeneralQuantityPricingStrip} from '../GeneralQuantityPricingStrip';
import {generalQuantityMinimum,generalQuantityUnitPrice,type GeneralQuantityTier,type GeneralQuantityScope} from '../../../../lib/generalQuantityPricing';
import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React,{useRef,useState} from 'react';
import {KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {Feather} from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import {colors,PreviewImage} from './PreviewPrimitives';
import {formatPreviewPrice,formatShoppingPrice,initialPreviewSelection,type PreviewProduct,type PreviewSelection} from './previewTypes';
import {normalizePreviewSelection} from './previewState';

export type StoreUtility='account'|'orders'|'share'|'support'|'feedback'|'report'|'states';
export type StoreViewState='ready'|'loading'|'error'|'empty'|'offline';
const LABELS:Record<StoreUtility,string>={account:'My Wantiss',orders:'My orders',share:'Share shop',support:'Customer service',feedback:'Feedback',report:'Report shop',states:'Display options'};
function Action({label,onPress,primary=false,disabled=false,testID}:{label:string;onPress:()=>void;primary?:boolean;disabled?:boolean;testID?:string}){
 const {styles:s,colors}=useTheme();
 return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={[s.action,primary&&s.primary,disabled&&{opacity:.45}]}>
  <Text style={[s.actionText,primary&&s.primaryText]}>{label}</Text>{!primary?<Feather name="chevron-right" size={16} color={colors.muted}/>:null}
 </Pressable>;
}
function Layer({title,bottom,onClose,children}:{title:string;bottom:number;onClose:()=>void;children:React.ReactNode}){
 const {styles:s,colors}=useTheme();
 const {height}=useWindowDimensions();
 return <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={s.layer} accessibilityViewIsModal>
  <Pressable accessibilityRole="button" accessibilityLabel={'Dismiss '+title} onPress={onClose} style={s.scrim}/>
  <View style={[s.sheet,{maxHeight:height*.82,paddingBottom:Math.max(12,bottom)}]} testID="preview-store-detail-sheet">
   <View style={s.handle}/><View style={s.header}><Text accessibilityRole="header" style={s.title}>{title}</Text>
    <Pressable accessibilityRole="button" accessibilityLabel={'Close '+title} onPress={onClose} hitSlop={9}><Feather name="x" size={20} color={colors.ink}/></Pressable></View>
   <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={s.content}>{children}</ScrollView>
  </View>
 </KeyboardAvoidingView>;
}
export function PreviewStoreQuickOptions({product,initial,bottom,onClose,onAdd,variants,renderOptions,quantityTiers,quantityScope,quantityMinimum,quantityLocale}:{
 product:PreviewProduct;initial?:PreviewSelection;bottom:number;onClose:()=>void;onAdd:(selection:PreviewSelection)=>void|Promise<void>;
 variants?:readonly {id:string;name:string;priceMinor:number;stock:number;available:boolean}[];
 renderOptions?:(selection:PreviewSelection,onChange:(value:PreviewSelection)=>void)=>React.ReactNode;
 quantityTiers?:readonly GeneralQuantityTier[];quantityScope?:GeneralQuantityScope;quantityMinimum?:number;quantityLocale?:string;
}){
 const {styles:s,colors}=useTheme();
 const [selection,setSelection]=useState(()=>variants&&initial?initial:normalizePreviewSelection(product,initial??initialPreviewSelection(product)));
 const [saving,setSaving]=useState(false),[error,setError]=useState(false);
 const committed=useRef(false);
 const variant=variants?.find(row=>row.id===selection.options.sku);
 const max=variants?Math.max(1,Math.min(10000,variant?.stock??0)):99;
 const price=(count:number)=>variants?(variant?formatShoppingPrice(product,(generalQuantityUnitPrice(quantityTiers,selection.quantity,variant.priceMinor)??variant.priceMinor)*count/100):'Choose options'):formatPreviewPrice(product.price*count);
 const submit=async()=>{
  if(committed.current||!!variants&&(!variant?.available||variant.stock<1||selection.quantity>max))return;
  committed.current=true;
  if(variants){setSaving(true);setError(false);}
  try{await onAdd(variants?selection:normalizePreviewSelection(product,selection));}
  catch{committed.current=false;setSaving(false);setError(true);}
 };
 return <Layer title="Choose options" bottom={bottom} onClose={onClose}>
  <View style={s.item}><PreviewImage source={product.images[selection.mediaIndex]??product.images[0]} style={s.photo} showSkeleton/>
   <View style={{flex:1,minWidth:0}}><Text style={s.title} numberOfLines={2}>{product.title}</Text><Text style={s.price}>{price(1)}</Text></View></View>
  {variants?<GeneralQuantityPricingStrip tiers={quantityTiers??[]} minimum={generalQuantityMinimum(quantityTiers,quantityMinimum)} scope={quantityScope} locale={quantityLocale} quantity={selection.quantity} money={minor=>formatShoppingPrice(product,minor/100)}/>:null}
  {renderOptions?renderOptions(selection,value=>{if(!saving)setSelection(value);}):product.options.map(option=><View key={option.id} style={s.group}><Text style={s.title}>{option.label}</Text><View style={s.choices}>
   {option.values.map(value=>{
    const choice=variants?.find(row=>row.id===value),selected=selection.options[option.id]===value;
    const disabled=saving||!!variants&&!choice?.available,label=choice?.name??value;
    return <Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:selected,disabled}} accessibilityLabel={option.label+': '+label}
     disabled={disabled} onPress={()=>setSelection(prev=>({...prev,options:{...prev.options,[option.id]:value}}))}
     style={[s.choice,selected&&s.choiceSelected,disabled&&{opacity:.45}]}><Text style={[s.copy,selected&&{color:colors.accent}]}>{label}</Text></Pressable>;
   })}
  </View></View>)}
  <View style={s.quantity}><Text style={s.title}>Quantity</Text><View style={s.stepper}>
   <Pressable accessibilityRole="button" accessibilityLabel="Decrease quantity" disabled={saving||selection.quantity<=1} onPress={()=>setSelection(p=>({...p,quantity:Math.max(1,p.quantity-1)}))} style={s.step}><Feather name="minus" size={19} color={colors.ink}/></Pressable>
   {variants?<TextInput accessibilityLabel="Quantity" keyboardType="number-pad" selectTextOnFocus value={String(selection.quantity)} onChangeText={v=>{if(/^\d+$/.test(v))setSelection(p=>({...p,quantity:Math.max(1,Math.min(max,Number(v)))}));}} style={[s.title,{minWidth:40,textAlign:'center',padding:0}]}/>:<Text style={s.title}>{selection.quantity}</Text>}<Pressable accessibilityRole="button" accessibilityLabel="Increase quantity" disabled={saving||selection.quantity>=max} onPress={()=>setSelection(p=>({...p,quantity:Math.min(max,p.quantity+1)}))} style={s.step}><Feather name="plus" size={19} color={colors.ink}/></Pressable>
  </View></View>
  <View style={s.quantity}><Text style={s.copy}>Item total</Text><Text style={s.price}>{price(selection.quantity)}</Text></View>
  {error?<Text accessibilityRole="alert" style={s.note}>Could not add this variant. Check the available quantity and try again.</Text>:null}
  <Action testID="preview-store-quick-add" label={saving?'Adding…':'Add to cart'} primary disabled={saving||!!variants&&(!variant?.available||variant.stock<1||selection.quantity>max)} onPress={()=>void submit()}/>
 </Layer>;
}
export function PreviewStoreUtilitySheet({utility,seller,bottom,following,cartCount,savedCount,recentCount,onClose,onUtility,onMessage,onSaved,onRecent,onCart,onFollow,onState}:{
 utility:StoreUtility;seller:string;bottom:number;following:boolean;cartCount:number;savedCount:number;recentCount:number;onClose:()=>void;onUtility:(value:StoreUtility)=>void;onMessage:()=>void;onSaved:()=>void;onRecent:()=>void;onCart:()=>void;onFollow:()=>void;onState:(value:StoreViewState)=>void;
}){
 const {styles:s,colors}=useTheme();
 const [draft,setDraft]=useState(''),[reason,setReason]=useState(''),[result,setResult]=useState(''),[topic,setTopic]=useState(''),[copying,setCopying]=useState(false),[sent,setSent]=useState(false);
 const topics:Record<string,string>={'Delivery and returns':'Open a product to view delivery and return information.','Payment and orders':'Ordering and payment are unavailable.','Account and safety':'Choose a reason to save a report.'};
 return <Layer title={LABELS[utility]} bottom={bottom} onClose={onClose}>
  {utility==='account'?<><Action label={'Saved at this shop ('+savedCount+')'} onPress={onSaved}/><Action label={'Recently viewed ('+recentCount+')'} onPress={onRecent}/><Action label={'Cart ('+cartCount+')'} onPress={onCart}/><Action label="My orders" onPress={()=>onUtility('orders')}/><Action label={following?'Unfollow shop':'Follow shop'} onPress={onFollow}/></>:null}
  {utility==='orders'?<><View style={s.empty}><Feather name="package" size={34} color={colors.muted}/><Text style={s.title}>No orders</Text><Text style={s.copy}>Ordering is unavailable.</Text></View><Action label="View cart" primary onPress={onCart}/></>:null}
  {utility==='share'?<><View style={s.group}><Text style={s.title}>{seller}</Text><Text style={s.copy}>Explore this shop in Wantiss.</Text><Text style={s.note}>Public link unavailable.</Text></View>
   <Action label={copying?'Copying…':'Copy shop name'} primary disabled={copying} onPress={async()=>{setCopying(true);try{const ok=await Clipboard.setStringAsync(seller+' · Wantiss');setResult(ok?'Shop name copied.':'Could not copy. Please try again.');}catch{setResult('Could not copy. Please try again.');}finally{setCopying(false);}}}/></>:null}
  {utility==='support'?<>{Object.keys(topics).map(label=><Action key={label} label={label} onPress={()=>setTopic(label)}/>)}{topic?<Text style={s.copy}>{topics[topic]}</Text>:null}<Action label="Message this shop" primary onPress={onMessage}/></>:null}
  {utility==='feedback'||utility==='report'?(sent?<View style={s.empty}><Feather name="check-circle" size={30} color={colors.accent}/><Text style={s.title}>Done</Text><Text style={s.copy}>Nothing was sent or stored.</Text><Action label="Done" onPress={onClose}/></View>:<>
   {utility==='report'?<><Text style={s.title}>Reason</Text><View style={s.choices}>{['Misleading information','Inappropriate listing','Other'].map(value=><Pressable key={value} accessibilityRole="radio" accessibilityState={{checked:reason===value}} onPress={()=>setReason(value)} style={[s.choice,reason===value&&s.choiceSelected]}><Text style={s.copy}>{value}</Text></Pressable>)}</View></>:null}
   <TextInput multiline accessibilityLabel="Details" placeholder="Describe the issue…" placeholderTextColor={colors.muted} value={draft} maxLength={400} onChangeText={setDraft} style={s.input}/>
   <Action label="Save report" primary disabled={!draft.trim()||(utility==='report'&&!reason)} onPress={()=>setSent(true)}/>
  </>):null}
  {utility==='states'?<>{([{value:'loading',label:'Loading'},{value:'empty',label:'Empty catalogue'},{value:'error',label:'Unable to load'},{value:'offline',label:'Offline'},{value:'ready',label:'Normal catalogue'}] as const).map(option=><Action key={option.value} label={option.label} onPress={()=>onState(option.value)}/>)}</>:null}
  {!!result?<Text accessibilityLiveRegion="polite" style={s.copy}>{result}</Text>:null}
 </Layer>;
}
export function PreviewStoreState({state,grid,onRetry}:{state:Exclude<StoreViewState,'ready'>;grid:boolean;onRetry:()=>void}){
 const {styles:s,colors}=useTheme();
 if(state==='loading')return <View style={s.state} accessibilityLabel="Loading products" testID="preview-store-loading"><ScrollView><View style={[s.skeletons,grid&&s.skeletonGrid]}>{[0,1,2,3].map(i=><View key={i} style={[s.skeletonRow,grid&&s.skeletonTile]}><View style={[s.skeletonImage,grid&&{width:'100%'}]}/><View style={s.skeletonCopy}><View style={s.line}/><View style={[s.line,{width:'65%'}]}/><View style={[s.line,{width:'35%',marginTop:16}]}/></View></View>)}</View><Action label="Load products" onPress={onRetry}/></ScrollView></View>;
 const failed=state==='error'||state==='offline';
 return <View style={s.state} testID={'preview-store-state-'+state}><View style={s.empty}><Feather name={failed?'wifi-off':'shopping-bag'} size={34} color={colors.muted}/><Text style={s.title}>{state==='offline'?'You are offline':failed?'Unable to load this shop':'No products to show'}</Text></View><Action label={failed?'Try again':'View products'} primary onPress={onRetry}/></View>;
}
const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({
 layer:{...StyleSheet.absoluteFill,zIndex:8,justifyContent:'flex-end'},scrim:{...StyleSheet.absoluteFill,backgroundColor:'#00000066'},
 sheet:{backgroundColor:colors.surface,borderTopLeftRadius:18,borderTopRightRadius:18,paddingHorizontal:15,paddingTop:9},handle:{alignSelf:'center',height:3,width:32,borderRadius:2,backgroundColor:colors.line,marginBottom:9},
 header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingBottom:10},content:{gap:10,paddingBottom:8},
 title:{fontSize:14,fontWeight:'500',color:colors.ink},copy:{fontSize:12,lineHeight:18,color:colors.ink},note:{fontSize:10,lineHeight:15,color:colors.muted},
 action:{minHeight:42,paddingHorizontal:12,paddingVertical:9,borderBottomWidth:.5,borderColor:colors.line,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},
 actionText:{fontSize:13,color:colors.ink,flexShrink:1},primary:{borderRadius:10,backgroundColor:colors.accent,justifyContent:'center',borderBottomWidth:0},primaryText:{color:'#fff',fontWeight:'500'},
 item:{flexDirection:'row',alignItems:'center',gap:10},photo:{width:74,height:74,borderRadius:6},price:{fontSize:17,fontWeight:'600',color:colors.accent},
 group:{gap:7},choices:{flexDirection:'row',flexWrap:'wrap',gap:7},choice:{padding:9,borderWidth:.5,borderColor:colors.line,borderRadius:5},choiceSelected:{backgroundColor:colors.blush,borderColor:colors.accent},
 quantity:{flexDirection:'row',alignItems:'center',justifyContent:'space-between'},stepper:{flexDirection:'row',alignItems:'center',gap:9},step:{padding:9,backgroundColor:colors.soft,borderRadius:4},
 input:{minHeight:85,padding:10,borderWidth:.5,borderColor:colors.line,borderRadius:6,color:colors.ink,textAlignVertical:'top'},
 empty:{alignItems:'center',gap:10,paddingVertical:25,paddingHorizontal:10},state:{...StyleSheet.absoluteFill,zIndex:3,backgroundColor:colors.surface,padding:12},
 skeletons:{gap:8},skeletonGrid:{flexDirection:'row',flexWrap:'wrap',justifyContent:'space-between'},skeletonRow:{flexDirection:'row',gap:8},skeletonTile:{width:'48%',flexDirection:'column'},
 skeletonImage:{width:'39%',aspectRatio:1,backgroundColor:colors.soft,borderRadius:5},skeletonCopy:{flex:1,gap:8,paddingTop:6},line:{height:8,backgroundColor:colors.soft,borderRadius:3},
});
