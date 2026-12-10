import {useCommerceTheme} from '../../../../shared/appearance/commerceStyles';
import React,{useState} from 'react';
import {Pressable,View,StyleSheet} from 'react-native';
import {colors} from './PreviewPrimitives';
import {CartIcon,CartButton,CartCheck,CartSheet,CartText,cartUI as lightCartUI,money} from './PreviewCartControls';
import {copyVoucherChoice,merchantVoucherValue,quoteVoucherGroups,updateVoucherChoice,SHOP_VOUCHER,MERCHANT_VOUCHER,MERCHANT_MINIMUM,WANTISS_VOUCHER,WANTISS_MINIMUM,type PreviewVoucherChoice,type VoucherGroup} from './previewVoucherModel';

export function VoucherEntry({groups,value,onPress,testID}:{groups:readonly VoucherGroup[];value:PreviewVoucherChoice;onPress:()=>void;testID?:string}){
 const {styles:s,colors}=useTheme();
 const {styles:u}=useCommerceTheme(lightCartUI,{});
 const quote=quoteVoucherGroups(groups,value);
 const savings=quote.merchant+quote.wantiss;
 return <Pressable accessibilityRole="button" accessibilityLabel="Choose vouchers" onPress={onPress} testID={testID} style={s.entry}><CartText>Vouchers</CartText><View style={u.flex}/><CartText style={u.accent}>{savings?('−'+money(savings)):'Select vouchers'}</CartText><CartIcon name="next" size={14} color={colors.muted}/></Pressable>;
}
export function VoucherChoices({groups,value,onChange,quantityControl=true}:{groups:readonly VoucherGroup[];value:PreviewVoucherChoice;onChange:(value:PreviewVoucherChoice)=>void;quantityControl?:boolean}){
 const {styles:s}=useTheme();
 const {styles:u}=useCommerceTheme(lightCartUI,{});
 const quote=quoteVoucherGroups(groups,value);
 return <View style={s.body}>
  <CartText style={s.heading}>Wantiss vouchers</CartText>
  <View style={s.row}><View style={[s.amount,s.platform]}><CartText style={u.accent}>{money(WANTISS_VOUCHER)} OFF</CartText></View><View style={u.flex}><CartText>Wantiss shopping voucher</CartText><CartText style={u.hint}>Minimum spend {money(WANTISS_MINIMUM)} after merchant savings</CartText>{!quote.wantissAvailable?<CartText style={u.hint}>Add {money(Math.max(0,WANTISS_MINIMUM-quote.eligibleSubtotal))} in eligible items</CartText>:null}</View><CartCheck label="Wantiss shopping voucher" checked={value.wantiss&&quote.wantiss>0} disabled={!quote.wantissAvailable&&!value.wantiss} onPress={()=>onChange({...value,wantiss:!value.wantiss})}/></View>
  <View style={u.line}/><CartText style={s.heading}>Shop vouchers</CartText>
  {groups.map(group=><View key={group.id} style={s.merchant}><CartText>{group.name}</CartText>
   {(['shop','cart'] as const).map(kind=>{
    const available=merchantVoucherValue(group,kind,value.quantity),chosen=value.merchant[group.id]===kind;
    return <View key={kind} style={s.row}><View style={[s.amount,s.shop]}><CartText style={u.accent}>{money(kind==='shop'?SHOP_VOUCHER:MERCHANT_VOUCHER)} OFF</CartText></View><View style={u.flex}><CartText>{kind==='shop'?'Shop voucher':'Merchant shopping voucher'}</CartText><CartText style={u.hint}>{kind==='shop'?'Cannot combine with multi-item discount':'Minimum shop spend '+money(MERCHANT_MINIMUM)}</CartText>{!available?<CartText style={u.hint}>Not eligible for this selection</CartText>:chosen&&available<(kind==='shop'?SHOP_VOUCHER:MERCHANT_VOUCHER)?<CartText style={u.hint}>Applied up to {money(available)}</CartText>:null}</View><CartCheck label={group.name+' '+kind+' voucher'} checked={chosen&&available>0} disabled={!available&&!chosen} onPress={()=>onChange(updateVoucherChoice(value,group.id,kind))}/></View>;
   })}
  </View>)}
  {quantityControl?<><View style={u.line}/><View style={s.row}><View style={u.flex}><CartText>Multi-item discount</CartText><CartText style={u.hint}>5% on eligible multiple items; excludes shop vouchers</CartText></View><CartCheck label="Multi-item discount" checked={value.quantity} onPress={()=>onChange({...value,quantity:!value.quantity})}/></View></>:null}
  <View style={u.line}/><View style={u.between}><CartText>Total voucher savings</CartText><CartText style={u.accent}>{money(quote.merchant+quote.wantiss)}</CartText></View>
 </View>;
}
export function PreviewVoucherSheet({groups,value,onApply,onClose,quantityControl=true}:{groups:readonly VoucherGroup[];value:PreviewVoucherChoice;onApply:(value:PreviewVoucherChoice)=>void;onClose:()=>void;quantityControl?:boolean}){
 const [draft,setDraft]=useState(()=>copyVoucherChoice(value));
 return <CartSheet title="Vouchers" height="76%" onClose={onClose} testID="preview-voucher-selector" footer={<CartButton label="Confirm" testID="preview-voucher-confirm" onPress={()=>onApply(draft)}/>}>
  <VoucherChoices groups={groups} value={draft} onChange={setDraft} quantityControl={quantityControl}/>
 </CartSheet>;
}
const useTheme=()=>useCommerceTheme(s,colors);
const s=StyleSheet.create({entry:{flexDirection:'row',alignItems:'center',gap:6,minHeight:42,paddingVertical:4},body:{gap:8},heading:{fontSize:13},merchant:{gap:4},row:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:7},amount:{width:80,padding:7,borderRadius:5,alignItems:'center'},platform:{backgroundColor:colors.blush},shop:{backgroundColor:colors.cream}});
