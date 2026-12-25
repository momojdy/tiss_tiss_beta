import {GeneralMerchantVariantFilter,merchantVariantMatches} from './GeneralMerchantVariantFilter';
import type {VariantDraft} from '../../lib/generalVariantOptions';
import type {GeneralQuantityTier,GeneralQuantityScope} from '../../lib/generalQuantityPricing';
import React, {useCallback, useEffect, useRef, useState} from 'react';
import {Alert,Image,Modal,Pressable,ScrollView,StyleSheet,Text,TextInput,View,KeyboardAvoidingView,Platform} from 'react-native';
import {useSafeAreaInsets} from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import {ImageManipulator,SaveFormat} from 'expo-image-manipulator';
import {supabase} from '../../lib/supabase';
import {Btn,Chips,Empty,ErrBox,Field,Icon,Loading,MerchantTabs,Pill,Row,rpc,useApp,useQ,useS,useTheme} from './BusinessSpaceShared';
import {readGeneralVariantPhotos,setGeneralVariantPhoto} from '../../lib/generalCommerce';
import {GeneralVoucherDrafts} from './GeneralVoucherDrafts';
import {GeneralProductControls} from './GeneralCommerceWorkspace';
import {parseSupplierLink,type Source} from './generalImportLinks';
import {moveGeneralPhoto} from './generalPhotoOrder';
import {taxonomyToken,useGeneralCategories} from '../../lib/generalCategories';
import {GeneralCategoryPicker} from './general-category-picker';
import {downloadGeneralPhoto} from './generalPhotoDownload';
import {extrasFor,listingIssues,photoPlan} from './generalDraftReadiness';
type Access={capability_enabled:boolean;platforms:string[];quota:{imports_remaining:number;refreshes_remaining:number}|null};
type Job={refresh_draft_id?:string|null;id:string;platform:string;source_product_id:string;state:string;error_code:string|null};
type Summary={id:string;title:string;status:string;revision:number;platform:string|null;job_id:string|null;category?:string|null;taxonomy_category_id?:string|null};
type Sku={id:string;name:string;option_values?:Record<string,string>|null;source_sku_id?:string|null;price_minor:number|null;stock:number|null};
type Draft=Summary&{quantity_price_tiers?:GeneralQuantityTier[];quantity_price_scope?:GeneralQuantityScope;quantity_minimum_order?:number;listing_markets?:ListingMarket[];stored_sources?:Record<string,string>;pending_photos?:number;requires_specific_category?:boolean;source_mode?:string;description:string;currency:string|null;price_minor:number|null;compare_at_minor:number|null;stock:number|null;sku_rows:Sku[];category:string|null;taxonomy_category_id?:string|null;market_id:string|null;weight_grams:number|null;rights_confirmed:boolean;source_facts:Record<string,unknown>;source_product_id:string|null;publication_enabled?:boolean;merchant_direct_publication?:boolean;photo_upload_enabled?:boolean;product_id?:string|null;review_reason?:string|null;latest_refresh?:{source_facts:Record<string,unknown>;fetched_at:string}|null;published_skus?:{id:string;name:string;stock:number;active:boolean}[]};
type Asset={id:string;url:string|null;width:number;height:number};
type ListingMarket={id:string;name:string;is_primary:boolean;selected:boolean;delivery_configured:boolean;publication_enabled:boolean};
const uuid=()=>globalThis.crypto?.randomUUID?.()??'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const n=Math.floor(Math.random()*16);return(c==='x'?n:(n&3)|8).toString(16);});
const activeStates=new Set(['queued','dispatching','running','reconcile']);
const currencies=['USD','HTG','DOP','PHP','CAD'];
const amount=(n:number|null)=>n===null?'':(n/100).toFixed(2);
function supplierPreviewUrl(value:unknown): value is string {
 if(typeof value!=='string')return false;
 try {
  const url=new URL(value);
  return url.protocol==='https:'&&!url.username&&!url.password&&!url.port&&!url.hash
   &&/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.alicdn\.com$/.test(url.hostname);
 } catch {
  return false;
 }
}
function minor(s:string){if(!s.trim())return null;if(!/^\d{1,10}(\.\d{1,2})?$/.test(s.trim()))throw new Error('Enter a price with up to two decimals.');const [w,f='']=s.trim().split('.');const n=Number(w)*100+Number(f.padEnd(2,'0'));if(n<1||n>100000000000)throw new Error('Price is outside the allowed range.');return n;}
function count(s:string){if(!s.trim())return null;if(!/^\d{1,9}$/.test(s.trim())||Number(s)>100000000)throw new Error('Enter a valid whole quantity.');return Number(s);}
function human(e:unknown){const m=e&&typeof e==='object'&&'message'in e?String(e.message):String(e);if(m.includes('GENERAL_INVALID_MARKET_SELECTION'))return 'Choose listed markets with publication access. Keep the primary market separate.';
 if(m.includes('GENERAL_UPLOAD_IN_PROGRESS'))return 'Wait for the photo uploads to finish, then refresh.';
 if(m.includes('GENERAL_PHOTO_RIGHTS_REQUIRED'))return 'Confirm and save permission to use the photos in Details.';
 if(m.includes('GENERAL_PHOTO_REQUIRED'))return 'Save a photo in Photos before publishing.';
 if(m.includes('GENERAL_NOT_AUTHORIZED'))return 'Check your owner or admin access and General workspace status.';
 if(m.includes('GENERAL_INVALID_SOURCE_SKU'))return 'A supplier SKU does not match its saved source. Refresh the draft.';
 if(m.includes('GENERAL_INVALID_SKU'))return 'Check variant names, prices and quantities.';
 if(m.includes('GENERAL_CATEGORY_LEAF_REQUIRED'))return 'Choose an active, specific product type in Category.';if(m.includes('GENERAL_REVISION_CONFLICT'))return 'This draft changed. Refresh before editing again.';if(m.includes('GENERAL_PRODUCT_INCOMPLETE'))return 'Save the description, retail prices, stock, market, category, rights confirmation and at least one photo before publishing.';if(m.includes('GENERAL_REVIEW_REQUIRED'))return 'Submit this product for review before publishing.';if(m.includes('GENERAL_PUBLICATION_RESTRICTED'))return 'This listing is restricted and cannot be published.';if(m.includes('IMPORT_SOURCE_BUSY'))return 'This supplier product is already being fetched. Try again shortly.';if(m.includes('EXPAND_SHARE_LINK'))return 'Open the supplier link and copy the full product URL.';if(m.includes('IMPORT_QUOTA'))return 'Your allowance is exhausted.';if(m.includes('IMPORT_DISABLED')||m.includes('IMPORT_PAUSED'))return 'Importing is paused.';if(m.includes('GENERAL_PUBLICATION_DISABLED'))return 'Check publication access for the primary market.';if(m.includes('Enter a ')||m.includes('outside the allowed'))return m;return 'Could not confirm the operation. Refresh before retrying.';}
async function invoke<T>(name:string,body:Record<string,unknown>):Promise<T>{const{data,error}=await supabase.functions.invoke(name,{body});if(error||!data)throw error??new Error('UNAVAILABLE');return data as T;}

// The merchant-only media endpoint verifies business membership for every draft.
function useDraftCovers(businessId:string,ownerId:string,drafts:readonly Summary[],refreshKey:number){
 const key=JSON.stringify(drafts.map(d=>[d.id,d.revision]));
 const scope=ownerId+':'+businessId+':'+refreshKey+':'+key;
 const [result,setResult]=useState<{scope:string;covers:Record<string,string>}>({scope:'',covers:{}});
 useEffect(()=>{
  let current=true;
  const ids=(JSON.parse(key) as [string,number][]).map(([id])=>id);
  let next=0;
  const load=async()=>{
   while(current&&next<ids.length){
    const id=ids[next++];
    try{
     const {assets}=await invoke<{assets:Asset[]}>('wantiss-general-media',{action:'list',business_id:businessId,draft_id:id});
     const url=assets[0]?.url;
     if(current&&url)setResult(previous=>({scope,covers:{...(previous.scope===scope?previous.covers:{}),[id]:url}}));
    }catch{/* An unavailable or empty cover must not block the products list. */}
   }
  };
  void Promise.all(Array.from({length:Math.min(3,ids.length)},load));
  return()=>{current=false;};
 },[businessId,scope,key]);
 return result.scope===scope?result.covers:{};
}
function DraftCover({url}:{url?:string}){
 const t=useTheme(),[failedUrl,setFailedUrl]=useState<string>();
 const frame={width:48,height:48,borderRadius:7,backgroundColor:t.chip};
 return url&&url!==failedUrl?<Image source={{uri:url}} onError={()=>setFailedUrl(url)} style={frame} resizeMode="cover"/>:
  <View style={[frame,{alignItems:'center',justifyContent:'center'}]}><Icon name="image-outline" size={19} color={t.mute}/></View>;
}

