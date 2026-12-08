import React,{useMemo,useRef,useState} from 'react';
import {Image,Keyboard,Pressable,ScrollView,StyleSheet,Text,TextInput,View,useWindowDimensions} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import * as Clipboard from 'expo-clipboard';
import {colors,PreviewImage} from './PreviewPrimitives';
import {usePreviewOverlayBack} from './PreviewNavigationContext';
import {CartAction,CartAddressSheet,CartButton,CartCheck,CartChip,CartEmpty,CartHeader,CartIcon,CartIconButton,CartSheet,CartText,cartUI as u,money,type CartIconName} from './PreviewCartControls';
import {CartAmountDetails,CartComparisonSheet,CartFilterSheet,CartVariantSheet} from './PreviewCartOverlays';
import {cartAgainProducts,cartAvailable,cartImage,cartLineAmounts,cartOptions,cartSelection,cartSimilarProducts,cartStatusText,emptyCartFilter,filterCartRows,groupCartRows,moveCartMerchant,resolveCartRows,selectedCartLines,setCartGroup,setCartPurchaseKeys,toggleCartKeys,toggleCartPin,type CartFilter,type CartQuick,type CartRow} from './previewCartModel';
import {cartQuote,eligibleCartCoupons,merchantCouponCents} from './previewCheckoutQuote';
import {chosenDemoAddress} from './previewProductDisclosureModel';
import {initialPreviewSelection,type PreviewProduct} from './previewTypes';
import type {HomeDesignPreviewModel} from './useHomeDesignPreview';
import {s as homeStyle} from '../homeStyles';
import {useHome} from '../HomeContentContext';
import {BASE} from '../homeConstants';

type HostNavigation={onMessages?:()=>void;onMe?:()=>void};
type Overlay={kind:'address'|'filter'|'compare'|'amount'|'cleanup'|'delete'|'share'|'groups'|'again'|'coupons'|'reorder'|'similar'|'variant'|'terms';key?:string;keys?:string[];merchant?:string};
const quicks:readonly {id:CartQuick;label:string;icon:CartIconName}[]=[{id:'offers',label:'Offers',icon:'tag'},{id:'drops',label:'Price drops',icon:'down'},{id:'groups',label:'Groups',icon:'folder'},{id:'again',label:'Buy again',icon:'clock'}];
function selectionStatus(keys:readonly string[],picked:ReadonlySet<string>){const count=keys.filter(key=>picked.has(key)).length;return {checked:keys.length>0&&count===keys.length,partial:count>0&&count<keys.length};}

/** Uses the existing Home dock geometry without mounting a second live inbox subscription. */
function CartDock({model,host}:{model:HomeDesignPreviewModel;host?:HostNavigation}){
 const {copy,images}=useHome();
 const insets=useSafeAreaInsets();
 const [logoFailed,setLogoFailed]=useState(false);
 const leave=(action?:()=>void)=>{model.close();action?.();};
 const buttons:readonly {label:string;icon:CartIconName;action:()=>void;active?:boolean;disabled?:boolean}[]=[
  {label:copy.nav_showcase,icon:'television',action:()=>{model.close();model.discover();}},
  {label:copy.nav_messages,icon:'message',action:()=>leave(host?.onMessages),disabled:!host?.onMessages},
  {label:copy.nav_cart,icon:'cart',action:()=>{},active:true},
  {label:copy.nav_me,icon:'smile',action:()=>leave(host?.onMe),disabled:!host?.onMe}];
 return <View style={{paddingHorizontal:14,paddingTop:5,paddingBottom:Math.max(10,insets.bottom)}}>
  <View style={homeStyle.nav}>
   <Pressable accessibilityRole="button" accessibilityLabel="Home" onPress={model.close} style={homeStyle.homeButton}><View style={homeStyle.homeCircle}><Image source={logoFailed?require('../../../../assets/icon.png'):{uri:images.logo_asset_key||BASE+'WantisslogoOuterless.PNG'}} onError={()=>setLogoFailed(true)} resizeMode="contain" style={homeStyle.homeLogo}/></View></Pressable>
   {buttons.map(button=><Pressable key={button.icon} accessibilityRole="tab" accessibilityLabel={button.label} accessibilityState={{selected:!!button.active,disabled:!!button.disabled}} disabled={button.disabled} onPress={button.action} style={homeStyle.navButton}><CartIcon name={button.icon} size={25} color={button.active?colors.accent:'#9A96A3'}/><Text style={[homeStyle.navLabel,button.active&&{color:colors.accent}]}>{button.label}</Text></Pressable>)}
  </View>
 </View>;
}

