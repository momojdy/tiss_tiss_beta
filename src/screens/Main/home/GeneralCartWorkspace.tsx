import {generalQuantityCopy} from '../../../lib/generalQuantityPricing';
import {generalShoppingText} from '../../../lib/generalShoppingCopy';
import {useWantissLanguage} from '../../../lib/wantissLanguage';
import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {ActivityIndicator,Platform,Pressable,ScrollView,Share,Text,TextInput,View} from 'react-native';
import {BOTTOM_NAV_GAP} from '../../../shared/ui/bottomNavigation';
import {WantissBottomDock} from '../../../shared/ui/WantissBottomDock';
import {useCommerceTheme} from '../../../shared/appearance/commerceStyles';
import {generalMoney,readGeneralProductCards,type GeneralCartChange,type GeneralCartItem,type GeneralProduct} from '../../../lib/generalCommerce';
import {CartAction,CartAddressSheet,CartButton,CartCheck,CartEmpty,CartHeader,CartIcon,CartIconButton,CartSheet,CartText,cartUI} from './discovery/PreviewCartControls';
import {useCartWorkspaceTheme,type HostNavigation} from './discovery/PreviewCartWorkspaceScreen';
import {usePreviewOverlayBack} from './discovery/PreviewNavigationContext';
import {useCover,useGeneralCartVariantPhotos} from './GeneralProductPresentation';
import {PreviewImage} from './discovery/PreviewPrimitives';
import {GeneralCartFulfillment} from './GeneralFulfillmentPreview';
import {chosenDemoAddress,type DemoDelivery} from './discovery/previewProductDisclosureModel';

type CartLine=GeneralCartItem & {product?:GeneralProduct};
type Sheet='filter'|'compare'|'groups'|'again'|'terms'|'amount'|'remove'|'cleanup'|'address'|'fulfillment';
type Props={
 marketId:string;items:readonly GeneralCartItem[];busy:boolean;canEdit:boolean;checkoutEnabled:boolean;error:string;
 onChange:(changes:GeneralCartChange[])=>Promise<void>;onProduct:(product:GeneralProduct)=>void;onShop:(product:GeneralProduct)=>void;
 onEdit:(product:GeneralProduct,line:GeneralCartItem)=>void;onSearch:()=>void;onSimilar:(row:GeneralCartItem,product?:GeneralProduct)=>void;onOrders:()=>void;onBack:()=>void;onHome:()=>void;
 onCheckout:()=>void;onShowcase:()=>void;host?:HostNavigation;
 onResume?:()=>void;
 onSave?:(products:GeneralProduct[])=>Promise<void>;
 delivery:DemoDelivery;onDelivery:(value:DemoDelivery)=>void;
};
function selectedState(ids:string[],values:ReadonlySet<string>){
 const count=ids.filter(id=>values.has(id)).length;
 return {checked:ids.length>0&&count===ids.length,partial:count>0&&count<ids.length};
}

function CartQuantityInput({quantity,max,disabled,color,onCommit}:{quantity:number;max:number;disabled:boolean;color:string;onCommit:(quantity:number)=>void}){
 const [draft,setDraft]=useState(String(quantity));
 useEffect(()=>{setDraft(String(quantity));},[quantity]);
 return <TextInput accessibilityLabel="Quantity" keyboardType="number-pad" selectTextOnFocus maxLength={5} editable={!disabled} value={draft}
  onChangeText={value=>{if(/^\d*$/.test(value))setDraft(value);}}
  onBlur={()=>{const next=Number(draft);setDraft(String(quantity));if(!disabled&&Number.isSafeInteger(next)&&next>=1&&next<=max&&next!==quantity)onCommit(next);}}
  style={{fontSize:11,minWidth:32,textAlign:'center',color,padding:0}}/>;
}

