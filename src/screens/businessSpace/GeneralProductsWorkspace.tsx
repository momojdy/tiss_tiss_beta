import React, {useEffect, useRef, useState} from 'react';
import {Image, Pressable, Text, View} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import {ImageManipulator,SaveFormat} from 'expo-image-manipulator';
import {supabase} from '../../lib/supabase';
import {Btn,ErrBox,Field,Loading,Section,Row,rpc,useApp,useQ,useS,useTheme} from './BusinessSpaceShared';
import {GeneralProductControls} from './GeneralCommerceWorkspace';
import {parseSupplierLink,type Source} from './generalImportLinks';
type Access={capability_enabled:boolean;platforms:string[];quota:{imports_remaining:number;refreshes_remaining:number}|null};
type Job={refresh_draft_id?:string|null;id:string;platform:string;source_product_id:string;state:string;error_code:string|null};
type Summary={id:string;title:string;status:string;revision:number;platform:string|null;job_id:string|null};
type Sku={id:string;name:string;source_sku_id?:string|null;price_minor:number|null;stock:number|null};
type Draft=Summary&{description:string;currency:string|null;price_minor:number|null;compare_at_minor:number|null;stock:number|null;sku_rows:Sku[];category:string|null;market_id:string|null;weight_grams:number|null;rights_confirmed:boolean;source_facts:Record<string,unknown>;source_product_id:string|null;publication_enabled?:boolean;merchant_direct_publication?:boolean;photo_upload_enabled?:boolean;product_id?:string|null;review_reason?:string|null;latest_refresh?:{source_facts:Record<string,unknown>;fetched_at:string}|null;published_skus?:{id:string;name:string;stock:number;active:boolean}[]};
type Asset={id:string;url:string|null;width:number;height:number};
const uuid=()=>globalThis.crypto?.randomUUID?.()??'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g,c=>{const n=Math.floor(Math.random()*16);return(c==='x'?n:(n&3)|8).toString(16);});
const activeStates=new Set(['queued','dispatching','running','reconcile']);
const currencies=['USD','HTG','DOP','PHP','CAD'];
const amount=(n:number|null)=>n===null?'':(n/100).toFixed(2);
function minor(s:string){if(!s.trim())return null;if(!/^\d{1,10}(\.\d{1,2})?$/.test(s.trim()))throw new Error('Enter a price with up to two decimals.');const [w,f='']=s.trim().split('.');const n=Number(w)*100+Number(f.padEnd(2,'0'));if(n<1||n>100000000000)throw new Error('Price is outside the allowed range.');return n;}
function count(s:string){if(!s.trim())return null;if(!/^\d{1,9}$/.test(s.trim())||Number(s)>100000000)throw new Error('Enter a valid whole quantity.');return Number(s);}
function human(e:unknown){const m=e&&typeof e==='object'&&'message'in e?String(e.message):String(e);if(m.includes('GENERAL_REVISION_CONFLICT'))return 'This draft changed. Refresh before editing again.';if(m.includes('GENERAL_PRODUCT_INCOMPLETE'))return 'Save the description, retail prices, stock, market, category, rights confirmation and at least one photo before publishing.';if(m.includes('GENERAL_REVIEW_REQUIRED'))return 'Submit this product for review before publishing.';if(m.includes('GENERAL_PUBLICATION_RESTRICTED'))return 'This listing is restricted and cannot be published.';if(m.includes('IMPORT_SOURCE_BUSY'))return 'This supplier product is already being fetched. Try again shortly.';if(m.includes('EXPAND_SHARE_LINK'))return 'Open the supplier link and copy the full product URL.';if(m.includes('IMPORT_QUOTA'))return 'Your allowance is exhausted.';if(m.includes('IMPORT_DISABLED')||m.includes('IMPORT_PAUSED'))return 'Importing is paused.';if(m.includes('GENERAL_PUBLICATION_DISABLED'))return 'Publication is not available yet.';if(m.includes('Enter a ')||m.includes('outside the allowed'))return m;return 'Could not confirm the operation. Refresh before retrying.';}
async function invoke<T>(name:string,body:Record<string,unknown>):Promise<T>{const{data,error}=await supabase.functions.invoke(name,{body});if(error||!data)throw error??new Error('UNAVAILABLE');return data as T;}