export function GeneralProductsWorkspace({access,verified}:{access:Access|null;verified:boolean}){
 const app=useApp(),s=useS(),t=useTheme();
 const b=app.biz.id,[link,setLink]=useState(''),[open,setOpen]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[page,setPage]=useState(0);
 const [query,setQuery]=useState(''),[filter,setFilter]=useState('All'),[showImports,setShowImports]=useState(false),[categoryWork,setCategoryWork]=useState(false);
 const lock=useRef(false),operation=useRef<{source:string;key:string}|null>(null),manualOp=useRef<string|null>(null);
 const drafts=useQ(()=>rpc<Summary[]>(categoryWork?'wantiss_general_list_category_work':'wantiss_general_list_drafts',{p_business_id:b,p_offset:page*30,p_limit:30}),[b,app.userId,app.tick,page,categoryWork]);
 const jobs=useQ(()=>verified?rpc<Job[]>('wantiss_import_list_jobs',{p_business_id:b,p_offset:0,p_limit:25}):Promise.resolve([]),[b,app.userId,app.tick,verified]);
 const running=(jobs.d??[]).some(j=>activeStates.has(j.state));
 const reloadJobs=jobs.reload,reloadDrafts=drafts.reload;
 useEffect(()=>{if(!running)return;const timer=setInterval(()=>{void reloadJobs();void reloadDrafts();},8000);return()=>clearInterval(timer);},[running,reloadJobs,reloadDrafts]);
 const run=async(fn:()=>Promise<void>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();}catch(e){setError(human(e));}finally{lock.current=false;setBusy(false);}};
 const start=()=>run(async()=>{
  let source:Source;
  try{source=parseSupplierLink(link);}catch(e){if(!(e instanceof Error)||e.message!=='EXPAND_SHARE_LINK')throw e;source=await invoke<Source>('wantiss-general-link',{business_id:b,link});}
  const sourceKey=source.platform+':'+source.source_product_id;
  if(operation.current?.source!==sourceKey)operation.current={source:sourceKey,key:uuid()};
  await rpc('wantiss_import_start_job',{p_business_id:b,p_operation_key:operation.current.key,p_platform:source.platform,p_source_product_id:source.source_product_id});
  setLink('');operation.current=null;await jobs.reload();await drafts.reload();
 });
 const create=()=>run(async()=>{manualOp.current??=uuid();const d=await rpc<Draft>('wantiss_general_create_manual',{p_business_id:b,p_operation_key:manualOp.current});manualOp.current=null;setOpen(d.id);await drafts.reload();});
 const all=drafts.d??[];
 const [coverRefresh,setCoverRefresh]=useState(0);
 const covers=useDraftCovers(b,app.userId,all,coverRefresh);
 const shown=all.filter(d=>(filter==='All'||d.status===filter)&&(!query.trim()||d.title.toLowerCase().includes(query.trim().toLowerCase())));
 const importJobs=(jobs.d??[]).filter(j=>j.state!=='ready'||!all.some(d=>d.job_id===j.id));
 return <>
  <View style={s.row}><Text style={[s.title,s.g]}>Products</Text><Btn small kind="text" label="Refresh" disabled={busy} onPress={()=>{setCoverRefresh(value=>value+1);void drafts.reload();void jobs.reload();}}/><Btn small label="+ Add product" disabled={busy} onPress={create}/></View>
  {error?<Text accessibilityRole="alert" style={{color:t.bad}}>{error}</Text>:null}
  <GeneralVoucherDrafts/>
  <Row title="Supplier imports" sub={running?'Import in progress':access?.capability_enabled&&!!access.quota?.imports_remaining?'Import from Taobao or 1688':'Import approval and allowance required'} right={<Icon name={showImports?'chevron-up':'chevron-down'} color={t.mute}/>} onPress={()=>setShowImports(v=>!v)}/>
  {showImports?<View style={{gap:8,paddingBottom:8}}>
    {access?.capability_enabled&&!!access.quota?.imports_remaining?<><Field label="Supplier product link" value={link} onChangeText={setLink} autoCapitalize="none" autoCorrect={false} maxLength={4096} multiline placeholder="Paste a Taobao or 1688 product link"/><Btn label="Import product" disabled={busy||!link.trim()} busy={busy} onPress={start}/></>:<Text style={s.mut}>Manual products do not require import approval. Manage supplier access in the Import access tab.</Text>}
    {jobs.e?<ErrBox e={jobs.e} retry={jobs.reload}/>:null}
    {importJobs.map(j=><View key={j.id} style={[s.div,s.row,{paddingVertical:8}]}>
      <View style={s.g}><Text style={s.rt}>{j.platform==='taobao'?'Taobao':'1688'} · {j.source_product_id}</Text><Text style={s.mut}>{j.state==='reconcile'?'Awaiting provider reconciliation':j.state.replaceAll('_',' ')}{j.error_code?' · '+j.error_code.replaceAll('_',' '):''}</Text></View>
      {activeStates.has(j.state)?<Btn small kind="text" label="Cancel" disabled={busy} onPress={()=>run(async()=>{await rpc('wantiss_import_cancel_job',{p_business_id:b,p_job_id:j.id});await jobs.reload();})}/>:null}
    </View>)}
  </View>:null}
  <View style={s.row}><Text style={[s.mut,s.g]}>{categoryWork?'Products needing a specific category':'All products'}</Text><Btn small kind="text" label={categoryWork?'Show all':'Needs category'} disabled={busy||drafts.l} onPress={()=>{setCategoryWork(v=>!v);setPage(0);setFilter('All');setQuery('');}}/></View>
  <Field value={query} onChangeText={setQuery} placeholder="Search this page of products" accessibilityLabel="Search this page of products" autoCorrect={false}/>
  <Chips value={filter} onChange={setFilter} items={['All',...Array.from(new Set(all.map(d=>d.status)))].map(k=>({k,l:k==='All'?k:k.replaceAll('_',' ')}))}/>
  <BulkDraftCountries key={app.userId+b} rows={shown} refresh={drafts.reload}/>
  {drafts.e?<ErrBox e={drafts.e} retry={drafts.reload}/>:drafts.l?<Loading n={3} h={52}/>:shown.length?shown.map(d=><View key={d.id} style={s.div}><Row left={<DraftCover url={covers[d.id]}/>} title={d.title||'Untitled product'} titleLines={2} sub={categoryWork?(d.category||'Unclassified')+' · '+(d.taxonomy_category_id?'Choose specific type':'No category assignment'):(d.platform??'Manual')} onPress={()=>setOpen(d.id)} right={<View style={[s.row,{gap:5}]}><Pill tone={d.status==='published'?'good':d.status==='rejected'?'bad':'mute'}>{d.status.replaceAll('_',' ')}</Pill><Icon name="chevron-right" size={17} color={t.mute}/></View>}/></View>):<Empty title={all.length?'No matching products':'No products on this page'} hint={all.length?'Change your search or filter.':undefined}/>}
  <View style={[s.row,{justifyContent:'space-between'}]}><Btn small kind="text" label="Previous" disabled={busy||drafts.l||page===0} onPress={()=>{setFilter('All');setQuery('');setPage(p=>p-1);}}/><Text style={s.mut}>Page {page+1}</Text><Btn small kind="text" label="Next" disabled={busy||drafts.l||all.length!==30} onPress={()=>{setFilter('All');setQuery('');setPage(p=>p+1);}}/></View>
  {open?<DraftEditor key={b+open} id={open} canRefresh={!!access?.capability_enabled&&!!access.quota?.refreshes_remaining} onClose={()=>{setOpen(null);void drafts.reload();}}/>:null}
 </>;
}
// Selection persists while paging/searching within a single merchant. Each
// product is published in a separate server transaction with its exact countries.
const BATCH_LIMIT=100;
const publishable=(d:Summary)=>['draft','submitted','approved'].includes(d.status);
function BulkDraftCountries({rows,refresh}:{rows:Summary[];refresh:()=>Promise<void>}){
 const app=useApp(),s=useS(),t=useTheme(),b=app.biz.id;
 const [open,setOpen]=useState(false),[busy,setBusy]=useState(false),[selected,setSelected]=useState<Summary[]>([]);
 const [picks,setPicks]=useState<string[]>([]),[result,setResult]=useState('');
 const [checked,setChecked]=useState<Record<string,Draft>>({});
 const lock=useRef(false);
 const choices=useQ(()=>open?rpc<{id:string;name:string}[]>('wantiss_general_markets',{}):Promise.resolve([]),[open,app.userId,b]);
 const drafts=rows.filter(publishable);
 const selectedIds=new Set(selected.map(d=>d.id));
 const selectedOnPage=drafts.length>0&&drafts.every(d=>selectedIds.has(d.id));
 const changeSelection=(next:Summary[])=>{setSelected(next.slice(0,BATCH_LIMIT));setChecked({});setPicks([]);setResult('');};
 const context=(id:string)=>({p_business_id:b,p_draft_id:id});
 const read=async(item:Summary)=>rpc<Draft>('wantiss_general_get_draft',context(item.id));
 const review=async()=>{
  if(lock.current||!selected.length)return;
  lock.current=true;setBusy(true);setResult('');
  const next:Record<string,Draft>={},failures:string[]=[];
  try{
   for(const [i,item] of selected.entries()){
    setResult('Checking product '+(i+1)+' of '+selected.length+'…');
    try{const d=await read(item);if(!publishable(d)||d.revision!==item.revision)throw Error('GENERAL_REVISION_CONFLICT');next[d.id]=d;}
    catch(e){failures.push((item.title||'Untitled product')+' — '+human(e));}
   }
   setChecked(next);
   setPicks(old=>[...new Set([...old,...Object.values(next).flatMap(d=>(d.listing_markets??[]).filter(m=>m.selected).map(m=>m.id))])]);
   setResult(failures.join('\n'));
  }finally{lock.current=false;setBusy(false);}
 };
 const problems=(d:Draft)=>{
  const msgs:string[]=[];
  if(!d.market_id||!picks.includes(d.market_id))msgs.push('Include the primary country or change it in the product editor.');
  if(d.status!=='approved'&&!d.merchant_direct_publication)msgs.push('Product must be approved before publishing.');
  if(!d.publication_enabled||picks.some(id=>!(d.listing_markets??[]).some(m=>m.id===id&&m.publication_enabled)))msgs.push('Publication access is missing for one or more selected countries.');
  if(d.pending_photos)msgs.push('Photo uploads still pending.');
  if(!d.rights_confirmed||!d.title.trim()||!d.description.trim()||!d.category||!d.currency||!d.price_minor||(d.sku_rows.length?d.sku_rows.some(x=>!x.price_minor||x.stock==null):d.stock==null))msgs.push('Complete saved product details, prices, inventory and photo rights.');
  if(d.source_mode==='staged_apify'&&Array.isArray(d.source_facts?.skus)&&d.source_facts.skus.some(x=>supplierPreviewUrl(x?.image_url)&&!d.stored_sources?.[x.image_url]))msgs.push('Missing supplier variant photos. Open Photos to recover them.');
  return msgs;
 };
 const ready=selected.filter(d=>checked[d.id]&&problems(checked[d.id]).length===0);
 const apply=async()=>{
  if(lock.current||ready.length!==selected.length||!ready.length||!picks.length)return;
  lock.current=true;setBusy(true);const failures:string[]=[],retry:Summary[]=[];
  try{
   for(const [i,item] of ready.entries()){
    setResult('Publishing '+(i+1)+' of '+ready.length+'…');
    try{await rpc<string>('wantiss_general_publish_to_markets',{...context(item.id),p_revision:checked[item.id].revision,p_market_ids:picks});}
    catch(e){failures.push((item.title||'Untitled product')+' — '+human(e));retry.push(item);}
   }
   setSelected(retry);setChecked({});if(!retry.length)setPicks([]);
   setResult(['Published '+(ready.length-retry.length)+' of '+ready.length+' products.',...failures].join('\n'));
   await refresh();
  }finally{lock.current=false;setBusy(false);}
 };
 const confirm=()=>Alert.alert('Publish selected products?','Publish '+ready.length+' products in exactly the '+picks.length+' selected countries. Existing unselected additional countries will not be included. Inventory remains shared.',[{text:'Cancel',style:'cancel'},{text:'Publish all',onPress:()=>void apply()}]);
 const option=(id:string,name:string,active:boolean,toggle:()=>void,disabled=false)=><Pressable key={id} style={[s.row,{minHeight:44}]} disabled={busy||disabled} accessibilityRole="checkbox" accessibilityState={{checked:active,disabled:busy||disabled}} onPress={toggle}>
  <Icon name={active?'checkbox-marked-outline':'checkbox-blank-outline'} color={active?t.blue:t.mute}/><Text style={[s.g,s.rt]}>{name}</Text>
 </Pressable>;
 if(!drafts.length&&!open&&!selected.length)return null;
 return <>
  <Row title="Batch publish" sub={selected.length?selected.length+' products selected':'Select multiple products and selling countries'} right={<Icon name={open?'chevron-up':'chevron-down'} color={t.mute}/>} onPress={()=>{if(!busy)setOpen(v=>!v);}}/>
  {open?<View style={{gap:6,paddingBottom:12}}>
   <Text style={s.mut}>Select up to {BATCH_LIMIT} unpublished products across pages. Your existing review and publication permissions still apply.</Text>
   <View style={[s.row,{flexWrap:'wrap'}]}><Btn small kind="soft" label={selectedOnPage?'Deselect this page':'Select this page'} disabled={busy||!drafts.length} onPress={()=>changeSelection(selectedOnPage?selected.filter(d=>!drafts.some(x=>x.id===d.id)):[...selected,...drafts.filter(d=>!selectedIds.has(d.id))])}/><Btn small kind="text" label="Clear all" disabled={busy||!selected.length} onPress={()=>changeSelection([])}/></View>
   {drafts.map(d=>option(d.id,d.title||'Untitled product',selectedIds.has(d.id),()=>changeSelection(selectedIds.has(d.id)?selected.filter(x=>x.id!==d.id):[...selected,d]),!selectedIds.has(d.id)&&selected.length>=BATCH_LIMIT))}
   <Btn kind="soft" label={'Check '+selected.length+' selected products'} disabled={busy||!selected.length} onPress={()=>void review()}/>
   {choices.e?<ErrBox e={choices.e} retry={choices.reload}/>:null}
   {Object.keys(checked).length>0?<><Text style={s.rt}>Selling countries</Text><Text style={s.mut}>Each selected product's existing primary country must be included. Change it in the product editor if necessary. Only the checked countries will be selected.</Text>
    {choices.d?.map(m=>option(m.id,m.name,picks.includes(m.id),()=>setPicks(old=>old.includes(m.id)?old.filter(x=>x!==m.id):[...old,m.id])))}
    {selected.map(d=>{const current=checked[d.id];const issues=current?problems(current):['Refresh the selection and check again.'];const unavailable=current?.listing_markets?.filter(m=>picks.includes(m.id)&&!m.delivery_configured&&!m.is_primary)??[];return <View key={d.id} style={{paddingVertical:6}}><Text style={s.rt}>{d.title||'Untitled product'}</Text>{issues.length?issues.map(msg=><Text key={msg} style={{color:t.bad}}>{msg}</Text>):<Text style={{color:t.good}}>Ready for server validation</Text>}{unavailable.length?<Text style={s.mut}>Delivery not configured: {unavailable.map(m=>m.name).join(', ')}. Storefront visibility may be limited until delivery is configured.</Text>:null}{issues.length?<Btn small kind="text" label="Remove from batch" disabled={busy} onPress={()=>{setSelected(old=>old.filter(x=>x.id!==d.id));}}/>:null}</View>;})}
    <Btn label={'Publish '+selected.length+' products in '+picks.length+' countries'} disabled={busy||!selected.length||!picks.length||ready.length!==selected.length||choices.l||!!choices.e} onPress={confirm}/>
   </>:null}
   {result?<Text accessibilityLiveRegion="polite" style={s.mut}>{result}</Text>:null}
  </View>:null}
 </>;
}