export function GeneralCartWorkspace(props:Props){
 const {marketId,items,busy,canEdit,checkoutEnabled,onChange,onBack,onHome}=props;
 const {locale}=useWantissLanguage(),t=(source:string,values?:Record<string,string|number>)=>generalShoppingText(source,locale,values);
 const {styles:s,colors,dark}=useCartWorkspaceTheme();
 const {styles:u}=useCommerceTheme(cartUI,{});
 const cover=useCover(marketId),variantPhotos=useGeneralCartVariantPhotos(marketId,items);
 const ids=useMemo(()=>[...new Set(items.map(item=>item.product_id))].sort().join(';'),[items]);
 const [products,setProducts]=useState(new Map<string,GeneralProduct>());
 const [sheet,setSheet]=useState<Sheet>();
 const [returnToFulfillment,setReturnToFulfillment]=useState(false);
 const [manage,setManage]=useState(false);
 const [picked,setPicked]=useState<string[]>([]);
 const [quick,setQuick]=useState<'offers'|'drops'|undefined>();
 const [category,setCategory]=useState('');
 const [group,setGroup]=useState('');
 const [newGroup,setNewGroup]=useState('');
 const [groups,setGroups]=useState<Record<string,string[]>>({});
 const [pinned,setPinned]=useState<string[]>([]);
 const [detailSku,setDetailSku]=useState<string>();
 const [localError,setLocalError]=useState('');
 const [saving,setSaving]=useState(false);
 const addressBack=useRef<(()=>void)|null>(null);
 const address=chosenDemoAddress(props.delivery);
 useEffect(()=>{
  let active=true;
  readGeneralProductCards(marketId,ids?ids.split(';'):[]).then(rows=>{
   if(active)setProducts(new Map(rows.map(row=>[row.id,row])));
  }).catch(()=>{if(active)setProducts(new Map());});
  return()=>{active=false;};
 },[marketId,ids]);
 const rows:CartLine[]=items.map(item=>({...item,product:products.get(item.product_id)}));
 const selected=rows.filter(row=>row.selected&&row.available);
 const eligible=rows.filter(row=>row.available);
 const keys=new Set(manage?picked:selected.map(row=>row.sku_id));
 const all=(manage?rows:eligible).map(row=>row.sku_id);
 const amount=(row:CartLine)=>row.product?.skus.find(sku=>sku.id===row.sku_id)?.regular_price_minor??row.price_minor;
 const filtered=manage?rows:rows.filter(row=>(!category||row.product?.category===category)
  &&(!quick||row.available&&amount(row)>row.price_minor)&&(!group||groups[group]?.includes(row.sku_id)));
 const merchants=new Map<string,CartLine[]>();
 for(const row of filtered)merchants.set(row.business_id,[...(merchants.get(row.business_id)??[]),row]);
 const totals=new Map<string,number>();
 for(const row of selected)totals.set(row.currency,(totals.get(row.currency)??0)+row.price_minor*row.quantity);
 const active=rows.find(row=>row.sku_id===detailSku);
 const currentPicked=rows.filter(row=>picked.includes(row.sku_id));
 const show=(kind:Sheet,sku?:string)=>{setDetailSku(sku);setSheet(kind);setLocalError('');};
 const leaveManage=()=>{setManage(false);setPicked([]);};
 const back=useCallback(()=>{
  if(sheet==='address'&&addressBack.current){addressBack.current();return true;}
  if(sheet){setSheet(sheet==='address'&&returnToFulfillment?'fulfillment':undefined);setReturnToFulfillment(false);return true;}
  if(manage){leaveManage();return true;}
  return false;
 },[manage,sheet,returnToFulfillment]);
 usePreviewOverlayBack(back);
 const perform=(changes:GeneralCartChange[],done?:()=>void)=>{
  if(!canEdit||busy||!changes.length)return;
  setLocalError('');
  void onChange(changes).then(done).catch(()=>setLocalError('Cart changes could not be saved. Recheck availability and try again.'));
 };
 const choose=(list:string[])=>{
  const select=!list.every(id=>keys.has(id));
  if(manage){setPicked(previous=>select?[...new Set([...previous,...list])]:previous.filter(id=>!list.includes(id)));return;}
  perform(list.map(sku_id=>({sku_id,selected:select})));
 };
 const remove=(list:CartLine[])=>perform(list.map(row=>({sku_id:row.sku_id,quantity:0,expected_quantity:row.quantity})),
  ()=>{setPicked(previous=>previous.filter(id=>!list.some(row=>row.sku_id===id)));setSheet(undefined);});
 const chosen=detailSku?active?[active]:[]:currentPicked;
 const moveSaved=()=>{
  if(!props.onSave||!chosen.length||busy||saving)return;
  setSaving(true);
  void props.onSave(chosen.flatMap(row=>row.product?[row.product]:[]))
   .then(()=>remove(chosen)).catch(()=>setLocalError('Could not save these products. Try again.'))
   .finally(()=>setSaving(false));
 };
 const belowMinimum=selected.some(row=>row.minimum_quantity_met===false);
 const hasCheckout=selected.length>0&&selected.every(row=>row.checkout_eligible!==false);
 const alerts=localError||props.error;
 return <View style={u.screen} testID="general-cart-workspace">
  <View style={u.screen} aria-hidden={!!sheet} accessibilityElementsHidden={!!sheet} importantForAccessibility={sheet?'no-hide-descendants':'auto'}>
   <CartHeader title={'Cart ('+rows.length+')'} onBack={manage?leaveManage:onBack}>
    <View style={s.headerActions}>{manage?<>
     <CartAction label="Batch cleanup" onPress={()=>show('cleanup')}/><CartAction label="Done" accent onPress={leaveManage}/>
    </>:<>
     <Pressable accessibilityRole="button" accessibilityLabel="Delivery address" onPress={()=>show('address')} style={s.region}>
      <CartIcon name="pin" size={15} color={colors.muted}/><CartText lines={1} style={{maxWidth:55,fontSize:10,color:colors.muted}}>{address?.region??'Address'}</CartText>
      <CartIcon name="down" size={10} color={colors.muted}/>
     </Pressable>
     <CartIconButton name="search" label="Search" onPress={props.onSearch}/>
     <CartAction label="Compare" onPress={()=>show('compare')}/>
     <CartAction label="Manage" onPress={()=>{setManage(true);setPicked([]);}}/>
    </>}</View>
   </CartHeader>
   {props.onResume?<View style={s.activeFilter}><CartAction label="Resume previous checkout" accent onPress={props.onResume}/></View>:null}
   {!manage?<View style={s.quickBar}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.quickRail} style={u.flex}>
     {([{id:'offers',label:'Offers',icon:'tag'},{id:'drops',label:'Price drops',icon:'down'}] as const).map(item=>
      <Pressable key={item.id} accessibilityRole="button" accessibilityState={{selected:quick===item.id}} style={s.quickItem} onPress={()=>setQuick(quick===item.id?undefined:item.id)}>
       <CartIcon name={item.icon} size={15} color={quick===item.id?colors.accent:colors.gold}/><CartText>{item.label}</CartText>
      </Pressable>)}
     <CartAction icon="folder" label="Groups" accent={!!group} onPress={()=>show('groups')}/>
     <CartAction icon="clock" label="Buy again" onPress={()=>show('again')}/>
    </ScrollView>
    <CartAction icon="filter" label={category?'Filter (1)':'Filter'} accent={!!category} onPress={()=>show('filter')}/>
   </View>:null}
   {!manage&&(quick||category||group)?<View style={s.activeFilter}><CartText style={u.hint}>{group||category||(quick==='drops'?'Price drops':'Offers')} · {filtered.length} items</CartText><CartAction label="Clear" onPress={()=>{setGroup('');setCategory('');setQuick(undefined);}}/></View>:null}
   <ScrollView testID="general-cart-list" style={s.list} contentContainerStyle={s.listContent} showsVerticalScrollIndicator={false}>
    {[...merchants.entries()].sort(([a],[b])=>Number(pinned.includes(b))-Number(pinned.includes(a))).map(([id,lines])=>{
     const ids=lines.filter(row=>manage||row.available).map(row=>row.sku_id);
     const merchantProduct=lines.find(line=>!!line.product)?.product;
     const name=lines[0].merchant_name;
     return <View key={id} style={s.merchant} testID={'general-cart-merchant-'+id}>
      <View style={s.merchantHead}><CartCheck label={'Select '+name} {...selectedState(ids,keys)} disabled={!ids.length||busy||!manage&&!canEdit} onPress={()=>choose(ids)}/>
       <Pressable accessibilityRole="button" accessibilityLabel={'Visit '+name} disabled={!merchantProduct} onPress={()=>merchantProduct&&props.onShop(merchantProduct)} style={[u.row,u.flex]}>
        <CartIcon name="store" size={17} color={colors.accent}/><CartText lines={1} style={u.flex}>{name}</CartText><CartIcon name="next" size={12} color={colors.muted}/>
       </Pressable>
       {manage?<CartAction label={pinned.includes(id)?'Unpin':'Pin'} onPress={()=>setPinned(previous=>previous.includes(id)?previous.filter(value=>value!==id):[...previous,id])}/>:null}
      </View>
      {lines.map((row,index)=>{
       const product=row.product;
       const go=()=>{if(product)props.onProduct(product);};
       return <View key={row.sku_id} testID={'general-cart-item-'+row.sku_id} style={[s.item,index>0&&s.itemSeparated]}>
        <View style={s.productRow}>
         <CartCheck label={'Select '+row.title+' '+row.sku_name} checked={keys.has(row.sku_id)} disabled={busy||!manage&&(!row.available||!canEdit)} onPress={()=>choose([row.sku_id])}/>
         <Pressable accessibilityRole="button" accessibilityLabel={'View '+row.title} disabled={!product} onPress={go} style={s.imageWrap}>
          {variantPhotos[row.sku_id]?.url?<PreviewImage source={{uri:variantPhotos[row.sku_id].url!}} style={[s.productImage,!row.available&&s.unavailableImage]}/>:product?cover(product.id,[s.productImage,!row.available&&s.unavailableImage]):null}
          {!row.available?<View style={s.unavailableTag}><CartText style={{color:'#fff',fontSize:9}}>{t('Unavailable')}</CartText></View>:null}
         </Pressable>
         <View style={u.flex}>
          <Pressable accessibilityRole="button" disabled={!product} onPress={go}><CartText lines={2}>{row.title}</CartText></Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={'Edit '+row.title+' variant'} disabled={!product||!row.available||!canEdit||busy}
           onPress={()=>product&&props.onEdit(product,row)} style={s.variantRow}><CartText lines={2} style={[u.hint,u.flex]}>{row.sku_name}</CartText>{row.available&&product?<CartIcon name="next" size={12} color={colors.muted}/>:null}</Pressable>
          {!manage&&row.available?<View style={s.benefits}>
           {row.minimum_quantity_met===false&&row.selected?<CartText style={u.hint}>{generalQuantityCopy(locale,row.quantity_price_scope).minimum}: {row.minimum_order_quantity} ({row.quantity_scope_quantity??row.product_selected_quantity}/{row.minimum_order_quantity})</CartText>:null}
            {amount(row)>row.price_minor?<CartText style={s.savingTag}>{t('Save {amount}',{amount:generalMoney((amount(row)-row.price_minor)*row.quantity,row.currency)})}</CartText>:null}
           <CartAction label={t("Returns")} onPress={()=>show('terms',row.sku_id)}/>
          </View>:null}
          <View style={u.between}>
           <Pressable accessibilityRole="button" accessibilityLabel="View item price details" onPress={()=>show('amount',row.sku_id)} style={u.row}>
            <CartText style={u.price}>{generalMoney(row.price_minor,row.currency)}</CartText><CartIcon name="next" size={11} color={colors.muted}/>
           </Pressable>
           {manage||!row.available?<CartText style={u.hint}>×{row.quantity}</CartText>:<View style={s.stepper}>
            <CartIconButton name="minus" size={13} label={'Decrease '+row.title+' quantity'} disabled={!canEdit||busy||row.quantity<=1}
             onPress={()=>perform([{sku_id:row.sku_id,quantity:row.quantity-1,expected_quantity:row.quantity}])}/>
            <CartQuantityInput quantity={row.quantity} max={Math.min(10000,product?.skus.find(sku=>sku.id===row.sku_id)?.stock??10000)} disabled={!canEdit||busy} color={colors.ink} onCommit={quantity=>perform([{sku_id:row.sku_id,quantity,expected_quantity:row.quantity}])}/>
            <CartIconButton name="plus" size={13} label={'Increase '+row.title+' quantity'} disabled={!canEdit||busy||row.quantity>=10000||row.quantity>=(product?.skus.find(sku=>sku.id===row.sku_id)?.stock??10000)}
             onPress={()=>perform([{sku_id:row.sku_id,delta:1,expected_quantity:row.quantity}])}/>
           </View>}
          </View>
          {!row.available&&!manage?<CartAction label="Find similar" onPress={()=>props.onSimilar(row,row.product)}/>:null}
         </View>
         {manage?<CartIconButton name="trash" size={17} color={colors.danger} label={'Delete '+row.title} onPress={()=>show('remove',row.sku_id)}/>:null}
        </View>
       </View>;
      })}
     </View>;
    })}
    {!rows.length?<CartEmpty title="Your cart is empty" detail="Find something you love." action={onHome} label="Keep exploring"/>:
     !filtered.length?<CartEmpty title="No matching items" detail="Try another category or filter." action={()=>{setQuick(undefined);setGroup('');setCategory('');}} label="Clear filters"/>:null}
    {busy?<ActivityIndicator color={colors.accent}/>:null}
    {alerts?<Text accessibilityRole="alert" style={s.activeFilter}>{alerts}</Text>:null}
   </ScrollView>
   <View style={s.bottom}>
    <View style={s.footer}>
     <View style={s.selectAll}><CartCheck label={manage?'Select all for management':'Select all available products'} {...selectedState(all,keys)}
      disabled={!all.length||busy||!manage&&!canEdit} onPress={()=>choose(all)}/><CartText style={u.hint}>All</CartText></View>
     {manage?<><View style={u.flex}/><CartButton label="Share" secondary disabled={!currentPicked.length} onPress={()=>{void Share.share({message:currentPicked.map(row=>row.title+' · '+row.sku_name+' × '+row.quantity).join('\n')}).catch(()=>{});}}/>
      {props.onSave?<CartButton label="Move to saved" secondary disabled={!currentPicked.length||!currentPicked.every(row=>row.product)||busy||!canEdit} onPress={()=>show('remove')}/>:null}
      <CartButton label="Delete" danger disabled={!currentPicked.length||busy||!canEdit} onPress={()=>show('remove')}/></>:<>
      <Pressable accessibilityRole="button" accessibilityLabel="View selected total" onPress={()=>show('amount')} style={s.footerTotal}>
       <CartText style={u.hint}>Selected subtotal</CartText><CartText style={u.price} lines={2}>{[...totals].map(([currency,value])=>generalMoney(value,currency)).join(' · ')||'—'}</CartText>
      </Pressable>
      <CartButton testID="general-cart-checkout" label={(checkoutEnabled&&hasCheckout?'Checkout':'Review order')+' ('+selected.reduce((n,row)=>n+row.quantity,0)+')'}
       disabled={!selected.length||busy||belowMinimum} onPress={props.onCheckout}/>
     </>}
    </View>
    {!manage&&selected.length>0?<CartAction label="Check delivery & pickup" onPress={()=>show('fulfillment')}/>:null}
    {!checkoutEnabled&&!manage?<CartText style={[u.hint,{paddingHorizontal:10}]}>Payments are unavailable. You can still review your cart and fulfillment.</CartText>:null}
    <View style={{paddingTop:5,paddingBottom:BOTTOM_NAV_GAP,backgroundColor:dark?'#221C27':'#F8F5F7'}}>
     <WantissBottomDock activeTab="cart" cartCount={items.reduce((n,item)=>n+item.quantity,0)} {...props.host?.dockIndicators}
      onHomePress={()=>{onHome();props.host?.onHome?.();}} onShowcasePress={props.onShowcase}
      onMessagesPress={props.host?.onMessages?()=>{onHome();props.host?.onMessages?.();}:undefined}
      onMePress={props.host?.onMe?()=>{onHome();props.host?.onMe?.();}:undefined}/>
    </View>
   </View>
  </View>
  {sheet==='address'?<CartAddressSheet delivery={props.delivery} onChange={props.onDelivery} onClose={()=>{setSheet(returnToFulfillment?'fulfillment':undefined);setReturnToFulfillment(false);}} backRef={addressBack}/>:
   sheet?<CartSheet title={{filter:'Filter',compare:'Compare products',groups:'Cart groups',again:'Buy again',terms:'Returns',amount:'Price details',remove:'Remove items?',cleanup:'Batch cleanup',fulfillment:'Delivery & pickup'}[sheet]}
   onClose={()=>setSheet(undefined)} keyboard={sheet==='groups'&&Platform.OS==='ios'} footer={
    sheet==='remove'?<CartButton label={'Delete ('+chosen.length+')'} danger disabled={!chosen.length||busy||!canEdit} onPress={()=>remove(chosen)}/>:
    sheet==='cleanup'?<CartButton label="Select unavailable items" disabled={!rows.some(row=>!row.available)} onPress={()=>{setManage(true);setPicked(rows.filter(row=>!row.available).map(row=>row.sku_id));setSheet(undefined);}}/>:
    sheet==='groups'?<CartButton label="Create group" disabled={!newGroup.trim()||!selected.length} onPress={()=>{const name=newGroup.trim();setGroups(previous=>({...previous,[name]:selected.map(row=>row.sku_id)}));setGroup(name);setNewGroup('');setSheet(undefined);}}/>:undefined}>
   {sheet==='fulfillment'?<GeneralCartFulfillment marketId={marketId} rows={selected} addressId={props.delivery.selectedId} onAddress={()=>{setReturnToFulfillment(true);setSheet('address');}}/>:null}
   {sheet==='filter'?['',...new Set(rows.flatMap(row=>row.product?[row.product.category]:[]))].map(name=><CartAction key={name} label={name||'All categories'} accent={category===name} onPress={()=>{setCategory(name);setSheet(undefined);}}/>):null}
   {sheet==='groups'?<><CartAction label="All items" onPress={()=>{setGroup('');setSheet(undefined);}}/>{Object.entries(groups).map(([name,skuIds])=><View key={name} style={u.between}>
    <CartAction label={name+' ('+rows.filter(row=>skuIds.includes(row.sku_id)).length+')'} onPress={()=>{setGroup(name);setSheet(undefined);}}/>
    <CartIconButton name="trash" label={'Remove group '+name} onPress={()=>{setGroups(previous=>Object.fromEntries(Object.entries(previous).filter(([key])=>key!==name)));if(group===name)setGroup('');}}/>
   </View>)}<TextInput value={newGroup} onChangeText={setNewGroup} maxLength={30} accessibilityLabel="New cart group name" placeholder="New group name" style={s.input}/></>:null}
   {sheet==='amount'?(active?[active]:selected).map(row=><View key={row.sku_id} style={u.between}><CartText lines={2} style={u.flex}>{row.title} × {row.quantity}</CartText><CartText style={u.price}>{generalMoney(row.price_minor*row.quantity,row.currency)}</CartText></View>):null}
   {sheet==='amount'&&!active?<CartText style={u.hint}>Delivery and taxes are calculated at checkout.</CartText>:null}
   {sheet==='compare'?(selected.length?selected.slice(0,6).map(row=><View key={row.sku_id} style={s.resultRow}>
    {row.product?cover(row.product_id,s.resultImage):null}<View style={u.flex}><CartText lines={2}>{row.title}</CartText><CartText style={u.hint}>{row.merchant_name} · {row.sku_name}</CartText><CartText style={u.price}>{generalMoney(row.price_minor,row.currency)}</CartText></View>
   </View>):<CartText>Select available cart items to compare.</CartText>):null}
   {sheet==='again'?<><CartText>Shop from your order history.</CartText><CartAction label="View orders" accent onPress={()=>{setSheet(undefined);props.onOrders();}}/></>:null}
   {sheet==='terms'?<><CartText>{active?.title}</CartText><CartText style={u.hint}>View the product’s service guarantees for its return window.</CartText>
    {active?.product?<CartAction label="Product details" onPress={()=>{if(active.product){setSheet(undefined);props.onProduct(active.product);}}}/>:null}</>:null}
   {sheet==='remove'?<>{chosen.map(row=><CartText key={row.sku_id}>{row.title} · {row.sku_name}</CartText>)}
    {props.onSave&&chosen.length&&chosen.every(row=>row.product)?<CartAction label="Save and remove" accent disabled={saving||busy} onPress={moveSaved}/>:null}</>:null}
   {sheet==='cleanup'?<CartText>{rows.filter(row=>!row.available).length} unavailable items</CartText>:null}
   {alerts?<Text accessibilityRole="alert">{alerts}</Text>:null}
  </CartSheet>:null}
 </View>;
}
