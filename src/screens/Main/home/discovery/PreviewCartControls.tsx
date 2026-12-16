import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React,{useEffect,useState,type ReactNode,type MutableRefObject} from 'react';
import {Keyboard,KeyboardAvoidingView,Platform,Pressable,ScrollView,StyleSheet,Text,View,type TextStyle,type StyleProp,type ViewStyle} from 'react-native';
import Svg,{Path} from 'react-native-svg';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {colors} from './PreviewPrimitives';
import {PreviewAddressEditor} from './PreviewAddressEditor';
import AddressesScreen from '../../mainAddressesScreen';
import {SavedAddressRow} from '../../../../shared/addresses/SavedAddressRow';
import {visibleDemoAddresses,selectDemoAddress,saveDemoAddress,setDemoDefault,removeDemoAddress,chosenDemoAddress,type DemoDelivery,type DemoAddress} from './previewProductDisclosureModel';
import {formatPreviewPrice} from './previewTypes';

/** Cart-only primitives. Keep the approved WTX-TB-001 surface unchanged. */
const paths={
 back:'m15 5-7 7 7 7',next:'m9 5 7 7-7 7',down:'m5 9 7 7 7-7',up:'m5 15 7-7 7 7',close:'M6 6l12 12M18 6 6 18',
 search:'M10.5 18a7.5 7.5 0 1 0 0-15 7.5 7.5 0 0 0 0 15Zm5.5-2 5 5',
 pin:'M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0Z M12 7a3 3 0 1 0 0 6 3 3 0 0 0 0-6Z',
 compare:'M3 7h18m-4-4 4 4-4 4M21 17H3m4-4-4 4 4 4',
 filter:'M3 5h18M6 12h12M10 19h4M8 3v4m8 3v4m-4 3v4',
 check:'m5 12 5 5 9-10',minus:'M5 12h14',plus:'M12 5v14M5 12h14',
 trash:'M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
 edit:'m4 16-1 5 5-1L20 8l-4-4L4 16Zm10-10 4 4',
 grip:'M6 7h12M6 12h12M6 17h12',
 store:'M3 10 5 4h14l2 6v3a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0v-3ZM5 16v5h14v-5M10 21v-5h4v5',
 share:'M12 15V3m-4 4 4-4 4 4M5 11v9h14v-9',
 heart:'M12 20 4 12a5 5 0 0 1 8-6 5 5 0 0 1 8 6Z',
 wallet:'M4 5h15v4H4a2 2 0 0 1 0-4Zm-2 2v12a2 2 0 0 0 2 2h17V9H4m17 4h-6v4h6',
 card:'M4.5 5h15A2.5 2.5 0 0 1 22 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-15A2.5 2.5 0 0 1 2 16.5v-9A2.5 2.5 0 0 1 4.5 5ZM2 10h20M6 15h4m4 0h2',
 hug:'M7.6 8.8a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4ZM16.4 8.8a2.7 2.7 0 1 0 0-5.4 2.7 2.7 0 0 0 0 5.4ZM3 20v-4.6c0-3 2-5.2 4.7-5.2 1.7 0 3 .8 4.1 2.1l2.8 3.1a1.8 1.8 0 0 0 2.7-2.3l-1.4-1.6M21 20v-4.6c0-3-2-5.2-4.7-5.2-1.2 0-2.4.5-3.3 1.2M6.8 14l2.5 2.7a2.4 2.4 0 0 0 3.3.2l1.2-1M6.8 20v-3.3M17.2 20v-3.7',
 shuffle:'M3 6h3c4 0 6 12 10 12h5m-4-4 4 4-4 4M3 18h3c4 0 6-12 10-12h5m-4-4 4 4-4 4',
 truck:'M2 5h13v13H2zM15 10h4l3 4v4h-7M7 21a2 2 0 1 0 0-4 2 2 0 0 0 0 4Zm12 0a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
 info:'M12 11v6m0-10v1M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Z',
 receipt:'M5 3h14v18l-3-2-4 2-4-2-3 2ZM8 7h8M8 11h8M8 15h5',
 clock:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 4v6l4 2',
 tag:'M3 3h9l9 9-9 9-9-9ZM8 8h.1',
 star:'m12 2 3 7 7 1-5 5 1 7-6-4-6 4 1-7-5-5 7-1Z',
 folder:'M3 7V5h7l2 3h9v12H3Z',
 message:'M3 4h18v13H9l-6 4z',
 qr:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h4v4h-7z',
 camera:'M3 6h4l2-3h6l2 3h4v15H3Zm9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Z',
 mic:'M9 4a3 3 0 0 1 6 0v8a3 3 0 0 1-6 0ZM5 11v1a7 7 0 0 0 14 0v-1M12 19v3m-4 0h8',
 grid:'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z',
 list:'M4 5h4v4H4zM4 15h4v4H4zM12 7h8M12 17h8',
 shield:'M12 3 4 6v6c0 5 8 9 8 9s8-4 8-9V6Zm-4 9 3 3 5-6',
 television:'M3 6h18v13H3Zm7 4 5 3-5 3ZM8 3l4 3 4-3',
 smile:'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM8 9h.1m7.9 0h.1M7 14c2 5 8 5 10 0',
 cart:'M2 4h3l3 11h12l2-8H6m3 12h.1m9 0h.1'
} as const;
export type CartIconName=keyof typeof paths;
export function CartIcon({name,size=18,color}:{name:CartIconName;size?:number;color?:string}){
 const {colors}=useTheme();color=color??colors.ink;
 return <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={name==='back'?1.4:1.25} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"><Path d={paths[name]}/></Svg>;
}
export const money=(cents:number)=>formatPreviewPrice(cents/100);
export function CartText({children,style,lines}:{children:ReactNode;style?:StyleProp<TextStyle>;lines?:number}){
 const {styles:s}=useTheme();
 return <Text numberOfLines={lines} style={[s.copy,style]}>{children}</Text>;
}
export function CartIconButton({name,label,onPress,size=19,color,testID,disabled=false}:{name:CartIconName;label:string;onPress:()=>void;size?:number;color?:string;testID?:string;disabled?:boolean}){
 const {styles:s}=useTheme();
 return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} hitSlop={5} style={({pressed})=>[s.iconButton,pressed&&s.pressed,disabled&&s.disabled]}><CartIcon name={name} size={size} color={color}/></Pressable>;
}
export function CartCheck({checked,partial=false,disabled=false,label,onPress}:{checked:boolean;partial?:boolean;disabled?:boolean;label:string;onPress:()=>void}){
 const {styles:s}=useTheme();
 const selection=partial?'mixed':checked;
 return <Pressable accessibilityRole="checkbox" accessibilityLabel={label} aria-checked={selection} accessibilityState={{checked:selection,disabled}} disabled={disabled} onPress={onPress} hitSlop={6} style={s.checkTarget}><View style={[s.check,(checked||partial)&&s.checkActive,disabled&&s.checkDisabled]}>{checked||partial?<CartIcon name={partial?'minus':'check'} size={13} color="#fff"/>:null}</View></Pressable>;
}
export function CartButton({label,onPress,disabled=false,secondary=false,danger=false,testID}:{label:string;onPress:()=>void;disabled?:boolean;secondary?:boolean;danger?:boolean;testID?:string}){
 const {styles:s,colors}=useTheme();
 return <Pressable testID={testID} accessibilityRole="button" accessibilityState={{disabled}} disabled={disabled} onPress={onPress} style={({pressed})=>[s.button,secondary&&s.buttonSecondary,danger&&s.buttonDanger,disabled&&s.disabled,pressed&&s.pressed]}><CartText style={{color:secondary?colors.accent:'#fff',fontSize:12}}>{label}</CartText></Pressable>;
}
export function CartAction({label,icon,onPress,accent=false,disabled=false,testID}:{label:string;icon?:CartIconName;onPress:()=>void;accent?:boolean;disabled?:boolean;testID?:string}){
 const {styles:s,colors}=useTheme();
 return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} accessibilityState={{disabled}} disabled={disabled} onPress={onPress} hitSlop={4} style={({pressed})=>[s.action,pressed&&s.pressed,disabled&&s.disabled]}>{icon?<CartIcon name={icon} size={15} color={accent?colors.accent:colors.muted}/>:null}<CartText style={{fontSize:12,color:accent?colors.accent:colors.ink}}>{label}</CartText></Pressable>;
}
export function CartHeader({title,onBack,children}:{title:string;onBack:()=>void;children?:ReactNode}){
 const {styles:s}=useTheme();
 return <View style={s.header}><Pressable accessibilityRole="button" accessibilityLabel="Back" testID="preview-back" hitSlop={5} style={s.back} onPress={onBack}><CartIcon name="back" size={20}/></Pressable><Text accessibilityRole="header" numberOfLines={1} style={s.title}>{title}</Text>{children}</View>;
}
export function CartChip({label,selected,onPress}:{label:string;selected:boolean;onPress:()=>void}){
 const {styles:s,colors}=useTheme();
 return <Pressable accessibilityRole="button" accessibilityState={{selected}} onPress={onPress} style={({pressed})=>[s.chip,selected&&s.chipSelected,pressed&&s.pressed]}><CartText style={{fontSize:11,color:selected?colors.accent:colors.muted}}>{label}</CartText></Pressable>;
}
export function CartSheet({title,onClose,children,footer,height='auto',keyboard=false,toolbar,testID,fixedBody=false}:{title:string;onClose:()=>void;children:ReactNode;footer?:ReactNode;height?:'auto'|'56%'|'86%'|'90%'|'76%';keyboard?:boolean;toolbar?:ReactNode;testID?:string;fixedBody?:boolean}){
 const {styles:s}=useTheme();
 const insets=useSafeAreaInsets();
 return <View style={s.layer} testID={testID} role="dialog" aria-modal accessibilityViewIsModal>
  <Pressable accessibilityRole="button" accessibilityLabel="Dismiss" onPress={onClose} style={s.backdrop}/>
  <KeyboardAvoidingView behavior={keyboard&&Platform.OS!=='web'?'height':undefined} pointerEvents="box-none" style={s.sheetWrap}>
   <View style={[s.sheet,{height,maxHeight:'100%',paddingBottom:Math.max(insets.bottom,8)}]}>
    <View style={s.handle}/>
    <View style={s.sheetHeader}><View style={{width:36}}/><CartText style={{fontSize:15}}>{title}</CartText><CartIconButton name="close" label="Close" onPress={onClose}/></View>
    {toolbar}
    {fixedBody?<View style={s.flex}>{children}</View>:<ScrollView style={[s.sheetBody,{flexGrow:height==='auto'?0:1}]} contentContainerStyle={s.sheetContent} showsVerticalScrollIndicator={false} nestedScrollEnabled keyboardShouldPersistTaps="handled">{children}</ScrollView>}
    {footer?<View style={s.sheetFooter}>{footer}</View>:null}
   </View>
  </KeyboardAvoidingView>
 </View>;
}
export function CartDisclosure({label,detail,onPress,icon}:{label:string;detail?:string;onPress:()=>void;icon?:CartIconName}){
 const {styles:s,colors}=useTheme();
 return <Pressable accessibilityRole="button" onPress={onPress} style={({pressed})=>[s.disclosure,pressed&&s.pressed]}>{icon?<CartIcon name={icon} size={17} color={colors.muted}/>:null}<CartText style={{flexShrink:0}}>{label}</CartText><View style={s.flex}/>{detail?<CartText style={{color:colors.muted,textAlign:'right',fontSize:11,flexShrink:1}}>{detail}</CartText>:null}<CartIcon name="next" size={14} color={colors.muted}/></Pressable>;
}
export function CartEmpty({title,detail,action,label}:{title:string;detail?:string;action?:()=>void;label?:string}){
 const {styles:s,colors}=useTheme();
 return <View style={s.empty}><CartIcon name="cart" size={34} color={colors.muted}/><CartText style={{fontSize:15,textAlign:'center'}}>{title}</CartText>{detail?<CartText style={{color:colors.muted,fontSize:12,textAlign:'center'}}>{detail}</CartText>:null}{action&&label?<CartButton label={label} onPress={action} secondary/>:null}</View>;
}
type AddressSheetProps = {
 delivery: DemoDelivery;
 onChange: (value:DemoDelivery)=>void;
 onClose: ()=>void;
 backRef?: MutableRefObject<(()=>void)|null>;
 testID?: string;
};