function DraftEditor({id,canRefresh,onClose}:{id:string;canRefresh:boolean;onClose:()=>void}){
 const app=useApp(),s=useS(),t=useTheme(),ins=useSafeAreaInsets(),b=app.biz.id;
 const [section,setSection]=useState('details');
 const closeRef=useRef(onClose);
 const loaded=useQ(()=>rpc<Draft>('wantiss_general_get_draft',{p_business_id:b,p_draft_id:id}),[b,id,app.userId]);
 return <Modal visible animationType="slide" presentationStyle="fullScreen" onRequestClose={()=>closeRef.current()}>
  <View style={{flex:1,backgroundColor:t.bg,paddingTop:ins.top}}>
   {loaded.e||!loaded.d?<><View style={[s.row,{paddingHorizontal:16,minHeight:48}]}><Btn small kind="text" label="Back" onPress={onClose}/><Text style={[s.title,s.g]}>Product editor</Text></View><View style={{padding:16}}>{loaded.e?<ErrBox e={loaded.e} retry={loaded.reload}/>:<Loading/>}</View></>:<DraftForm key={loaded.d.id+':'+loaded.d.revision} initial={loaded.d} refresh={loaded.reload} canRefresh={canRefresh} section={section} setSection={setSection} onClose={onClose} closeRef={closeRef}/>}
  </View>
 </Modal>;
}
function DraftForm({initial:d,refresh,canRefresh,section,setSection,onClose,closeRef}:{initial:Draft;refresh:()=>Promise<void>;canRefresh:boolean;section:string;setSection:(key:string)=>void;onClose:()=>void;closeRef:React.MutableRefObject<()=>void>}){
 const app=useApp(),s=useS(),t=useTheme(),ins=useSafeAreaInsets(),b=app.biz.id;
 const [title,setTitle]=useState(d.title),[description,setDescription]=useState(d.description),[currency,setCurrency]=useState(d.currency??''),
 [price,setPrice]=useState(amount(d.price_minor)),[compare,setCompare]=useState(amount(d.compare_at_minor)),[stock,setStock]=useState(d.stock===null?'':String(d.stock)),
 [category,setCategory]=useState(d.category??''),[categoryId,setCategoryId]=useState<string|null>(d.taxonomy_category_id??null),[market,setMarket]=useState(d.market_id),[weight,setWeight]=useState(d.weight_grams===null?'':String(d.weight_grams)),
 [rights,setRights]=useState(d.rights_confirmed),[skus,setSkus]=useState(d.sku_rows.map(x=>({...x,p:amount(x.price_minor),q:x.stock===null?'':String(x.stock)}))),[visibleCount,setVisibleCount]=useState(8),[variantSearch,setVariantSearch]=useState(''),
 [imagePage,setImagePage]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [variantFilter,setVariantFilter]=useState<VariantDraft>({});
 const initialTiers=(d.quantity_price_tiers??[]).map(tier=>({q:String(tier.minimum_quantity),p:amount(tier.unit_price_minor)}));
 const [tierRows,setTierRows]=useState(initialTiers);
 const initialScope=d.quantity_price_scope??'product',initialMinimum=String(d.quantity_minimum_order??d.quantity_price_tiers?.[0]?.minimum_quantity??1);
 const [quantityScope,setQuantityScope]=useState<GeneralQuantityScope>(initialScope),[quantityMinimum,setQuantityMinimum]=useState(initialMinimum);
 const tierDirty=JSON.stringify(tierRows)!==JSON.stringify(initialTiers)||quantityScope!==initialScope||quantityMinimum!==initialMinimum;
 const refreshOp=useRef<string|null>(null);const lock=useRef(false),editable=['draft','rejected'].includes(d.status),ctx={p_business_id:b,p_draft_id:d.id};
 const taxonomy=useGeneralCategories(null,app.userId);
 const categoryReady=(d.requires_specific_category===false&&!!d.category)||!!d.taxonomy_category_id&&taxonomy.index.byId.get(d.taxonomy_category_id)?.is_leaf===true;
 const markets=useQ(()=>rpc<{id:string;name:string;country_code:string}[]>('wantiss_general_markets',{}),[app.userId]);
 const listingMarkets=d.listing_markets??[];
 const savedSelections=listingMarkets.filter(m=>m.selected).map(m=>m.id);
 const [selections,setSelections]=useState<string[]>(savedSelections);
 const selectedExtras=extrasFor(selections,market);
 const marketsDirty=market!==d.market_id||JSON.stringify(selectedExtras)!==JSON.stringify(extrasFor(savedSelections,d.market_id));
 const canEditMarkets=editable||d.status==='published';
 const [progress,setProgress]=useState('');
 const assets=useQ(async()=>{const r=await invoke<{assets:Asset[]}>('wantiss-general-media',{action:'list',business_id:b,draft_id:d.id});return r.assets;},[b,d.id,d.revision]);
 const [photoOrder,setPhotoOrder]=useState<string[]|null>(null);
 const [moveTarget,setMoveTarget]=useState<{id:string;position:string}|null>(null);
 const savedPhotoIds=(assets.d??[]).map(a=>a.id);
 const order=photoOrder??savedPhotoIds;
 const photoDirty=photoOrder!==null&&JSON.stringify(photoOrder)!==JSON.stringify(savedPhotoIds);
 const orderedAssets=order.flatMap(id=>{const asset=assets.d?.find(a=>a.id===id);return asset?[asset]:[];});
 const canReorder=editable||d.status==='published';
 const source=d.source_facts??{},latest=d.latest_refresh;
 const variantUrls=Array.isArray(source.skus)?source.skus.map(x=>x?.image_url).filter(supplierPreviewUrl):[];
 const plan=photoPlan((Array.isArray(source.gallery)?source.gallery:[]).filter(supplierPreviewUrl),
  (Array.isArray(source.description_images)?source.description_images:[]).filter(supplierPreviewUrl),variantUrls,d.stored_sources??{});
 const gallery=plan.all;
 const issues=listingIssues(d,assets.d?.length??0,d.source_mode==='staged_apify'?plan.missing.length:0);
 const checkingPhotos=assets.l||!!assets.e;
 const dirty=marketsDirty||title!==d.title||description!==d.description||currency!==(d.currency??'')||price!==amount(d.price_minor)||compare!==amount(d.compare_at_minor)||market!==d.market_id||category!==(d.category??'')||categoryId!==(d.taxonomy_category_id??null)||rights!==d.rights_confirmed||stock!==(d.stock===null?'':String(d.stock))||weight!==(d.weight_grams===null?'':String(d.weight_grams))||JSON.stringify(skus)!==JSON.stringify(d.sku_rows.map(x=>({...x,p:amount(x.price_minor),q:x.stock===null?'':String(x.stock)})));
 const run=async(fn:()=>Promise<void>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();}catch(e){setError(human(e));}finally{lock.current=false;setBusy(false);}};
 const save=async()=>{await rpc('wantiss_general_save_product',{...ctx,p_additional_market_ids:market&&marketsDirty?selectedExtras:null,p_revision:d.revision,p_title:title,p_description:description,p_currency:currency||null,p_price_minor:minor(price),p_compare_at_minor:minor(compare),p_stock:count(stock),p_skus:skus.map(({p,q,...x})=>({...x,price_minor:minor(p),stock:count(q)})),p_category:categoryId&&(categoryId!==(d.taxonomy_category_id??null)||category!==(d.category??''))?taxonomyToken(categoryId):category,p_market_id:market,p_weight_grams:count(weight),p_rights_confirmed:rights});await refresh();};
 const saveTiers=()=>run(async()=>{
  const tiers=tierRows.map(row=>({minimum_quantity:count(row.q),unit_price_minor:minor(row.p)}));
  if(tiers.some((row,i)=>row.minimum_quantity==null||row.minimum_quantity<1||row.minimum_quantity>10000||row.unit_price_minor==null||row.unit_price_minor<1||
   (i>0&&(row.minimum_quantity<=(tiers[i-1].minimum_quantity??0)||row.unit_price_minor>(tiers[i-1].unit_price_minor??0)))))throw new Error('Enter increasing quantities and non-increasing positive unit prices.');
  const minimum=count(quantityMinimum);
  if(minimum==null||minimum<1||minimum>10000||tiers.length>0&&tiers[0].minimum_quantity!==minimum)throw new Error('Set a minimum from 1 to 10,000; the first price tier must equal it.');
  await rpc('wantiss_general_set_quantity_pricing',{...ctx,p_revision:d.revision,p_scope:quantityScope,p_minimum:minimum,p_tiers:tiers});
  await refresh();app.toast('Quantity prices saved.');
 });
 const saveMarkets=()=>run(async()=>{
  await rpc('wantiss_general_set_listing_markets',{...ctx,p_revision:d.revision,p_market_ids:selectedExtras});
  await refresh();app.toast('Selling markets saved.');
 });
 const canUploadPhotos=d.photo_upload_enabled??d.publication_enabled;
 const upload=(url?:string)=>run(async()=>{
  if(!d.rights_confirmed||!canUploadPhotos)throw new Error('RIGHTS');
  let payload:Record<string,unknown>={action:'upload',business_id:b,draft_id:d.id,operation_key:uuid()};
  if(url)payload.source_url=url;
  else {
   const picked=await ImagePicker.launchImageLibraryAsync({mediaTypes:['images'],quality:1,allowsMultipleSelection:false});
   if(picked.canceled)return;
   const a=picked.assets[0],context=ImageManipulator.manipulate(a.uri);
   if(Math.max(a.width,a.height)>1800)context.resize(a.width>=a.height?{width:1800}:{height:1800});
   const image=await context.renderAsync();const result=await image.saveAsync({format:SaveFormat.JPEG,compress:0.85,base64:true});
   if(!result.base64)throw new Error('IMAGE');
   payload.jpeg_base64=result.base64;
  }
  await invoke('wantiss-general-media',payload);await refresh();
 });
 const recover=()=>run(async()=>{
  if(!d.rights_confirmed||!editable||!canUploadPhotos||dirty||photoDirty||checkingPhotos)return;
  const refs=plan.usable.slice(0,Math.max(0,48-savedPhotoIds.length));
  const ids=new Set(savedPhotoIds);
  let failed=0;
  for(const [index,url] of refs.entries()){
   setProgress('Saving supplier photo '+(index+1)+' of '+refs.length);
   const payload={action:'upload',business_id:b,draft_id:d.id,operation_key:uuid(),source_url:url};
   for(let attempt=0;attempt<2;attempt++){
    try{
     const saved=await invoke<{id:string;state:string}>('wantiss-general-media',payload);
     if(saved.state!=='ready'||!saved.id)throw Error('UPLOAD_FAILED');
     ids.add(saved.id);break;
    }catch{
     if(attempt===1)failed++;
     else await new Promise(resolve=>setTimeout(resolve,800));
    }
   }
  }
  setProgress('');
  app.toast('Saved '+(ids.size-savedPhotoIds.length)+' photos. '+failed+' failed. Check the updated gallery.');
  await refresh();
 });
 const movePhoto=(from:number,to:number)=>{setPhotoOrder(moveGeneralPhoto(order,from,to));setMoveTarget(null);};
 const savePhotoOrder=()=>run(async()=>{
  await rpc('wantiss_general_order_media',{...ctx,p_revision:d.revision,p_media_ids:order});
  setPhotoOrder(null);setMoveTarget(null);await refresh();app.toast('Photo order saved.');
 });
 const downloadPhoto=(asset:Asset)=>run(async()=>{
  try{
   const saved=await downloadGeneralPhoto(async()=>{
    const {assets:fresh}=await invoke<{assets:Asset[]}>('wantiss-general-media',{action:'list',business_id:b,draft_id:d.id});
    const url=fresh.find(a=>a.id===asset.id)?.url;
    if(!url)throw new Error('PHOTO_DOWNLOAD_UNAVAILABLE');
    return url;
   },asset.id);
   if(saved)app.toast(Platform.OS==='web'?'Photo download started.':'Photo downloaded.');
  }catch{setError('Could not download this photo. Choose a writable folder or try again.');}
 });
 const removePhoto=(asset:Asset)=>run(async()=>{
  await rpc('wantiss_general_remove_media',{...ctx,p_media_id:asset.id,p_revision:d.revision});
  await refresh();
 });
 const choose=(v:string,label:string,onPress:()=>void,checked:boolean)=> <Pressable key={v} disabled={!editable||busy} accessibilityRole="radio" accessibilityState={{checked}} onPress={onPress} style={{backgroundColor:checked?t.soft:t.chip,borderRadius:8,paddingHorizontal:12,minHeight:36,justifyContent:'center'}}><Text style={{color:checked?t.blue:t.ink}}>{label}</Text></Pressable>;
 const editSku=(i:number,p:Partial<(typeof skus)[number]>)=>setSkus(old=>old.map((x,j)=>i===j?{...x,...p}:x));
 const merchantSkus=skus.map(sku=>{
  const sourceSku=Array.isArray(source.skus)?source.skus.find(row=>row.source_sku_id===sku.source_sku_id&&sku.source_sku_id):null;
  return {...sku,option_values:sku.option_values??sourceSku?.option_values};
 });
 const publishedSkus=(d.published_skus??[]).map(sku=>{
  const matches=merchantSkus.filter(row=>row.name===sku.name);
  return {...sku,option_values:matches.length===1?matches[0].option_values:null};
 });
 const filteredVariantIds=new Set(merchantVariantMatches(merchantSkus,variantFilter).map(row=>row.id));
 const matchingSkus=skus.map((sku,i)=>({sku,i})).filter(({sku})=>variantSearch.trim()?sku.name.toLowerCase().includes(variantSearch.trim().toLowerCase()):filteredVariantIds.has(sku.id));
 const bodyRef=useRef<ScrollView>(null);
 useEffect(()=>{bodyRef.current?.scrollTo({y:0,animated:false});},[section]);
 const close=useCallback(()=>{if(lock.current)return;if(!dirty&&!photoDirty&&!tierDirty){onClose();return;}Alert.alert('Unsaved changes','Leave without saving your changes?',[{text:'Keep editing',style:'cancel'},{text:'Discard',style:'destructive',onPress:onClose}]);},[dirty,photoDirty,tierDirty,onClose]);
 useEffect(()=>{closeRef.current=close;return()=>{closeRef.current=onClose;};},[close,onClose,closeRef]);
 const sections=[{k:'details',l:'Details'},{k:'pricing',l:'Pricing & stock'},{k:'variants',l:`Variants (${skus.length})`},{k:'photos',l:'Photos'},...(d.platform?[{k:'supplier',l:'Supplier'}]:[]),{k:'review',l:'Review'}];
 const activeSection=sections.some(x=>x.k===section)?section:'details';
 return <KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==='ios'?'padding':undefined}>
 <View style={[s.row,{paddingHorizontal:12,minHeight:48}]}>
  <Pressable accessibilityRole="button" accessibilityLabel="Back to products" disabled={busy} onPress={close} style={{width:44,height:44,alignItems:'center',justifyContent:'center'}}><Icon name="chevron-left" size={24} color={t.blue}/></Pressable>
  <View style={s.g}><Text style={s.title} numberOfLines={1}>{d.title||'New product'}</Text><Text style={s.sub}>{dirty||photoDirty||tierDirty?'Unsaved changes':d.status.replaceAll('_',' ')}</Text></View>
 </View>
 <MerchantTabs items={sections} value={activeSection} onChange={setSection} disabled={busy||photoDirty||tierDirty}/>
 <ScrollView ref={bodyRef} style={{flex:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,paddingTop:12,gap:10,paddingBottom:24}}>
 {activeSection==='details'?<>
  <Field label="Product title" value={title} onChangeText={setTitle} editable={editable&&!busy} multiline maxLength={4096}/>
  <Field label="Description" value={description} onChangeText={setDescription} editable={editable&&!busy} multiline maxLength={30000} style={{height:100,textAlignVertical:'top'}}/>
  <GeneralCategoryPicker ownerId={app.userId} data={taxonomy} value={categoryId} legacyLabel={category} editable={editable&&!busy} onChange={node=>{setCategoryId(node.id);setCategory(node.name_en);}}/>
  <Text style={s.label}>Selling markets</Text>
  <Text style={s.mut}>Choose a primary country and tick additional countries. All selections share the same inventory. Save to apply.</Text>
  {markets.e?<ErrBox e={markets.e} retry={markets.reload}/>:markets.l?<Loading n={1} h={36}/>:markets.d?.map(m=>{
   const info=listingMarkets.find(row=>row.id===m.id);
   const primary=market===m.id,checked=primary||selections.includes(m.id);
   const disabled=busy||!canEditMarkets||primary||(!editable&&!checked&&info?.publication_enabled===false);
   return <View key={m.id} style={[s.row,{minHeight:48}]}>
    <Pressable style={[s.g,s.row,{minHeight:44}]} accessibilityRole="checkbox" accessibilityState={{checked,disabled}} disabled={disabled}
     onPress={()=>{if(!market)setMarket(m.id);setSelections(old=>checked?old.filter(id=>id!==m.id):[...old,m.id]);}}>
     <Icon name={checked?'checkbox-marked-outline':'checkbox-blank-outline'} color={checked?t.blue:t.mute}/>
     <View style={s.g}><Text style={s.rt}>{m.name}</Text>
      {info&&!info.publication_enabled?<Text style={s.mut}>Publication access required</Text>:null}
      {checked&&info&&!info.delivery_configured?<Text style={s.mut}>Delivery not configured</Text>:null}
     </View>
    </Pressable>
    {primary?<Text style={s.mut}>Primary</Text>:editable?
     <Btn small kind="text" label="Make primary" disabled={busy} onPress={()=>{setSelections(old=>[...new Set([...old,...(market?[market]:[]),m.id])]);setMarket(m.id);}}/>:null}
   </View>;
  })}
  {!editable&&marketsDirty?<Btn label="Save selling markets" disabled={busy} onPress={saveMarkets}/>:null}
  <Field label="Package weight (grams, optional)" value={weight} onChangeText={setWeight} keyboardType="number-pad" editable={editable&&!busy}/>
  <Pressable accessibilityRole="checkbox" accessibilityState={{checked:rights}} disabled={!editable||busy} onPress={()=>setRights(v=>!v)} style={[s.row,{minHeight:44}]}><Icon name={rights?'checkbox-marked-outline':'checkbox-blank-outline'} color={rights?t.blue:t.mute}/><Text style={[s.rt,s.g]}>I have permission to use these photos and descriptions.</Text></Pressable>
 </>:null}
 {activeSection==='pricing'?<>
  <Text style={s.label}>Retail currency</Text><View style={[s.row,{flexWrap:'wrap',gap:6}]}>{currencies.map(c=>choose(c,c,()=>setCurrency(c),currency===c))}</View>
  <View style={s.row}><View style={s.g}><Field label="Selling price" value={price} onChangeText={setPrice} keyboardType="decimal-pad" editable={editable&&!busy}/></View><View style={s.g}><Field label="Original price (optional)" value={compare} onChangeText={setCompare} keyboardType="decimal-pad" editable={editable&&!busy}/></View></View>
  <View style={s.row}><Text style={[s.title,s.g]}>Wholesale pricing</Text>{editable?<Btn small kind="text" label="+ Add tier" disabled={busy||dirty||tierRows.length>=16} onPress={()=>setTierRows(rows=>[...rows,{q:rows.length?'':quantityMinimum,p:rows.length?'':price}])}/>:null}</View>
  <Field label="Minimum order quantity" value={quantityMinimum} keyboardType="number-pad" editable={editable&&!busy} onChangeText={(q:string)=>{setQuantityMinimum(q);setTierRows(rows=>rows.map((row,i)=>i===0?{...row,q}:row));}}/>
  <Text style={s.label}>Order minimum applies to</Text><View style={[s.row,{flexWrap:'wrap',gap:6}]}>{choose('product','Mix any variants',()=>setQuantityScope('product'),quantityScope==='product')}{choose('sku','Same variant only',()=>setQuantityScope('sku'),quantityScope==='sku')}</View>
  <Text style={s.mut}>{quantityScope==='product'?'Mix colors and sizes to reach the minimum.':'Each color and size must qualify separately.'} First tier = base unit price.</Text>
  {tierRows.length?<View style={[s.row,{gap:6}]}><Text style={[s.label,s.g]}>From (pieces)</Text><Text style={[s.label,s.g]}>Unit price {currency}</Text><View style={{width:54}}/></View>:null}
  {tierRows.map((row,i)=><View key={i} style={[s.row,{gap:6}]}><View style={s.g}><Field accessibilityLabel="Minimum pieces" value={row.q} keyboardType="number-pad" editable={editable&&!busy&&i>0} onChangeText={(q:string)=>setTierRows(rows=>rows.map((x,j)=>i===j?{...x,q}:x))}/></View><View style={s.g}><Field accessibilityLabel="Unit price" value={row.p} keyboardType="decimal-pad" editable={editable&&!busy} onChangeText={(p:string)=>setTierRows(rows=>rows.map((x,j)=>i===j?{...x,p}:x))}/></View>{editable?<Btn small kind="text" label="Remove" disabled={busy} onPress={()=>setTierRows(rows=>rows.filter((_,j)=>j!==i).map((row,j)=>j===0?{...row,q:quantityMinimum}:row))}/>:null}</View>)}
  {tierDirty?<View style={s.row}><Btn small kind="soft" label="Discard" disabled={busy} onPress={()=>{setTierRows(initialTiers);setQuantityMinimum(initialMinimum);setQuantityScope(initialScope);}}/><Btn small label="Save quantity pricing" disabled={busy||dirty||photoDirty} onPress={saveTiers}/></View>:null}
  {!skus.length?<Field label="Available stock" value={stock} onChangeText={setStock} keyboardType="number-pad" editable={editable&&!busy}/>:<Row title="Inventory by variant" sub={`${skus.length} variants`} onPress={()=>setSection('variants')} right={<Icon name="chevron-right" color={t.mute}/>}/>}
 </>:null}
 {activeSection==='variants'?<>
  <View style={s.row}><Text style={[s.title,s.g]}>{skus.length} variants</Text>{editable?<Btn small kind="text" label="+ Add variant" disabled={busy} onPress={()=>{setSkus(v=>[...v,{id:uuid(),name:'',price_minor:null,stock:null,p:'',q:''}]);setVariantSearch('');setVariantFilter({});setVisibleCount(Math.max(visibleCount,skus.length+1));}}/>:null}</View>
  {editable&&skus.length?<View style={s.row}><Text style={[s.mut,s.g]}>Use labeled options (Color: Black; Size: M) to group the same item.</Text><Btn small kind="text" label="Apply selling price" disabled={busy} onPress={()=>setSkus(v=>v.map(x=>({...x,p:price})))}/></View>:null}
  {new Set(merchantSkus.map(row=>row.name.trim().toLowerCase())).size<merchantSkus.length?<Text style={{fontSize:12,color:t.bad}}>Repeated variant names need verified distinguishing options before restocking or publishing. Do not guess or combine stock.</Text>:null}
  <GeneralMerchantVariantFilter rows={merchantSkus} value={variantFilter} onChange={next=>{setVariantFilter(next);setVariantSearch('');setVisibleCount(8);}}/>
  {skus.length>8?<Field value={variantSearch} onChangeText={setVariantSearch} placeholder="Find a color, size or variant" accessibilityLabel="Find a variant"/>:null}
  {skus.length?<View style={[s.row,{gap:6}]}><Text style={[s.label,{flex:1.5,marginTop:0}]}>Variant</Text><Text style={[s.label,{flex:1,marginTop:0}]}>Price{currency?' · '+currency:''}</Text><Text style={[s.label,{flex:0.7,marginTop:0}]}>Stock</Text>{editable?<View style={{width:32}}/>:null}</View>:<Text style={s.mut}>Add variants only if this product has different options.</Text>}
  {matchingSkus.slice(0,visibleCount).map(({sku:x,i})=>{const src=Array.isArray(source.skus)?source.skus.find(y=>y.source_sku_id===x.source_sku_id):null;return <View key={x.id} style={{gap:4}}>
   <View style={[s.row,{gap:6}]}>
    <TextInput style={[s.fld,{flex:1.5,minWidth:0,paddingHorizontal:8}]} accessibilityLabel={`Variant ${i+1} name`} placeholder="Color: Black; Size: M" placeholderTextColor={t.mute} value={x.name} onChangeText={v=>editSku(i,{name:v})} editable={editable&&!busy}/>
    <TextInput style={[s.fld,{flex:1,minWidth:0,paddingHorizontal:8}]} accessibilityLabel={`Variant ${i+1} price`} placeholder="0.00" placeholderTextColor={t.mute} value={x.p} onChangeText={v=>editSku(i,{p:v})} keyboardType="decimal-pad" editable={editable&&!busy}/>
    <TextInput style={[s.fld,{flex:0.7,minWidth:0,paddingHorizontal:8}]} accessibilityLabel={`Variant ${i+1} stock`} placeholder="0" placeholderTextColor={t.mute} value={x.q} onChangeText={v=>editSku(i,{q:v})} keyboardType="number-pad" editable={editable&&!busy}/>
    {editable?<Pressable accessibilityRole="button" accessibilityLabel={`Remove variant ${i+1}`} disabled={busy} onPress={()=>setSkus(v=>v.filter(y=>y.id!==x.id))} style={{width:32,minHeight:44,alignItems:'center',justifyContent:'center'}}><Icon name="close" color={t.mute}/></Pressable>:null}
   </View>
   {src?<Text style={s.sub}>Supplier CNY {String(src.price_cny??src.original_price_cny??'Unknown')} · Supplier stock {String(src.stock??'Unknown')}</Text>:null}
  </View>;})}
  {skus.length>0&&!matchingSkus.length&&variantSearch.trim()?<Text style={s.mut}>No matching variants.</Text>:null}
  {matchingSkus.length>visibleCount?<Btn small kind="text" label={`Show more variants (${matchingSkus.length-visibleCount})`} disabled={busy} onPress={()=>setVisibleCount(v=>v+8)}/>:null}
  {visibleCount>8&&matchingSkus.length>8?<Btn small kind="text" label="Show fewer" disabled={busy} onPress={()=>setVisibleCount(8)}/>:null}
 </>:null}
 {activeSection==='photos'?<>
  <View style={s.row}><Text style={[s.title,s.g]}>Photos ({assets.d?.length??0}/48)</Text>{editable?<Btn small kind="text" label="Upload photo" disabled={busy||dirty||photoDirty||!d.rights_confirmed||!canUploadPhotos||(assets.d?.length??0)>=48} onPress={()=>upload()}/>:null}</View>
  {assets.e?<><Text style={s.mut}>Private photo service unavailable. Your saved listing is unchanged.</Text><Btn small kind="soft" label="Refresh photos" disabled={busy||photoDirty} onPress={assets.reload}/></>:null}
  {assets.l&&!assets.d?<Loading n={3} h={72}/>:null}
  {assets.d?.length===0?<Text style={s.mut}>No photos are attached to this listing yet.</Text>:null}
  {orderedAssets.length>0?<Text style={s.mut}>The first photo is the customer-facing cover. Download saved photos or change their display order.</Text>:null}
  {photoDirty?<View style={[s.row,{flexWrap:'wrap'}]}><Btn small kind="soft" label="Discard order" disabled={busy} onPress={()=>{setPhotoOrder(null);setMoveTarget(null);}}/><Btn small label="Save photo order" disabled={busy||dirty||assets.l||!!assets.e} onPress={savePhotoOrder}/></View>:null}
  {orderedAssets.map((a,i)=><View key={a.id} style={[s.div,{paddingVertical:8,gap:5}]}>
   <View style={[s.row,{gap:10}]}>
    {a.url?<Image accessibilityLabel={i===0?'Cover photo':'Photo '+(i+1)} source={{uri:a.url}} style={{width:76,height:76,borderRadius:8}} resizeMode="cover"/>:<View style={{width:76,height:76,backgroundColor:t.chip,borderRadius:8,justifyContent:'center',alignItems:'center'}}><Icon name="image-off-outline" color={t.mute}/></View>}
    <View style={[s.g,{gap:3}]}><Text style={s.rt}>{i===0?'Cover photo':'Photo '+(i+1)}</Text><Text style={s.sub}>{a.width} × {a.height}</Text>
     <View style={[s.row,{flexWrap:'wrap',gap:2}]}><Btn small kind="text" label="Download" disabled={busy||!d.rights_confirmed} onPress={()=>downloadPhoto(a)}/>
      {editable?<Btn small kind="text" label="Remove" disabled={busy||dirty||photoDirty||assets.l||!!assets.e} onPress={()=>removePhoto(a)}/>:null}</View>
    </View>
   </View>
   {canReorder&&order.length>1?<View style={[s.row,{flexWrap:'wrap',gap:3}]}>
    <Btn small kind="soft" label="↑ Up" disabled={busy||dirty||assets.l||!!assets.e||i===0} onPress={()=>movePhoto(i,i-1)}/>
    <Btn small kind="soft" label="↓ Down" disabled={busy||dirty||assets.l||!!assets.e||i===order.length-1} onPress={()=>movePhoto(i,i+1)}/>
    <Btn small kind="text" label="Make cover" disabled={busy||dirty||assets.l||!!assets.e||i===0} onPress={()=>movePhoto(i,0)}/>
    <Btn small kind="text" label="Move to…" disabled={busy||dirty||assets.l||!!assets.e} onPress={()=>setMoveTarget({id:a.id,position:String(i+1)})}/>
   </View>:null}
   {moveTarget?.id===a.id?<View style={[s.row,{gap:5}]}>
    <TextInput accessibilityLabel={'New position for photo '+(i+1)} keyboardType="number-pad" style={[s.fld,{flex:1}]} value={moveTarget.position} maxLength={2} onChangeText={position=>setMoveTarget({id:a.id,position})}/>
    <Btn small kind="text" label="Cancel" onPress={()=>setMoveTarget(null)}/>
    <Btn small label="Move" disabled={busy||!/^\d+$/.test(moveTarget.position)||Number(moveTarget.position)<1||Number(moveTarget.position)>order.length} onPress={()=>movePhoto(i,Number(moveTarget.position)-1)}/>
   </View>:null}
  </View>)}
  {photoDirty?<Btn label="Save photo order" disabled={busy||dirty||assets.l||!!assets.e} onPress={savePhotoOrder}/>:null}
  {editable?<>{d.rights_confirmed&&!canUploadPhotos?<Text style={s.mut}>Photo uploads are unavailable for this workspace and market.</Text>:null}<Text style={s.mut}>{d.rights_confirmed?'Save any edits before adding, ordering, or removing photos.':'Save the selling market and rights confirmation before adding photos.'}</Text>
   {gallery.length?<Text style={s.mut}>Supplier previews ({gallery.length}). {plan.missing.length} variant images missing. {plan.skipped} unsupported images or short fragments skipped.</Text>:null}
   {progress?<Text accessibilityRole="alert" style={s.mut}>{progress}</Text>:null}
   {plan.usable.length?<Btn label={'Save missing supplier photos ('+plan.usable.length+')'} disabled={busy||dirty||photoDirty||checkingPhotos||!d.rights_confirmed||!canUploadPhotos||savedPhotoIds.length>=48} onPress={recover}/>:null}
   {gallery.slice(imagePage*8,imagePage*8+8).map((url,i)=>{
    const label='Supplier photo '+(imagePage*8+i+1);
    const jpeg=/\.(?:jpe?g|webp)(?:_[a-z0-9_.-]+)?$/i.test(new URL(url).pathname);
    return <View key={url} style={[s.row,s.div,{paddingVertical:8}]}>
     <Image accessibilityLabel={label} source={{uri:url}} style={{width:64,height:64,borderRadius:8}} resizeMode="contain"/>
     {d.stored_sources?.[url]?<Text style={s.mut}>Saved</Text>:jpeg?<Btn small kind="text" label={'Save '+label.toLowerCase()} disabled={busy||dirty||photoDirty||!d.rights_confirmed||!canUploadPhotos||(assets.d?.length??0)>=48} onPress={()=>upload(url)}/>:<Text style={s.mut}>Upload this format from your device.</Text>}
    </View>;
   })}
   <View style={s.row}>{imagePage>0?<Btn small kind="soft" label="Previous" onPress={()=>setImagePage(p=>p-1)}/>:null}{(imagePage+1)*8<gallery.length?<Btn small kind="soft" label="Next" onPress={()=>setImagePage(p=>p+1)}/>:null}</View>
  </>:null}

 </>:null}
 {activeSection==='supplier'?<>
  {d.platform?<><Text style={s.mut}>{d.platform} · {d.source_product_id} · supplier prices in CNY, not your retail price</Text><Text style={s.sub}>{String(source.title_original??'')}</Text>
   <Text style={s.mut}>Original supplier price: {String(source.original_price_cny??'Not supplied')} · Current: {String(source.price_cny??source.price_min_cny??'Not supplied')}{source.price_max_cny?' – '+String(source.price_max_cny):''} CNY</Text>
   <Text style={s.mut}>Minimum order: {String(source.minimum_order??'Unknown')} · Source stock: {String(source.stock??'Unknown')}{source.stock_capped?' (capped)':''}</Text>
   {Array.isArray(source.skus)&&source.skus.length?<Text style={s.mut}>{source.skus.length} supplier variants. Set the sizes, colors and quantities you can sell in Variants.</Text>:null}
   {Array.isArray(source.warnings)?<Text style={s.mut}>{source.warnings.map(x=>String(x).replaceAll('_',' ')).join(' · ')}</Text>:null}
   {source.attributes?<Text style={s.mut}>Supplier attributes: {JSON.stringify(source.attributes).slice(0,2000)}</Text>:null}
   {Array.isArray(source.tiers)&&source.tiers.length?<Text style={s.mut}>Supplier quantity tiers: {JSON.stringify(source.tiers).slice(0,2000)}</Text>:null}</>:null}
  {d.platform&&d.job_id&&canRefresh?<Btn kind="soft" label="Refresh supplier facts" disabled={busy} onPress={()=>run(async()=>{refreshOp.current??=uuid();await rpc('wantiss_import_start_refresh',{...ctx,p_operation_key:refreshOp.current});refreshOp.current=null;app.toast('Refresh queued. Check import jobs, then reopen this product.');})}/>:null}
  {latest?<><Text style={s.rt}>Latest supplier refresh · {new Date(latest.fetched_at).toLocaleString()}</Text><Text style={s.mut}>CNY {String(latest.source_facts.original_price_cny??latest.source_facts.price_cny??latest.source_facts.price_min_cny??'Unknown')} · Stock {String(latest.source_facts.stock??'Unknown')}</Text><Text style={s.mut}>{String(latest.source_facts.description_original??'No supplier description provided')}</Text><Text style={s.mut}>Your retail prices, variants, description and saved photos have not changed.</Text></>:null}

 </>:null}
 {activeSection==='review'?<>
  <View style={s.row}><Text style={[s.title,s.g]}>Listing status</Text><Pill tone={d.status==='published'?'good':d.status==='rejected'?'bad':'mute'}>{d.status.replaceAll('_',' ')}</Pill></View>
  {d.review_reason?<Text style={s.mut}>{d.review_reason}</Text>:null}
  <Row title="Product details" sub={title||'Title not entered'} titleLines={1} onPress={()=>setSection('details')} right={<Icon name="chevron-right" color={t.mute}/>}/>
  <Row title="Retail pricing" sub={currency&&price?currency+' '+price:'Not entered'} onPress={()=>setSection('pricing')} right={<Icon name="chevron-right" color={t.mute}/>}/>
  <Row title="Variants" sub={String(skus.length)} onPress={()=>setSection('variants')} right={<Icon name="chevron-right" color={t.mute}/>}/>
  <Row title="Photos" sub={assets.e?'Unavailable':String(assets.d?.length??0)} onPress={()=>setSection('photos')} right={<Icon name="chevron-right" color={t.mute}/>}/>
  <Row title="Selling markets" sub={listingMarkets.filter(m=>m.selected).map(m=>m.name).join(', ')||'Choose in Details'} onPress={()=>setSection('details')} right={<Icon name="chevron-right" color={t.mute}/>}/>
  {d.status!=='published'&&!dirty?<>{checkingPhotos?<Text style={s.mut}>{assets.e?'Open Photos to retry loading the gallery.':'Checking stored photos…'}</Text>:issues.map(msg=><Text key={msg} style={{color:t.bad}}>{msg}</Text>)}</>:null}
  {d.status==='rejected'?<Text style={s.mut}>Address the review feedback and save the draft before resubmitting.</Text>:null}
  {dirty?<Text style={s.mut}>Save your changes before submitting or publishing.</Text>:null}
 {editable&&!categoryReady?<Text style={s.mut}>Choose and save a specific category in Details before submitting or publishing.</Text>:null}
 {editable&&!d.merchant_direct_publication?<Btn label="Submit saved product for review" disabled={busy||dirty||!categoryReady||checkingPhotos||issues.length>0} onPress={()=>run(async()=>{await rpc('wantiss_general_submit_product',{...ctx,p_revision:d.revision});await refresh();})}/>:null}
 {d.status==='approved'||(d.merchant_direct_publication&&['draft','submitted'].includes(d.status))?<View style={s.card}>
  {d.publication_enabled?<Btn label="Publish General product" disabled={busy||dirty||checkingPhotos||issues.length>0||(editable&&!categoryReady)} onPress={()=>run(async()=>{await rpc('wantiss_general_publish',{...ctx,p_revision:d.revision});await refresh();})}/>:<Text style={s.mut}>Publication is unavailable for this workspace and market.</Text>}
  {d.status==='approved'?<Btn kind="soft" label="Return to draft" disabled={busy} onPress={()=>run(async()=>{await rpc('wantiss_general_reopen_approved',{...ctx,p_revision:d.revision});await refresh();})}/>:null}
 </View>:null}
 {d.status==='published'&&d.product_id?<><GeneralVariantPhotos productId={d.product_id} marketId={d.market_id} skus={publishedSkus} assets={assets.d??[]}/><GeneralProductControls productId={d.product_id} currency={d.currency??'USD'} skus={publishedSkus}/></>:null}
 {['published','withdrawn'].includes(d.status)?<Btn kind="soft" label="Edit and republish product" disabled={busy} onPress={()=>run(async()=>{await rpc('wantiss_general_reopen_published',{...ctx,p_revision:d.revision});await refresh();})}/>:null}
 {d.status==='published'&&d.product_id?<Btn kind="danger" label="Withdraw product" disabled={busy} onPress={()=>run(async()=>{await rpc('wantiss_general_withdraw',{p_business_id:b,p_product_id:d.product_id});await refresh();})}/>:null}

 </>:null}
 </ScrollView>
 <View style={{paddingHorizontal:16,paddingTop:10,paddingBottom:Math.max(ins.bottom,12),borderTopWidth:StyleSheet.hairlineWidth,borderColor:t.line,gap:6}}>
  {error?<Text accessibilityRole="alert" style={{color:t.bad,fontSize:12}}>{error}</Text>:null}
  <View style={s.row}>{editable?<Btn label="Save draft" kind={activeSection==='review'?'primary':'soft'} disabled={busy||photoDirty||tierDirty||!title.trim()} busy={busy} onPress={()=>run(save)} style={{flex:1}}/>:null}
  {activeSection!=='review'?<Btn label="Review listing" disabled={busy||photoDirty||tierDirty} onPress={()=>setSection('review')} style={{flex:1}}/>:activeSection==='review'&&!editable?<Btn label="Back to products" kind="soft" disabled={busy} onPress={close} style={{flex:1}}/>:null}</View>
 </View>
 </KeyboardAvoidingView>;
}