export function PreviewCartWorkspaceScreen({model,host}:{model:HomeDesignPreviewModel;host?:HostNavigation}){
 const {width}=useWindowDimensions();
 const [management,setManagement]=useState(false);
 const [managementKeys,setManagementKeys]=useState<string[]>([]);
 const [filter,setFilter]=useState<CartFilter>(emptyCartFilter);
 const [quick,setQuick]=useState<CartQuick>('all');
 const [activeGroup,setActiveGroup]=useState<string|null>(null);
 const [overlay,setOverlay]=useState<Overlay|null>(null);
 const [groupName,setGroupName]=useState('');
 const [copied,setCopied]=useState(false);
 const nestedBack=useRef<(()=>void)|null>(null);
 const rows=useMemo(()=>resolveCartRows(model.cart),[model.cart]);
 const workspace=model.cartWorkspace;
 const selected=selectedCartLines(model.cart,workspace.excluded);
 const selectedKeys=selected.map(line=>line.key);
 const coupons=eligibleCartCoupons(selected,workspace.excludedCoupons);
 const quote=cartQuote(selected,coupons);
 const groupKeys=activeGroup?workspace.groups[activeGroup]??[]:undefined;
 const filtered=management?rows:filterCartRows(rows,filter,quick,groupKeys);
 const groups=groupCartRows(filtered,workspace);
 const eligible=rows.filter(row=>cartAvailable(row.line)).map(row=>row.line.key);
 const managementCurrent=managementKeys.filter(key=>rows.some(row=>row.line.key===key));
 const picked=new Set(management?managementCurrent:selectedKeys);
 const visibleSelected=filtered.filter(row=>selectedKeys.includes(row.line.key)).length;
 const hiddenSelected=selected.length-visibleSelected;
 const address=chosenDemoAddress(model.cartAddress);
 const allKeys=management?rows.map(row=>row.line.key):eligible;
 const close=()=>{Keyboard.dismiss();nestedBack.current=null;setOverlay(null);setCopied(false);};
 const exitManagement=()=>{setManagement(false);setManagementKeys([]);};
 usePreviewOverlayBack(()=>{if(overlay){if(nestedBack.current)nestedBack.current();else close();return true;}if(management){exitManagement();return true;}return false;});
 const choose=(keys:readonly string[])=>{if(management)setManagementKeys(previous=>toggleCartKeys(previous,keys));else model.updateCartWorkspace(previous=>setCartPurchaseKeys(previous,model.cart,keys));};
 const openProduct=(row:CartRow)=>{if(!cartAvailable(row.line)){setOverlay({kind:'similar',key:row.line.key});return;}model.openProduct(row.product.id,cartSelection(row));};
 const deleteKeys=(keys:readonly string[])=>{model.removeCartLines(keys);setManagementKeys(previous=>previous.filter(key=>!keys.includes(key)));close();};
 const moveSaved=()=>{if(!managementCurrent.length)return;model.moveCartToSaved(managementCurrent);setManagementKeys([]);};
 const requestQuick=(id:CartQuick)=>{if(id==='groups'){setGroupName('');setOverlay({kind:'groups'});return;}if(id==='again'){setOverlay({kind:'again'});return;}setQuick(previous=>previous===id?'all':id);setActiveGroup(null);};
 const activeRow=rows.find(row=>row.line.key===overlay?.key);
 const activeMerchant=groupCartRows(rows,workspace).find(group=>group.id===overlay?.merchant);
 const allStatus=selectionStatus(allKeys,picked);
 const filterCount=filter.categories.length+filter.statuses.length;
 const affected=rows.filter(row=>overlay?.keys?.includes(row.line.key));
 const similar=(row:CartRow,limit=4)=>cartSimilarProducts(row).slice(0,limit);
 const couponRows=groupCartRows(rows.filter(row=>cartAvailable(row.line)),workspace);
 const couponToggle=(id:string)=>model.updateCartWorkspace(previous=>({...previous,excludedCoupons:previous.excludedCoupons.includes(id)?previous.excludedCoupons.filter(value=>value!==id):[...previous.excludedCoupons,id]}));
 const reorderGroup=(id:string,delta:number)=>model.updateCartWorkspace(previous=>moveCartMerchant(previous,rows,id,delta));
 const pinned=(id:string)=>workspace.pinned.includes(id);
 const checkout=()=>model.checkout(selectedKeys,coupons);
 const productTile=(product:PreviewProduct,onPress:()=>void)=><Pressable key={product.id} accessibilityRole="button" accessibilityLabel={'View '+product.title} onPress={onPress} style={s.similarTile}><PreviewImage source={product.images[0]} style={s.similarImage}/><CartText style={s.similarPrice} lines={1}>{money(Math.round(product.price*100))}</CartText></Pressable>;
 return <View style={u.screen} testID="preview-cart-screen">
  <View style={u.screen} aria-hidden={!!overlay} accessibilityElementsHidden={!!overlay} importantForAccessibility={overlay?'no-hide-descendants':'auto'}>
   <CartHeader title={'Cart ('+rows.length+')'} onBack={management?exitManagement:model.pop}>
    {management?<View style={s.headerActions}><CartAction label="Batch cleanup" onPress={()=>setOverlay({kind:'cleanup'})}/><CartAction label="Done" accent onPress={exitManagement}/></View>:<View style={s.headerActions}>
     <Pressable accessibilityRole="button" accessibilityLabel="Delivery address" testID="preview-cart-address" onPress={()=>setOverlay({kind:'address'})} style={s.region}><CartIcon name="pin" size={15} color={colors.muted}/>{width>=380?<CartText lines={1} style={{maxWidth:63,fontSize:10,color:colors.muted}}>{address?.region??'Address'}</CartText>:null}<CartIcon name="down" size={10} color={colors.muted}/></Pressable>
     <CartIconButton name="search" label="Search" onPress={model.openCartSearch} size={19} testID="preview-cart-search"/>
     <CartAction label="Compare" onPress={()=>setOverlay({kind:'compare'})} testID="preview-cart-compare-open"/>
     <CartAction label="Manage" onPress={()=>{setManagement(true);setManagementKeys([]);}} testID="preview-cart-manage"/>
    </View>}
   </CartHeader>
   {!management?<View style={s.quickBar}>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.quickRail} style={u.flex}>{quicks.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityState={{selected:quick===item.id}} onPress={()=>requestQuick(item.id)} style={s.quickItem}><CartIcon name={item.icon} size={15} color={quick===item.id?colors.accent:colors.gold}/><CartText style={{fontSize:11,color:quick===item.id?colors.accent:colors.ink}}>{item.label}</CartText></Pressable>)}</ScrollView>
    <CartAction icon="filter" label={filterCount?'Filter ('+filterCount+')':'Filter'} accent={!!filterCount} onPress={()=>setOverlay({kind:'filter'})} testID="preview-cart-filter-open"/>
   </View>:null}
   {!management&&(quick!=='all'||filterCount>0)?<View style={s.activeFilter}><CartText style={u.hint}>{activeGroup??quicks.find(row=>row.id===quick)?.label??'Filtered cart'} · {filtered.length} items</CartText><CartAction label="Clear" accent onPress={()=>{setQuick('all');setActiveGroup(null);setFilter(emptyCartFilter());}}/></View>:null}
   <ScrollView testID="preview-cart-list" style={s.list} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={s.listContent}>
    {groups.map(group=>{
     const merchantKeys=group.rows.filter(row=>management||cartAvailable(row.line)).map(row=>row.line.key);
     const merchantStatus=selectionStatus(merchantKeys,picked);
     const availableRows=group.rows.filter(row=>cartAvailable(row.line));
     const canCoupon=merchantCouponCents({...group,rows:availableRows})>0;
     return <View key={group.id} style={s.merchant} testID={'preview-cart-merchant-'+group.id}>
      <View style={s.merchantHead}><CartCheck label={'Select '+group.name} {...merchantStatus} disabled={!merchantKeys.length} onPress={()=>choose(merchantKeys)}/>
       <Pressable accessibilityRole="button" accessibilityLabel={'Visit '+group.name} onPress={()=>availableRows.length?model.openShop(group.id):setOverlay({kind:'similar',key:group.rows[0].line.key})} style={[u.row,u.flex]}><CartIcon name="store" size={17} color={colors.accent}/><CartText lines={1} style={{flex:1,fontSize:13}}>{group.name}</CartText><CartIcon name="next" size={12} color={colors.muted}/></Pressable>
       {management?<><CartAction label={pinned(group.id)?'Unpin':'Pin'} onPress={()=>model.updateCartWorkspace(previous=>toggleCartPin(previous,group.id))} accent={pinned(group.id)}/><CartIconButton name="grip" size={16} label={'Reorder '+group.name} onPress={()=>setOverlay({kind:'reorder',merchant:group.id})}/></>:canCoupon?<CartAction label="Vouchers" onPress={()=>setOverlay({kind:'coupons',merchant:group.id})}/>:null}
      </View>
      {group.rows.map((row,index)=>{
       const line=row.line,product=row.product,available=cartAvailable(line),amount=cartLineAmounts(row);
       return <View key={line.key} style={[s.item,index>0&&s.itemSeparated]}>
        <View style={s.productRow}>
         <CartCheck label={'Select '+product.title+' '+cartOptions(row)} checked={picked.has(line.key)} disabled={!management&&!available} onPress={()=>choose([line.key])}/>
         <Pressable accessibilityRole="button" accessibilityLabel={'View '+product.title} onPress={()=>openProduct(row)} style={s.imageWrap}><PreviewImage source={cartImage(row)} style={[s.productImage,!available&&s.unavailableImage]}/>{!available?<View style={s.unavailableTag}><CartText style={{color:'#fff',fontSize:9}}>{row.status==='delisted'?'Delisted':'Unavailable'}</CartText></View>:null}</Pressable>
         <View style={u.flex}>
          <Pressable accessibilityRole="button" onPress={()=>openProduct(row)}><CartText lines={2}>{product.title}</CartText></Pressable>
          {!!cartOptions(row)&&<Pressable accessibilityRole="button" accessibilityLabel={'Edit '+product.title+' variant'} disabled={!available} onPress={()=>setOverlay({kind:'variant',key:line.key})} style={s.variantRow}><CartText lines={2} style={[u.hint,{flex:1}]}>{cartOptions(row)}</CartText>{available?<CartIcon name="next" size={12} color={colors.muted}/>:null}</Pressable>}
          {available?<>
           {!management?<View style={s.benefits}>{amount.gross>amount.net?<CartText style={s.savingTag}>Save {money(amount.gross-amount.net)}</CartText>:null}{row.status==='lowStock'?<CartText style={s.stockTag}>Almost sold out</CartText>:null}<CartAction label="Returns" onPress={()=>setOverlay({kind:'terms',key:line.key})}/></View>:null}
           <View style={u.between}><Pressable accessibilityRole="button" accessibilityLabel="View item price details" onPress={()=>setOverlay({kind:'amount',key:line.key})} style={u.row}><CartText style={u.price}>{money(amount.net/line.quantity)}</CartText><CartIcon name="next" size={11} color={colors.muted}/></Pressable>
            {!management?<View style={s.stepper}><CartIconButton name="minus" size={13} label={'Decrease '+product.title+' quantity'} disabled={line.quantity<=1} onPress={()=>model.quantity(line.key,line.quantity-1)}/><CartText style={{fontSize:11,minWidth:17,textAlign:'center'}}>{line.quantity}</CartText><CartIconButton name="plus" size={13} label={'Increase '+product.title+' quantity'} disabled={line.quantity>=99} onPress={()=>model.quantity(line.key,line.quantity+1)}/></View>:<CartText style={u.hint}>×{line.quantity}</CartText>}
           </View>
          </>:<View style={s.unavailableText}><CartText style={u.hint} lines={3}>{cartStatusText[row.status]}</CartText>{!management?<CartButton label="Find similar" secondary onPress={()=>setOverlay({kind:'similar',key:line.key})}/>:null}</View>}
         </View>
         {management?<View style={s.manageItemActions}><CartIconButton name="grip" size={15} label={'Reorder '+product.title} onPress={()=>setOverlay({kind:'reorder',merchant:group.id,key:line.key})}/><CartIconButton name="trash" size={17} color={colors.danger} label={'Delete '+product.title} onPress={()=>setOverlay({kind:'delete',keys:[line.key]})}/></View>:null}
        </View>
        {!available&&!management&&similar(row).length>0?<View style={s.similarRail}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:6}} style={u.flex}>{similar(row).map(item=>productTile(item,()=>model.openProduct(item.id)))}</ScrollView><CartAction label="More" onPress={()=>setOverlay({kind:'similar',key:line.key})}/></View>:null}
       </View>;
      })}
     </View>;
    })}
    {!rows.length?<CartEmpty title="Your cart is empty" detail="Find something you love." action={()=>model.close()} label="Keep exploring"/>:!filtered.length?<CartEmpty title="No matching items" detail="Try another category or filter." action={()=>{setQuick('all');setActiveGroup(null);setFilter(emptyCartFilter());}} label="Clear filters"/>:null}
    {!rows.length?<View style={{alignSelf:'center',marginBottom:20}}><CartAction label="Add sample items" accent onPress={model.loadCartExamples}/></View>:null}
    {rows.length>0?<View style={s.recommendations}><CartText style={{fontSize:13}}>You may also like</CartText><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:9}}>{cartAgainProducts().filter(product=>!rows.some(row=>row.product.id===product.id)).slice(0,6).map(product=>productTile(product,()=>model.openProduct(product.id)))}</ScrollView></View>:null}
   </ScrollView>
   <View style={s.bottom}>
    <View style={s.footer}>
     <View style={s.selectAll}><CartCheck label={management?'Select all for management':'Select all eligible products'} {...allStatus} disabled={!allKeys.length} onPress={()=>choose(allKeys)}/><CartText style={u.hint}>All</CartText></View>
     {management?<><View style={u.flex}/><CartButton label="Share" secondary disabled={!managementCurrent.length} onPress={()=>{setCopied(false);setOverlay({kind:'share',keys:managementCurrent});}}/><CartButton label="Move to saved" secondary disabled={!managementCurrent.length} onPress={moveSaved}/><CartButton label="Delete" danger disabled={!managementCurrent.length} onPress={()=>setOverlay({kind:'delete',keys:managementCurrent})}/></>:<>
      <Pressable accessibilityRole="button" accessibilityLabel="View selected total and savings" disabled={!selected.length} onPress={()=>setOverlay({kind:'amount'})} style={s.footerTotal}><CartText style={{fontSize:11}}>Total: <Text style={u.price}>{money(quote.net)}</Text></CartText><View style={u.row}><CartText style={{fontSize:10,color:colors.accent}}>{quote.saving?'Saved '+money(quote.saving)+' · ':''}Details</CartText><CartIcon name="up" size={10} color={colors.accent}/></View>{hiddenSelected>0?<CartText style={u.hint}>{hiddenSelected} selected outside filter</CartText>:null}</Pressable>
      <CartButton testID="preview-cart-checkout" label={(coupons.length?'Claim & checkout':'Checkout')+' ('+quote.count+')'} disabled={!selected.length} onPress={checkout}/>
     </>}
    </View>
    <CartDock model={model} host={host}/>
   </View>
  </View>
  {overlay?.kind==='address'?<CartAddressSheet delivery={model.cartAddress} onChange={model.updateCartAddress} onClose={close} backRef={nestedBack}/>:null}
  {overlay?.kind==='filter'?<CartFilterSheet rows={rows} value={filter} onClose={close} onApply={value=>{setFilter(value);close();}}/>:null}
  {overlay?.kind==='compare'?<CartComparisonSheet lines={model.cart} selectedKeys={selectedKeys} savedIds={model.favorites} recentIds={model.recentProductIds} delivery={model.cartAddress} selectionFor={model.selectionFor} onClose={close} onProduct={model.openProduct} backRef={nestedBack}/>:null}
  {overlay?.kind==='variant'&&activeRow?<CartVariantSheet row={activeRow} onClose={close} onApply={value=>model.editCartLine(activeRow.line.key,value)}/>:null}
  {overlay?.kind==='amount'?<CartAmountDetails quote={activeRow?cartQuote([activeRow.line],coupons):quote} onClose={close}/>:null}
  {overlay?.kind==='terms'&&activeRow?<CartSheet title="Return benefits" onClose={close} footer={<CartButton label="Done" secondary onPress={close}/>}><CartText>{activeRow.product.title}</CartText><CartText style={u.hint}>Check the merchant’s return conditions, item eligibility and refund options before ordering.</CartText><CartDisclosureLocal label="Contact merchant" action={()=>{close();model.openChat(activeRow.product.id);}}/></CartSheet>:null}
  {overlay?.kind==='similar'&&activeRow?<CartSheet title="Find similar" height="86%" onClose={close}><CartText style={u.hint}>{cartStatusText[activeRow.status]||'Related products'}</CartText>{similar(activeRow,6).map(product=><Pressable key={product.id} accessibilityRole="button" onPress={()=>model.openProduct(product.id)} style={s.resultRow}><PreviewImage source={product.images[0]} style={s.resultImage}/><View style={u.flex}><CartText lines={2}>{product.title}</CartText><CartText style={u.hint}>{product.sellerName}</CartText><CartText style={u.price}>{money(Math.round(product.price*100))}</CartText></View><CartIcon name="next" size={14}/></Pressable>)}</CartSheet>:null}
  {overlay?.kind==='delete'?<CartSheet title="Remove items?" onClose={close} footer={<View style={u.footerRow}><View style={u.flex}><CartButton label="Cancel" secondary onPress={close}/></View><View style={u.flex}><CartButton label={'Delete ('+affected.length+')'} danger disabled={!affected.length} onPress={()=>deleteKeys(affected.map(row=>row.line.key))}/></View></View>}><CartText>Remove the selected {affected.length===1?'item':'items'} from your cart?</CartText>{affected.slice(0,4).map(row=><CartText key={row.line.key} lines={1} style={u.hint}>{row.product.title} · {cartOptions(row)}</CartText>)}</CartSheet>:null}
  {overlay?.kind==='cleanup'?<CartSheet title="Batch cleanup" onClose={close} footer={<CartButton label="Select unavailable items" disabled={!rows.some(row=>!cartAvailable(row.line))} onPress={()=>{setManagement(true);setManagementKeys(rows.filter(row=>!cartAvailable(row.line)).map(row=>row.line.key));close();}}/>}><CartText>{rows.filter(row=>!cartAvailable(row.line)).length} unavailable items</CartText><CartText style={u.hint}>Select them for management. Nothing is removed until you confirm deletion.</CartText></CartSheet>:null}
  {overlay?.kind==='share'?<CartSheet title="Share selected products" onClose={close} footer={<CartButton label={copied?'Copied':'Copy list'} secondary onPress={()=>{const message=affected.map(row=>row.product.title+' — '+cartOptions(row)+' × '+row.line.quantity+' · '+money(cartLineAmounts(row).net)).join('\n');void Clipboard.setStringAsync(message).then(()=>setCopied(true)).catch(()=>model.setToast('Could not copy the list'));}}/>}>{affected.map(row=><View key={row.line.key} style={s.resultRow}><PreviewImage source={cartImage(row)} style={s.resultImage}/><View style={u.flex}><CartText lines={2}>{row.product.title}</CartText><CartText style={u.hint}>{cartOptions(row)} · ×{row.line.quantity}</CartText></View></View>)}</CartSheet>:null}
  {overlay?.kind==='groups'?<CartSheet title="Cart groups" height="56%" keyboard onClose={close} footer={<CartButton label="Create group" disabled={!groupName.trim()||!selectedKeys.length} onPress={()=>{const name=groupName.trim().slice(0,30);model.updateCartWorkspace(previous=>setCartGroup(previous,name,selectedKeys));setActiveGroup(name);setQuick('groups');close();}}/>}><CartAction label="All items" onPress={()=>{setQuick('all');setActiveGroup(null);close();}}/>{Object.entries(workspace.groups).map(([name,keys])=><View key={name} style={u.between}><CartAction label={name+' ('+keys.length+')'} onPress={()=>{setActiveGroup(name);setQuick('groups');close();}}/><CartIconButton name="trash" label={'Remove group '+name} onPress={()=>{model.updateCartWorkspace(previous=>({...previous,groups:Object.fromEntries(Object.entries(previous.groups).filter(([key])=>key!==name))}));if(activeGroup===name){setActiveGroup(null);setQuick('all');}}} size={15}/></View>)}<TextInput accessibilityLabel="New cart group name" value={groupName} onChangeText={setGroupName} maxLength={30} placeholder="New group name" placeholderTextColor={colors.muted} style={s.input}/><CartText style={u.hint}>{selectedKeys.length} selected items will be included.</CartText></CartSheet>:null}
  {overlay?.kind==='again'?<CartSheet title="Buy again" height="86%" onClose={close}>{cartAgainProducts().map(product=><View key={product.id} style={s.resultRow}><Pressable accessibilityRole="button" onPress={()=>model.openProduct(product.id)}><PreviewImage source={product.images[0]} style={s.resultImage}/></Pressable><View style={u.flex}><CartText lines={2}>{product.title}</CartText><CartText style={u.price}>{money(Math.round(product.price*100))}</CartText></View><CartButton label="Add" secondary onPress={()=>{close();model.configureCart(product.id,initialPreviewSelection(product));}}/></View>)}</CartSheet>:null}
  {overlay?.kind==='coupons'?<CartSheet title="Merchant vouchers" height="56%" onClose={close} footer={<CartButton label="Done" onPress={close}/>}>{couponRows.filter(group=>!overlay.merchant||group.id===overlay.merchant).map(group=><View key={group.id} style={s.resultRow}><CartCheck label={'Apply voucher from '+group.name} checked={!workspace.excludedCoupons.includes(group.id)} onPress={()=>couponToggle(group.id)}/><View style={u.flex}><CartText>{group.name}</CartText><CartText style={u.price}>Save {money(1500)}</CartText><CartText style={u.hint}>When eligible selected items reach {money(10000)}</CartText></View></View>)}</CartSheet>:null}
  {overlay?.kind==='reorder'&&activeMerchant?<CartSheet title={overlay.key?'Reorder items':'Reorder merchants'} height="56%" onClose={close} footer={<CartButton label="Done" onPress={close}/>}>
   {overlay.key?activeMerchant.rows.map((row,index)=><View key={row.line.key} style={u.between}><CartIcon name="grip" color={colors.muted}/><CartText lines={2} style={{flex:1}}>{row.product.title}</CartText><CartIconButton name="up" label={'Move '+row.product.title+' up'} disabled={index===0} onPress={()=>model.moveCartItem(row.line.key,-1)}/><CartIconButton name="down" label={'Move '+row.product.title+' down'} disabled={index===activeMerchant.rows.length-1} onPress={()=>model.moveCartItem(row.line.key,1)}/></View>):groupCartRows(rows,workspace).map((group,index,list)=><View key={group.id} style={u.between}><CartIcon name="grip" color={colors.muted}/><CartText lines={1} style={{flex:1}}>{group.name}</CartText><CartIconButton name="up" label={'Move '+group.name+' up'} disabled={index===0||pinned(group.id)!==pinned(list[index-1]?.id??'')} onPress={()=>reorderGroup(group.id,-1)}/><CartIconButton name="down" label={'Move '+group.name+' down'} disabled={index===list.length-1||pinned(group.id)!==pinned(list[index+1]?.id??'')} onPress={()=>reorderGroup(group.id,1)}/></View>)}
  </CartSheet>:null}
 </View>;
}
function CartDisclosureLocal({label,action}:{label:string;action:()=>void}){return <Pressable accessibilityRole="button" onPress={action} style={u.between}><CartText>{label}</CartText><CartIcon name="next" size={14}/></Pressable>;}
const s=StyleSheet.create({
 headerActions:{flexDirection:'row',alignItems:'center',gap:6,flexShrink:0},region:{flexDirection:'row',alignItems:'center',gap:2,minHeight:36},quickBar:{flexDirection:'row',alignItems:'center',paddingHorizontal:12,borderBottomWidth:0.5,borderBottomColor:colors.line,minHeight:41},quickRail:{gap:13,paddingRight:7},quickItem:{flexDirection:'row',alignItems:'center',gap:4,minHeight:38},activeFilter:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',paddingHorizontal:14},list:{flex:1,backgroundColor:'#F8F5F7'},listContent:{paddingHorizontal:9,paddingTop:7,paddingBottom:10,gap:9},merchant:{backgroundColor:colors.surface,borderRadius:6,paddingHorizontal:7,paddingBottom:5},merchantHead:{flexDirection:'row',alignItems:'center',minHeight:40,gap:4},item:{paddingVertical:8},itemSeparated:{borderTopWidth:0.5,borderTopColor:colors.line},productRow:{flexDirection:'row',alignItems:'flex-start',gap:6},imageWrap:{position:'relative',width:82,height:82,borderRadius:5,overflow:'hidden'},productImage:{width:82,height:82,borderRadius:5},unavailableImage:{opacity:.65},unavailableTag:{position:'absolute',bottom:0,left:0,right:0,backgroundColor:'rgba(40,35,39,0.55)',alignItems:'center',paddingVertical:2},variantRow:{flexDirection:'row',alignItems:'center',gap:4,paddingVertical:3},benefits:{flexDirection:'row',alignItems:'center',gap:5,flexWrap:'wrap'},savingTag:{fontSize:10,color:colors.accent,backgroundColor:colors.blush,paddingHorizontal:4,paddingVertical:1,borderRadius:3},stockTag:{fontSize:10,color:colors.danger},stepper:{flexDirection:'row',alignItems:'center',backgroundColor:colors.soft,borderRadius:4},unavailableText:{gap:5,alignItems:'flex-start',marginTop:8},manageItemActions:{alignItems:'center'},similarRail:{flexDirection:'row',alignItems:'center',gap:6,paddingLeft:34,paddingTop:9},similarTile:{width:60,gap:3},similarImage:{width:60,height:60,borderRadius:5},similarPrice:{fontSize:10,color:colors.accent},recommendations:{padding:8,gap:8},bottom:{backgroundColor:colors.surface},footer:{flexDirection:'row',alignItems:'center',gap:6,paddingHorizontal:10,paddingVertical:8,borderTopWidth:.5,borderTopColor:colors.line},selectAll:{flexDirection:'row',alignItems:'center',gap:0},footerTotal:{flex:1,minWidth:0,alignItems:'flex-end',paddingRight:3},resultRow:{flexDirection:'row',alignItems:'center',gap:9,paddingVertical:6,borderBottomWidth:.5,borderBottomColor:colors.line},resultImage:{width:64,height:64,borderRadius:5},input:{minHeight:42,backgroundColor:colors.soft,borderRadius:5,color:colors.ink,paddingHorizontal:10,fontFamily:'Inter_400Regular',fontSize:13}
});