export function CartAddressSheet(props:AddressSheetProps) {
 return props.delivery.account ? <AccountAddressSheet key={props.delivery.account.ownerId} {...props} account={props.delivery.account}/>
   : <DemoAddressSheet {...props}/>;
}

function AccountAddressSheet({delivery,account,onChange,onClose,backRef,testID="preview-cart-address-sheet"}:AddressSheetProps & {account:NonNullable<DemoDelivery['account']>}) {
 const {styles:s,colors}=useTheme();
 const {ownerId,refresh}=account;
 const [view,setView]=useState<'list'|'manage'|'editor'>('list');
 const [editorId,setEditorId]=useState<string>();
 const [selectedId,setSelectedId]=useState<string|null>(null);
 useEffect(()=>{void refresh();},[refresh]);
 const close=()=>{if(view!=='list'){setView('list');return;}onClose();};
 useEffect(()=>{
  if(!backRef)return;
  backRef.current=close;
  return()=>{if(backRef.current===close)backRef.current=null;};
 },[backRef,view,onClose]);
 const rows=visibleDemoAddresses(delivery);
 const selected=rows.some(row=>row.id===selectedId) ? selectedId : delivery.selectedId;
 const edit=(id?:string)=>{setEditorId(id);setView('editor');};
 const confirm=()=>{if(!selected)return;onChange(selectDemoAddress(delivery,selected));onClose();};
 const editing=view==='editor', managing=view==='manage';
 return <CartSheet testID={testID} title={managing?'Manage addresses':editing?(editorId?'Edit address':'Add address'):'Delivery address'}
  height="86%" fixedBody={view!=='list'} onClose={close}
  footer={view==='list'&&rows.length>0?<CartButton label="Confirm" disabled={!selected} onPress={confirm}/>:undefined}>
  {view==='list'?<>
   <View style={s.addressToolbar}>
    <CartText style={s.addressHeading}>Saved addresses</CartText>
    {ownerId?<><CartAction label="Manage" onPress={()=>setView('manage')}/><CartAction label="Add address" icon="plus" onPress={()=>edit()} accent/></>:null}
   </View>
   {account.failed?<Text accessibilityRole="alert" style={s.copy}>{ownerId?'Could not refresh saved addresses.':'Sign in to view your saved addresses.'}</Text>:null}
   {account.failed&&ownerId?<CartAction label="Try again" onPress={()=>void refresh()} accent/>:null}
   {rows.map(row=><SavedAddressRow key={row.id} testID={'saved-address-'+row.id} address={row} colors={colors}
     selected={selected===row.id} onSelect={()=>setSelectedId(row.id)} defaultAddress={delivery.defaultId===row.id}
     onEdit={()=>edit(row.id)}/>)}
   {account.loading&&!rows.length?<Text accessibilityLiveRegion="polite" style={s.copy}>Loading saved addresses…</Text>:null}
   {!rows.length&&!account.loading&&!account.failed?<CartText style={s.addressEmpty}>No saved addresses yet</CartText>:null}
  </>:<AddressesScreen embedded deliveryOnly editorOnly={editing} initialManage={managing} accountOwner={ownerId} onBack={()=>setView('list')}
    initialAdd={editing&&!editorId} initialAddressId={editing?editorId:undefined}
    onAddressesChanged={managing?()=>void refresh():undefined}
    onAddressSaved={editing?id=>{setSelectedId(id);setView('list');void refresh();}:undefined}/>}
 </CartSheet>;
}