export function GeneralProductsWorkspace({access,verified}:{access:Access|null;verified:boolean}){
 const app=useApp(),s=useS(),t=useTheme();
 const b=app.biz.id,[link,setLink]=useState(''),[open,setOpen]=useState<string|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[page,setPage]=useState(0);
 const lock=useRef(false),operation=useRef<{source:string;key:string}|null>(null),manualOp=useRef<string|null>(null);
 const drafts=useQ(()=>rpc<Summary[]>('wantiss_general_list_drafts',{p_business_id:b,p_offset:page*30,p_limit:30}),[b,app.userId,app.tick,page]);
 const jobs=useQ(()=>verified?rpc<Job[]>('wantiss_import_list_jobs',{p_business_id:b,p_offset:0,p_limit:25}):Promise.resolve([]),[b,app.userId,app.tick,verified]);
 const running=(jobs.d??[]).some(j=>activeStates.has(j.state));
 useEffect(()=>{if(!running)return;const timer=setInterval(()=>{void jobs.reload();void drafts.reload();},8000);return()=>clearInterval(timer);},[running,jobs.reload,drafts.reload]);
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
 if(open)return <DraftEditor key={b+open} id={open} canRefresh={!!access?.capability_enabled&&!!access.quota?.refreshes_remaining} onClose={()=>{setOpen(null);void drafts.reload();}}/>;
 return <><Section title="Products"/><View style={[s.card,{gap:10}]}>
  <Btn kind="soft" label="Create product manually" disabled={busy} onPress={create}/>
  {access?.capability_enabled&&!!access.quota?.imports_remaining?<><Field label="Supplier product link" value={link} onChangeText={setLink} autoCapitalize="none" autoCorrect={false} maxLength={4096} multiline placeholder="Paste a Taobao or 1688 product link"/><Btn label="Import product" disabled={busy||!link.trim()} busy={busy} onPress={start}/></>:<Text style={s.mut}>Supplier importing requires approval, an active allowance and an open pilot. Manual products do not require import approval.</Text>}
  {error?<Text accessibilityRole="alert" style={{color:t.bad}}>{error}</Text>:null}
  <Btn small kind="soft" label="Refresh products and import jobs" disabled={busy} onPress={()=>{void drafts.reload();void jobs.reload();}}/>
 </View>
 {jobs.e?<ErrBox e={jobs.e} retry={jobs.reload}/>:null}
 {(jobs.d??[]).filter(j=>j.state!=='ready'||!(drafts.d??[]).some(d=>d.job_id===j.id)).map(j=><View key={j.id} style={s.card}>
  <Text style={s.rt}>{j.platform==='taobao'?'Taobao':'1688'} · {j.source_product_id}</Text><Text style={s.mut}>{j.state==='reconcile'?'Awaiting provider reconciliation':j.state.replaceAll('_',' ')}{j.error_code?' · '+j.error_code.replaceAll('_',' '):''}</Text>
  {activeStates.has(j.state)?<Btn small kind="soft" label="Cancel import" disabled={busy} onPress={()=>run(async()=>{await rpc('wantiss_import_cancel_job',{p_business_id:b,p_job_id:j.id});await jobs.reload();})}/>:null}
 </View>)}
 {drafts.e?<ErrBox e={drafts.e} retry={drafts.reload}/>:drafts.l&&!drafts.d?<Loading/>:(drafts.d??[]).map(d=><Row key={d.id} title={d.title||'Untitled product'} sub={(d.platform??'Manual')+' · '+d.status} onPress={()=>setOpen(d.id)}/>)}
 <View style={s.row}>{page>0?<Btn small kind="soft" label="Previous" onPress={()=>setPage(p=>p-1)}/>:null}{drafts.d?.length===30?<Btn small kind="soft" label="Next" onPress={()=>setPage(p=>p+1)}/>:null}</View>
 </>;
}
function DraftEditor({id,canRefresh,onClose}:{id:string;canRefresh:boolean;onClose:()=>void}){
 const app=useApp(),s=useS(),t=useTheme(),b=app.biz.id;
 const loaded=useQ(()=>rpc<Draft>('wantiss_general_get_draft',{p_business_id:b,p_draft_id:id}),[b,id,app.userId]);
 return <><Section title="Product editor"/><Btn small kind="soft" label="Back to products" onPress={onClose}/>{loaded.e?<ErrBox e={loaded.e} retry={loaded.reload}/>:!loaded.d?<Loading/>:<DraftForm key={loaded.d.id+':'+loaded.d.revision} initial={loaded.d} refresh={loaded.reload} canRefresh={canRefresh}/>}</>;
}
function DraftForm({initial:d,refresh,canRefresh}:{initial:Draft;refresh:()=>Promise<void>;canRefresh:boolean}){
 const app=useApp(),s=useS(),t=useTheme(),b=app.biz.id;
 const [title,setTitle]=useState(d.title),[description,setDescription]=useState(d.description),[currency,setCurrency]=useState(d.currency??''),
 [price,setPrice]=useState(amount(d.price_minor)),[compare,setCompare]=useState(amount(d.compare_at_minor)),[stock,setStock]=useState(d.stock===null?'':String(d.stock)),
 [category,setCategory]=useState(d.category??''),[market,setMarket]=useState(d.market_id),[weight,setWeight]=useState(d.weight_grams===null?'':String(d.weight_grams)),
 [rights,setRights]=useState(d.rights_confirmed),[skus,setSkus]=useState(d.sku_rows.map(x=>({...x,p:amount(x.price_minor),q:x.stock===null?'':String(x.stock)}))),[skuPage,setSkuPage]=useState(0),
 [imagePage,setImagePage]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState('');
 const refreshOp=useRef<string|null>(null);const lock=useRef(false),editable=['draft','rejected'].includes(d.status),ctx={p_business_id:b,p_draft_id:d.id};
 const markets=useQ(()=>rpc<{id:string;name:string;country_code:string}[]>('wantiss_general_markets',{}),[app.userId]);
 const assets=useQ(async()=>{const r=await invoke<{assets:Asset[]}>('wantiss-general-media',{action:'list',business_id:b,draft_id:d.id});return r.assets;},[b,d.id,d.revision]);
 const source=d.source_facts??{},latest=d.latest_refresh,gallery=[...(Array.isArray(source.gallery)?source.gallery:[]),...(Array.isArray(source.description_images)?source.description_images:[])].filter((x):x is string=>typeof x==='string');
 const dirty=title!==d.title||description!==d.description||currency!==(d.currency??'')||price!==amount(d.price_minor)||compare!==amount(d.compare_at_minor)||market!==d.market_id||category!==(d.category??'')||rights!==d.rights_confirmed||stock!==(d.stock===null?'':String(d.stock))||weight!==(d.weight_grams===null?'':String(d.weight_grams))||JSON.stringify(skus)!==JSON.stringify(d.sku_rows.map(x=>({...x,p:amount(x.price_minor),q:x.stock===null?'':String(x.stock)})));
 const run=async(fn:()=>Promise<void>)=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');try{await fn();}catch(e){setError(human(e));}finally{lock.current=false;setBusy(false);}};
 const save=async()=>{await rpc('wantiss_general_save_draft',{...ctx,p_revision:d.revision,p_title:title,p_description:description,p_currency:currency||null,p_price_minor:minor(price),p_compare_at_minor:minor(compare),p_stock:count(stock),p_skus:skus.map(({p,q,...x})=>({...x,price_minor:minor(p),stock:count(q)})),p_category:category,p_market_id:market,p_weight_grams:count(weight),p_rights_confirmed:rights});await refresh();};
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
 const movePhoto=(from:number,to:number)=>run(async()=>{
  const ids=(assets.d??[]).map(asset=>asset.id);
  [ids[from],ids[to]]=[ids[to],ids[from]];
  await rpc('wantiss_general_order_media',{...ctx,p_revision:d.revision,p_media_ids:ids});
  await refresh();
 });
 const removePhoto=(asset:Asset)=>run(async()=>{
  await rpc('wantiss_general_remove_media',{...ctx,p_media_id:asset.id,p_revision:d.revision});
  await refresh();
 });
 const choose=(v:string,label:string,onPress:()=>void,checked:boolean)=> <Pressable key={v} disabled={!editable||busy} accessibilityRole="radio" accessibilityState={{checked}} onPress={onPress} style={{borderWidth:1,borderColor:checked?t.blue:t.line,borderRadius:10,padding:8}}><Text style={{color:checked?t.blue:t.ink}}>{label}</Text></Pressable>;
 const editSku=(i:number,p:Partial<(typeof skus)[number]>)=>setSkus(old=>old.map((x,j)=>i===j?{...x,...p}:x));
 return <><View style={[s.card,{gap:9}]}>
  <Text style={s.rt}>{d.status.replaceAll('_',' ')}</Text>{d.review_reason?<Text style={s.mut}>{d.review_reason}</Text>:null}
  {d.platform?<><Text style={s.mut}>{d.platform} · {d.source_product_id} · supplier prices in CNY, not your retail price</Text><Text style={s.sub}>{String(source.title_original??'')}</Text>
   <Text style={s.mut}>Original supplier price: {String(source.original_price_cny??'Not supplied')} · Current: {String(source.price_cny??source.price_min_cny??'Not supplied')}{source.price_max_cny?' – '+String(source.price_max_cny):''} CNY</Text>
   <Text style={s.mut}>Minimum order: {String(source.minimum_order??'Unknown')} · Source stock: {String(source.stock??'Unknown')}{source.stock_capped?' (capped)':''}</Text>
   {Array.isArray(source.warnings)?<Text style={s.mut}>{source.warnings.map(x=>String(x).replaceAll('_',' ')).join(' · ')}</Text>:null}
   {source.attributes?<Text style={s.mut}>Supplier attributes: {JSON.stringify(source.attributes).slice(0,2000)}</Text>:null}
   {Array.isArray(source.tiers)&&source.tiers.length?<Text style={s.mut}>Supplier quantity tiers: {JSON.stringify(source.tiers).slice(0,2000)}</Text>:null}</>:null}
  {d.platform&&canRefresh?<Btn kind="soft" label="Refresh supplier facts" disabled={busy} onPress={()=>run(async()=>{refreshOp.current??=uuid();await rpc('wantiss_import_start_refresh',{...ctx,p_operation_key:refreshOp.current});refreshOp.current=null;app.toast('Refresh queued. Check import jobs, then reopen this product.');})}/>:null}
  {latest?<><Text style={s.rt}>Latest supplier refresh · {new Date(latest.fetched_at).toLocaleString()}</Text><Text style={s.mut}>CNY {String(latest.source_facts.original_price_cny??latest.source_facts.price_cny??latest.source_facts.price_min_cny??'Unknown')} · Stock {String(latest.source_facts.stock??'Unknown')}</Text><Text style={s.mut}>{String(latest.source_facts.description_original??'No supplier description provided')}</Text><Text style={s.mut}>Your retail prices, variants, description and saved photos have not changed.</Text></>:null}
  <Field label="Title" value={title} onChangeText={setTitle} editable={editable&&!busy} maxLength={4096}/>
  <Field label="Description" value={description} onChangeText={setDescription} editable={editable&&!busy} multiline maxLength={30000} style={{minHeight:110,textAlignVertical:'top'}}/>
  <Text style={s.label}>Retail currency</Text><View style={[s.row,{flexWrap:'wrap'}]}>{currencies.map(c=>choose(c,c,()=>setCurrency(c),currency===c))}</View>
  <Field label="Your selling price" value={price} onChangeText={setPrice} keyboardType="decimal-pad" editable={editable&&!busy}/>
  <Field label="Your original price (optional; before discount)" value={compare} onChangeText={setCompare} keyboardType="decimal-pad" editable={editable&&!busy}/>
  {!skus.length?<Field label="Your available stock" value={stock} onChangeText={setStock} keyboardType="number-pad" editable={editable&&!busy}/>:null}
  <Field label="Category" value={category} onChangeText={setCategory} editable={editable&&!busy} maxLength={160}/>
  <Text style={s.label}>Selling market</Text>{markets.e?<ErrBox e={markets.e} retry={markets.reload}/>:<View style={[s.row,{flexWrap:'wrap'}]}>{(markets.d??[]).map(m=>choose(m.id,m.name,()=>setMarket(m.id),market===m.id))}</View>}
  <Field label="Package weight (grams, optional)" value={weight} onChangeText={setWeight} keyboardType="number-pad" editable={editable&&!busy}/>
  <Pressable accessibilityRole="checkbox" accessibilityState={{checked:rights}} disabled={!editable||busy} onPress={()=>setRights(v=>!v)}><Text style={{color:rights?t.blue:t.mute}}>{rights?'✓':'○'} I have permission to use these photos and descriptions.</Text></Pressable>
  {editable?<Btn label="Save draft" busy={busy} disabled={busy||!title.trim()} onPress={()=>run(save)}/>:null}
 </View>
 <Section title={'Variants ('+skus.length+')'}/>
 <View style={[s.card,{gap:8}]}>
  {editable?<><Btn small kind="soft" label="Add variant" onPress={()=>setSkus(v=>[...v,{id:uuid(),name:'',price_minor:null,stock:null,p:'',q:''}])}/><Btn small kind="soft" label="Use your selling price for all variants" onPress={()=>setSkus(v=>v.map(x=>({...x,p:price})))}/></>:null}
  {skus.slice(skuPage*20,skuPage*20+20).map((x,j)=>{const i=skuPage*20+j;const src=Array.isArray(source.skus)?source.skus.find(y=>y.source_sku_id===x.source_sku_id):null;return <View key={x.id} style={{gap:5,borderBottomWidth:1,borderColor:t.line,paddingBottom:8}}>
   <Field label="Variant name" value={x.name} onChangeText={(v:string)=>editSku(i,{name:v})} editable={editable&&!busy}/>
   {src?<Text style={s.mut}>Supplier CNY {String(src.price_cny??src.original_price_cny??'Unknown')} · Supplier stock {String(src.stock??'Unknown')}</Text>:null}
   <Field label="Your variant price" value={x.p} onChangeText={(v:string)=>editSku(i,{p:v})} keyboardType="decimal-pad" editable={editable&&!busy}/>
   <Field label="Your variant stock" value={x.q} onChangeText={(v:string)=>editSku(i,{q:v})} keyboardType="number-pad" editable={editable&&!busy}/>
   {editable?<Btn small kind="soft" label="Remove variant" onPress={()=>setSkus(v=>v.filter(y=>y.id!==x.id))}/>:null}
  </View>;})}
  <View style={s.row}>{skuPage>0?<Btn small kind="soft" label="Previous" onPress={()=>setSkuPage(p=>p-1)}/>:null}{(skuPage+1)*20<skus.length?<Btn small kind="soft" label="Next" onPress={()=>setSkuPage(p=>p+1)}/>:null}</View>
  {editable&&skus.length?<Btn label="Save variants and details" busy={busy} disabled={busy} onPress={()=>run(save)}/>:null}
 </View>
 <Section title="Photos"/>
 <View style={[s.card,{gap:8}]}>
  {assets.e?<><Text style={s.mut}>Private photo service unavailable. Your saved listing is unchanged.</Text><Btn small kind="soft" label="Refresh photos" onPress={assets.reload}/></>:null}
  {(assets.d??[]).map((a,i)=><View key={a.id} style={[s.row,{flexWrap:'wrap'}]}>
   {a.url?<Image source={{uri:a.url}} style={{width:80,height:80,borderRadius:8}} resizeMode="cover"/>:<Text style={s.mut}>Photo unavailable</Text>}
   {editable?<><Btn small kind="soft" label="Move up" disabled={busy||dirty||i===0} onPress={()=>movePhoto(i,i-1)}/>
    <Btn small kind="soft" label="Move down" disabled={busy||dirty||i===(assets.d?.length??0)-1} onPress={()=>movePhoto(i,i+1)}/>
    <Btn small kind="soft" label="Remove" disabled={busy||dirty} onPress={()=>removePhoto(a)}/></>:null}
  </View>)}
  {editable?<>{d.rights_confirmed&&!canUploadPhotos?<Text style={s.mut}>Photo uploads are unavailable for this workspace and market.</Text>:null}<Text style={s.mut}>{d.rights_confirmed?'Save any edits before adding, ordering, or removing photos.':'Save the selling market and rights confirmation before adding photos.'}</Text><Btn kind="soft" label="Upload photo" disabled={busy||dirty||!d.rights_confirmed||!canUploadPhotos} onPress={()=>upload()}/>
   {gallery.length?<Text style={s.mut}>Supplier gallery and description photos ({gallery.length}). Select authorized JPEG photos individually; other formats can be uploaded manually.</Text>:null}
   {gallery.slice(imagePage*8,imagePage*8+8).map((url,i)=><Btn key={i} small kind="soft" label={'Save supplier photo '+(imagePage*8+i+1)} disabled={busy||dirty||!d.rights_confirmed||!canUploadPhotos} onPress={()=>upload(url)}/>)}
   <View style={s.row}>{imagePage>0?<Btn small kind="soft" label="Previous" onPress={()=>setImagePage(p=>p-1)}/>:null}{(imagePage+1)*8<gallery.length?<Btn small kind="soft" label="Next" onPress={()=>setImagePage(p=>p+1)}/>:null}</View>
  </>:null}
 </View>
 {error?<Text accessibilityRole="alert" style={{color:t.bad}}>{error}</Text>:null}
 {editable&&!d.merchant_direct_publication?<Btn label="Submit saved product for review" disabled={busy||dirty} onPress={()=>run(async()=>{await rpc('wantiss_general_submit_product',{...ctx,p_revision:d.revision});await refresh();})}/>:null}
 {d.status==='approved'||(d.merchant_direct_publication&&['draft','submitted'].includes(d.status))?<View style={s.card}>
  {d.publication_enabled?<Btn label="Publish General product" disabled={busy||dirty} onPress={()=>run(async()=>{await rpc('wantiss_general_publish',{...ctx,p_revision:d.revision});await refresh();})}/>:<Text style={s.mut}>Publication is unavailable for this workspace and market.</Text>}
  {d.status==='approved'?<Btn kind="soft" label="Return to draft" disabled={busy} onPress={()=>run(async()=>{await rpc('wantiss_general_reopen_approved',{...ctx,p_revision:d.revision});await refresh();})}/>:null}
 </View>:null}
 {d.status==='published'&&d.product_id?<GeneralProductControls productId={d.product_id} currency={d.currency??'USD'} skus={d.published_skus??[]}/>:null}
 {['published','withdrawn'].includes(d.status)?<Btn kind="soft" label="Edit and republish product" disabled={busy} onPress={()=>run(async()=>{await rpc('wantiss_general_reopen_published',{...ctx,p_revision:d.revision});await refresh();})}/>:null}
 {d.status==='published'&&d.product_id?<Btn kind="danger" label="Withdraw product" disabled={busy} onPress={()=>run(async()=>{await rpc('wantiss_general_withdraw',{p_business_id:b,p_product_id:d.product_id});await refresh();})}/>:null}
 </>;
}