function GeneralVariantPhotos({productId,marketId,skus,assets}:{productId:string;marketId:string|null;skus:{id:string;name:string;active:boolean}[];assets:Asset[]}){
 const s=useS(),t=useTheme();
 const [open,setOpen]=useState(false),[selected,setSelected]=useState<string>(),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const [variantFilter,setVariantFilter]=useState<VariantDraft>({});
 const visibleSkus=merchantVariantMatches(skus.filter(sku=>sku.active),variantFilter);
 const photos=useQ(()=>open?readGeneralVariantPhotos(marketId,productId):Promise.resolve([]),[open,marketId,productId]);
 const set=async(id:string|null)=>{
  if(!selected||busy)return;
  setBusy(true);setError('');
  try{await setGeneralVariantPhoto(productId,selected,id);await photos.reload();}catch{setError('Could not link this photo. Select a published gallery image.');}finally{setBusy(false);}
 };
 const linked=photos.d?.find(row=>row.sku_id===selected)?.media_id;
 return <View style={{gap:8,paddingVertical:8}}>
  <Row title="Variant photographs" sub="Link a published photo to each variant" onPress={()=>setOpen(v=>!v)} right={<Icon name={open?'chevron-up':'chevron-down'} size={18} color={t.mute}/>}/>
  {open?<>{photos.e?<ErrBox e={photos.e} retry={photos.reload}/>:null}
   <GeneralMerchantVariantFilter rows={skus.filter(sku=>sku.active)} value={variantFilter} onChange={next=>{setVariantFilter(next);setSelected(undefined);}}/>
   <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{visibleSkus.map(sku=><Pressable key={sku.id} onPress={()=>setSelected(sku.id)} accessibilityRole="radio" accessibilityState={{checked:selected===sku.id}} style={{padding:10,borderRadius:8,backgroundColor:selected===sku.id?t.soft:t.chip}}><Text style={{color:selected===sku.id?t.blue:t.ink}}>{sku.name}{photos.d?.some(row=>row.sku_id===sku.id)?' ✓':''}</Text></Pressable>)}</View>
   {selected?<><View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}>{assets.filter(a=>a.url).map(a=><Pressable key={a.id} disabled={busy} accessibilityRole="radio" accessibilityLabel="Select variant photo" accessibilityState={{checked:linked===a.id}} onPress={()=>void set(a.id)} style={{padding:3,borderWidth:linked===a.id?1:0,borderColor:t.blue,borderRadius:8}}><Image source={{uri:a.url!}} style={{width:68,height:68,borderRadius:6}}/></Pressable>)}</View><Btn small kind="text" label="Use product gallery instead" disabled={busy||!linked} onPress={()=>void set(null)}/></>:null}
   {error?<Text style={s.mut} accessibilityRole="alert">{error}</Text>:null}
  </>:null}</View>;
}