function DemoAddressSheet({delivery,onChange,onClose,backRef,testID="preview-cart-address-sheet"}:AddressSheetProps){
 const {styles:s,colors}=useTheme();
 const [manage,setManage]=useState(false);
 const [edited,setEdited]=useState<DemoAddress|null>(null);
 const [isDefault,setDefault]=useState(false);
 const [removeId,setRemoveId]=useState<string|null>(null);
 const [selectedId,setSelected]=useState<string|null>(null);
 const selectedIdToUse=selectedId??chosenDemoAddress(delivery)?.id??null;
 const valid=!!edited?.name.trim()&&!!edited.region.trim()&&!!edited.line.trim();
 const edit=(row:DemoAddress)=>{setEdited({...row});setDefault(delivery.defaultId===row.id);};
 const add=()=>{let i=delivery.addresses.length+1;while(delivery.addresses.some(row=>row.id==='cart-address-'+i))i++;edit({id:'cart-address-'+i,name:'',region:'',line:'',contact:'',source:'saved',features:['general']});};
 const save=()=>{if(!edited||!valid)return;let next=saveDemoAddress(delivery,edited);if(isDefault)next=setDemoDefault(next,edited.id);onChange(next);setSelected(edited.id);Keyboard.dismiss();setEdited(null);};
 const close=()=>{Keyboard.dismiss();if(removeId){setRemoveId(null);return;}if(edited){setEdited(null);return;}if(manage){setManage(false);return;}onClose();};
 useEffect(()=>{if(!backRef)return;backRef.current=close;return()=>{if(backRef.current===close)backRef.current=null;};},[backRef,edited,removeId,manage,onClose]);
 const rows=visibleDemoAddresses(delivery);
 const validSelection=rows.some(row=>row.id===selectedIdToUse);
 return <CartSheet testID={testID} title={edited?'Delivery details':removeId?'Remove address':manage?'Manage addresses':'Delivery address'} height={edited?'90%':'86%'} onClose={close} keyboard={!!edited} fixedBody={!!edited}
 footer={edited?<CartButton label="Save address" disabled={!valid} onPress={save}/>:removeId?<View style={s.footerRow}><View style={s.flex}><CartButton label="Cancel" secondary onPress={()=>setRemoveId(null)}/></View><View style={s.flex}><CartButton label="Remove" danger onPress={()=>{onChange(removeDemoAddress(delivery,removeId));if(selectedId===removeId)setSelected(null);setRemoveId(null);}}/></View></View>:manage?undefined:<CartButton label="Confirm" disabled={!validSelection}
   onPress={()=>{if(selectedIdToUse&&validSelection){onChange(selectDemoAddress(delivery,selectedIdToUse));onClose();}}}/>}>
  {edited?<PreviewAddressEditor address={edited} onChange={setEdited} isDefault={isDefault} onDefaultChange={setDefault}/>:removeId?<CartText>Remove this address from your address book?</CartText>:<>
   <View style={s.addressToolbar}><CartText style={s.addressHeading}>Saved addresses</CartText>
    <CartAction label={manage?'Done':'Manage'} onPress={()=>setManage(value=>!value)}/>
    <CartAction label="Add address" icon="plus" onPress={add} accent/>
   </View>
   {rows.map(row=><View key={row.id}>
    <SavedAddressRow address={row} colors={colors} selected={row.id===selectedIdToUse} onSelect={()=>setSelected(row.id)}
      defaultAddress={row.id===delivery.defaultId} onEdit={()=>edit(row)} editLabel={'Edit '+row.line}
      purposeLabel={row.purpose==='home'?'Home':row.purpose==='work'?'Work':undefined}/>
    {manage?<View style={s.addressToolbar}>
      {row.id!==delivery.defaultId?<CartAction label="Set as default" onPress={()=>onChange(setDemoDefault(delivery,row.id))}/>:null}
      <CartAction label="Remove" onPress={()=>setRemoveId(row.id)}/>
    </View>:null}
   </View>)}
   {!rows.length?<CartText style={s.addressEmpty}>No saved addresses yet</CartText>:null}
  </>}
 </CartSheet>;
}
export const cartUI=StyleSheet.create({screen:{flex:1,backgroundColor:colors.surface},flex:{flex:1,minWidth:0},row:{flexDirection:'row',alignItems:'center',gap:7},between:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',gap:8},hint:{fontSize:11,lineHeight:16,color:colors.muted},accent:{color:colors.accent},line:{height:0.5,backgroundColor:colors.line},price:{color:colors.accent,fontSize:15,lineHeight:20,fontVariant:['tabular-nums']},heading:{fontSize:13,color:colors.ink},body:{paddingHorizontal:14,paddingVertical:8},footerRow:{flexDirection:'row',gap:8,alignItems:'center'},soft:{backgroundColor:colors.soft,borderRadius:5}});

const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({
 addressToolbar:{minHeight:38,flexDirection:'row',alignItems:'center',justifyContent:'flex-end',gap:12,paddingHorizontal:10,flexWrap:'wrap'},addressHeading:{flexGrow:1,fontSize:14,fontWeight:'500'},addressEmpty:{padding:18,color:colors.muted,textAlign:'center'},
 copy:{fontSize:13,lineHeight:18,color:colors.ink,fontFamily:'Inter_400Regular',fontWeight:'400'},hint:{fontSize:11,lineHeight:16,color:colors.muted},flex:{flex:1,minWidth:0},
 header:{height:100,paddingHorizontal:18,paddingBottom:12,flexDirection:'row',alignItems:'flex-end',backgroundColor:colors.surface},back:{width:38,height:38,marginRight:8,flexShrink:0,alignItems:'center',justifyContent:'center'},title:{flex:1,minWidth:0,fontSize:17,lineHeight:23,fontWeight:'600',color:colors.ink,height:38,textAlignVertical:'center',paddingTop:7},
 iconButton:{width:36,minHeight:38,alignItems:'center',justifyContent:'center'},action:{flexDirection:'row',alignItems:'center',justifyContent:'center',gap:4,minHeight:34},checkTarget:{width:28,minHeight:36,alignItems:'center',justifyContent:'center'},check:{width:18,height:18,borderRadius:9,borderWidth:0.5,borderColor:colors.muted,alignItems:'center',justifyContent:'center'},checkActive:{backgroundColor:colors.accent,borderColor:colors.accent},checkDisabled:{backgroundColor:colors.soft,borderColor:colors.line},
 button:{minHeight:42,borderRadius:8,alignItems:'center',justifyContent:'center',backgroundColor:colors.accent,paddingHorizontal:10,paddingVertical:9},buttonSecondary:{backgroundColor:colors.blush},buttonDanger:{backgroundColor:colors.danger},disabled:{opacity:0.45},pressed:{opacity:0.72},chip:{minHeight:31,justifyContent:'center',paddingHorizontal:10,paddingVertical:5,backgroundColor:colors.soft,borderRadius:5},chipSelected:{backgroundColor:colors.blush},
 layer:{...StyleSheet.absoluteFill,zIndex:30},backdrop:{...StyleSheet.absoluteFill,backgroundColor:'rgba(24,16,23,0.34)'},sheetWrap:{flex:1,justifyContent:'flex-end'},sheet:{backgroundColor:colors.surface,borderTopLeftRadius:12,borderTopRightRadius:12,overflow:'hidden',flexShrink:1},handle:{width:30,height:3,backgroundColor:colors.line,borderRadius:2,alignSelf:'center',marginTop:7},sheetHeader:{minHeight:43,paddingHorizontal:8,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},sheetBody:{minHeight:0,flexShrink:1},sheetContent:{paddingHorizontal:14,paddingBottom:12,gap:8},sheetFooter:{flexShrink:0,paddingHorizontal:14,paddingTop:8,borderTopWidth:0.5,borderTopColor:colors.line},footerRow:{flexDirection:'row',gap:8},disclosure:{minHeight:42,flexDirection:'row',alignItems:'center',gap:6,borderBottomWidth:0.5,borderBottomColor:colors.line},empty:{alignItems:'center',gap:12,paddingHorizontal:20,paddingVertical:40}
});
