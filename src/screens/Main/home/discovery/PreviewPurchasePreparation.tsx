import React, {useState} from 'react';
import {KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View} from 'react-native';
import {Feather} from '@expo/vector-icons';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import {PreviewAddressEditor} from './PreviewAddressEditor';
import {usePreviewOverlayBack} from './PreviewNavigationContext';
import {PreviewImage, colors} from './PreviewPrimitives';
import {chosenDemoAddress, demoShipping, saveDemoAddress, setDemoDefault, selectDemoAddress,
  visibleDemoAddresses, type DemoAddress, type DemoDelivery} from './previewProductDisclosureModel';
import {formatPreviewPrice, type PreviewProduct, type PreviewSelection} from './previewTypes';

/** Contextual design-only purchase preparation. Nothing reserves stock, charges Wallet or submits an order. */
export function PreviewPurchasePreparation({product, selection, delivery, onDelivery, onBack, onContinue}: {
  product: PreviewProduct; selection: PreviewSelection; delivery: DemoDelivery;
  onDelivery: (value: DemoDelivery) => void; onBack: () => void; onContinue: (selection: PreviewSelection) => void;
}) {
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState(delivery);
  const [page, setPage] = useState<'main'|'addresses'|'editor'>('main');
  const [edited, setEdited] = useState<DemoAddress | null>(null);
  const [makeDefault, setMakeDefault] = useState(false);
  const [note, setNote] = useState('');
  const [accessory, setAccessory] = useState(false);
  const [payment, setPayment] = useState<'wallet'|'other'>('wallet');
  const selectedAddress = chosenDemoAddress(draft);
  const shipping = demoShipping(selectedAddress);
  const valid = !!edited?.name.trim() && !!edited.region.trim() && !!edited.line.trim();
  const subtotal = product.price * selection.quantity;
  const close = () => {
    if (page === 'editor') setPage('addresses');
    else if (page === 'addresses') setPage('main');
    else onBack();
  };
  usePreviewOverlayBack(() => { close(); return true; });
  const saveAddress = () => {
    if (!edited || !valid) return;
    let next = saveDemoAddress(draft, edited);
    if (makeDefault) next = setDemoDefault(next, edited.id);
    next = selectDemoAddress(next, edited.id);
    setDraft(next);
    setEdited(null);
    setPage('addresses');
    onDelivery(next);
  };
  return <View testID="preview-purchase-preparation" style={s.screen}>
    <Pressable testID="preview-purchase-backdrop" accessibilityRole="button" accessibilityLabel="Close purchase preparation"
      onPress={onBack} style={s.backdrop}/>
    <KeyboardAvoidingView behavior={Platform.OS==='ios'?'padding':undefined} style={s.sheetWrap}>
      <View style={[s.sheet, {paddingBottom: Math.max(12, insets.bottom)}]}>
        <View style={s.header}>
          <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={close} style={s.iconButton}>
            <Feather name="arrow-left" size={19} color={colors.ink}/></Pressable>
          <Text accessibilityRole="header" style={s.heading}>{page==='main'?'Purchase preparation':page==='editor'?'Edit sample address':'Delivery address'}</Text>
          <Pressable accessibilityRole="button" accessibilityLabel="Close" onPress={onBack} style={s.iconButton}>
            <Feather name="x" size={19} color={colors.ink}/></Pressable>
        </View>
        {page === 'editor' && edited ? <>
          <View style={s.editor}><PreviewAddressEditor address={edited} onChange={setEdited}
            isDefault={makeDefault} onDefaultChange={setMakeDefault}/></View>
          <Pressable testID="preview-purchase-save-address" accessibilityRole="button"
            accessibilityState={{disabled:!valid}} disabled={!valid} onPress={saveAddress} style={s.primary}>
            <Text style={s.primaryText}>Use this sample address</Text></Pressable>
        </> : page === 'addresses' ? <>
          <ScrollView style={s.addressList} contentContainerStyle={s.body} keyboardShouldPersistTaps="handled">
            <Text style={s.hint}>Addresses are shared in this preview session. Nothing is saved to your account.</Text>
            {visibleDemoAddresses(draft).map(address=><Pressable key={address.id} testID={'preview-purchase-address-'+address.id}
              accessibilityRole="radio" accessibilityState={{checked:draft.selectedId===address.id}}
              onPress={()=>{const next=selectDemoAddress(draft,address.id);setDraft(next);onDelivery(next);setPage('main');}}
              style={s.addressRow}>
              <Feather name={draft.selectedId===address.id?'check-circle':'circle'} size={18} color={colors.accent}/>
              <View style={s.grow}><Text style={s.addressName}>{address.name} · {address.region}</Text>
                <Text style={s.hint}>{address.line}</Text></View>
              <Pressable accessibilityRole="button" accessibilityLabel={'Edit address for '+address.name} onPress={()=>{
                setEdited({...address});setMakeDefault(draft.defaultId===address.id);setPage('editor');
              }}><Feather name="edit-2" size={16} color={colors.muted}/></Pressable>
              </Pressable>)}
            <Pressable testID="preview-purchase-add-address" accessibilityRole="button"
              onPress={()=>{setEdited({id:'preview-new-'+(draft.addresses.length+1),name:'',region:'',line:'',contact:'',source:'saved',features:['general']});setMakeDefault(false);setPage('editor');}}
              style={s.addressRow}><Feather name="plus" size={18} color={colors.accent}/><Text style={s.link}>Add sample address</Text></Pressable>
          </ScrollView>
        </> : <>
          <ScrollView style={s.addressList} keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
            <View style={s.productRow}>
              <PreviewImage source={product.images[selection.mediaIndex]??product.images[0]} style={s.image}/>
              <View style={s.grow}><Text style={s.name} numberOfLines={2}>{product.title}</Text>
                <Text style={s.price}>{formatPreviewPrice(product.price)}</Text>
                <Text style={s.hint} numberOfLines={2}>{product.options.map(option=>selection.options[option.id]||option.values[0]).join(' · ')} · Qty {selection.quantity}</Text>
              </View>
            </View>
            <Pressable testID="preview-purchase-address-open" accessibilityRole="button"
              onPress={()=>setPage('addresses')} style={s.addressRow}>
              <Feather name="map-pin" size={18} color={colors.accent}/>
              <View style={s.grow}><Text style={s.addressName}>{selectedAddress?selectedAddress.region:'Choose an address'}</Text>
                <Text style={s.hint} numberOfLines={2}>{selectedAddress?selectedAddress.line:'Add a sample delivery address'}</Text>
                <Text style={s.hint}>Illustrative dispatch · {shipping.days}</Text>
              </View>
              <Feather name="chevron-right" size={18} color={colors.muted}/>
            </Pressable>
            <Text style={s.section}>Optional add-on</Text>
            <Pressable testID="preview-purchase-accessory" accessibilityRole="checkbox" accessibilityState={{checked:accessory}}
              onPress={()=>setAccessory(v=>!v)} style={s.addressRow}>
              <Feather name={accessory?'check-square':'square'} size={18} color={colors.accent}/>
              <View style={s.grow}><Text style={s.addressName}>Sample gift wrapping</Text>
                <Text style={s.hint}>Design-only selection · Not charged or fulfilled</Text></View>
            </Pressable>
            <Text style={s.section}>Payment preview</Text>
            <View style={s.paymentRow}>
              {(['wallet','other'] as const).map(value=><Pressable key={value} testID={'preview-purchase-payment-'+value}
                accessibilityRole="radio" accessibilityState={{checked:payment===value}}
                onPress={()=>setPayment(value)} style={[s.paymentChoice,payment===value&&s.paymentSelected]}>
                <Feather name={payment===value?'check-circle':'circle'} size={16} color={colors.accent}/>
                <Text style={s.hint}>{value==='wallet'?'Wantiss Wallet':'Other methods'}</Text>
              </Pressable>)}
            </View>
            <Text style={s.hint}>Payment choices are illustrative. No balance is read, reserved or debited.</Text>
            <Text style={s.section}>Order note (optional)</Text>
            <TextInput testID="preview-purchase-note" accessibilityLabel="Sample order note"
              value={note} onChangeText={setNote} maxLength={180} multiline style={s.note}
              placeholder="Add a note to the seller" placeholderTextColor={colors.muted}/>
            <View style={s.total}><Text style={s.hint}>Sample items subtotal</Text>
              <Text style={s.price}>{formatPreviewPrice(subtotal)}</Text></View>
            <Text style={s.hint}>Voucher and add-on selection are not charged or applied in the demo checkout.</Text>
          </ScrollView>
          <View style={s.footer}>
            <Pressable testID="preview-purchase-continue" accessibilityRole="button" onPress={()=>{onDelivery(draft);onContinue(selection);}} style={s.primary}>
              <Text style={s.primaryText}>Continue · {formatPreviewPrice(subtotal)}</Text></Pressable>
            <Text style={s.footerNote}>No payment or order is created</Text>
          </View>
        </>}
      </View>
    </KeyboardAvoidingView>
  </View>;
}
const s=StyleSheet.create({
 screen:{flex:1,backgroundColor:'transparent'},backdrop:{...StyleSheet.absoluteFill,backgroundColor:'rgba(24,16,23,0.3)'},
 sheetWrap:{flex:1,justifyContent:'flex-end'},sheet:{height:'83%',backgroundColor:'#FFFBFD',borderTopLeftRadius:22,borderTopRightRadius:22,overflow:'hidden'},
 header:{height:50,paddingHorizontal:8,flexDirection:'row',alignItems:'center',justifyContent:'space-between',borderBottomWidth:StyleSheet.hairlineWidth,borderColor:'#E7DCE5'},
 iconButton:{width:44,height:44,alignItems:'center',justifyContent:'center'},heading:{fontSize:15,fontWeight:'600',color:colors.ink},
 addressList:{flex:1},body:{paddingHorizontal:17,paddingVertical:10,paddingBottom:20},productRow:{flexDirection:'row',gap:12,alignItems:'center',paddingVertical:12},
 image:{width:78,height:94,borderRadius:8},grow:{flex:1,minWidth:0},name:{fontSize:13,lineHeight:19,fontWeight:'600',color:colors.ink},price:{fontSize:18,fontWeight:'600',color:colors.accent,marginTop:5},
 hint:{fontSize:11,lineHeight:17,color:colors.muted,marginTop:2},addressName:{fontSize:12,lineHeight:18,fontWeight:'500',color:colors.ink},
 addressRow:{flexDirection:'row',gap:11,alignItems:'center',minHeight:60,paddingVertical:12,borderBottomWidth:StyleSheet.hairlineWidth,borderBottomColor:'#E7DCE5'},
 link:{color:colors.accent,fontSize:12},section:{fontSize:12,fontWeight:'600',color:colors.ink,marginTop:15},
 paymentRow:{flexDirection:'row',gap:8,marginTop:9},paymentChoice:{flex:1,flexDirection:'row',alignItems:'center',justifyContent:'center',gap:7,minHeight:42,borderWidth:StyleSheet.hairlineWidth,borderColor:'#E7DCE5',borderRadius:8},
 paymentSelected:{backgroundColor:'#FCEAF4',borderColor:'#BF008E'},note:{minHeight:46,borderColor:'#E7DCE5',borderWidth:StyleSheet.hairlineWidth,borderRadius:7,padding:10,fontSize:12,color:colors.ink,marginTop:8,textAlignVertical:'top'},
 total:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',marginTop:18},
 footer:{paddingHorizontal:17,paddingTop:8,borderTopWidth:StyleSheet.hairlineWidth,borderColor:'#E7DCE5'},
 primary:{height:46,backgroundColor:colors.accent,borderRadius:11,alignItems:'center',justifyContent:'center',marginHorizontal:15,marginTop:10},
 primaryText:{color:'#fff',fontSize:13,fontWeight:'600'},footerNote:{textAlign:'center',color:colors.muted,fontSize:10,marginTop:7},
 editor:{flex:1,minHeight:0}
});
