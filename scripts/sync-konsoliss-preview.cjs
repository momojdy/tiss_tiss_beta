const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');const admin=process.env.KONSOLISS_ADMIN_ROOT||path.resolve(root,'../admin');
const target=path.join(admin,'src/features/admin/screens/content/konsolissPreview');
const check=process.argv.includes('--check');const hashes={},generated={};let failed=false;
function put(name,content){content=String(content).replace(/[ \t]+$/gm,'').replace(/\n+$/,'')+'\n';if(name!=='source-manifest.json')generated[name]=crypto.createHash('sha256').update(content).digest('hex');const dest=path.join(target,name);if(check){if(!fs.existsSync(dest)||!fs.readFileSync(dest).equals(Buffer.from(content))){console.error('Preview out of sync: '+name);failed=true;}}else{fs.mkdirSync(path.dirname(dest),{recursive:true});fs.writeFileSync(dest,content);}}
function source(name){const value=fs.readFileSync(path.join(root,'src/screens/Konsoliss',name));hashes[name]=crypto.createHash('sha256').update(value).digest('hex');return value.toString();}
// Mirror the live RPC keys, including checkout and embedded payment account labels.
const ts=require('typescript');
const bookingFields={};
for(const [name,method,prefix] of [['KonsolissBookSpace.tsx','tx','bookspace.'],['KonsolissCheckout.tsx','label','bookspace.checkout.'],['../../shared/checkout/CheckoutPaymentAccount.tsx','label','bookspace.checkout.']]){
 const file=ts.createSourceFile(name,fs.readFileSync(path.join(root,'src/screens/Konsoliss',name),'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
 function visit(node){
  if(ts.isCallExpression(node)&&ts.isIdentifier(node.expression)&&node.expression.text===method){
   const [key,wording]=node.arguments;
   if(key&&wording&&ts.isStringLiteralLike(key)&&ts.isStringLiteralLike(wording)){
    const id=prefix+key.text;
    if(bookingFields[id]&&bookingFields[id]!==wording.text)throw Error('Conflicting booking wording '+id);
    bookingFields[id]=wording.text;
   }
  }
  ts.forEachChild(node,visit);
 }
 visit(file);
}
put('bookingCopy.ts',source('bookingCopy.ts'));
put('bookingFields.ts','// Generated from the customer booking and checkout screens.\nexport const BOOKING_COPY:Record<string,string>='+JSON.stringify(bookingFields,null,2)+';');
let home=source('konsolissHomeScreen.tsx');
// Keep the Admin visual-only preview isolated from live booking and payment actions.
// The consumer opens the real booking sheet; the preview retains its safe placeholder.
home=home.replace("import KonsolissBookSpace from './KonsolissBookSpace';\n",'').replace(/<KonsolissBookSpace [^\n]*?\/>/,"<Book t={t} copy={copy} onClose={done} onRequest={volume=>{setSupportDraft({subject:copy['book.heading'],message:volume.toFixed(3)+' CBM'});setSh('support');}}/>");
if(home.includes('<KonsolissBookSpace'))throw Error('Live booking component must not enter the isolated preview');

// Sourcing page uses the same UI with the isolated read-only preview adapter, not live RPCs/storage.
home=home.replace("import {sourcingApi} from './sourcing/api';","import {previewSourcingApi as sourcingApi} from './sourcing/model';").replace('api={sourcingApi} initialPage','api={sourcingApi} preview initialPage');
if(home.includes("from './sourcing/api'"))throw Error('Live Sourcing API must not enter Content Studio');

// Hub preview never imports live Supabase or launches device sharing.
home=home.replace("import {hubApi} from './hub/api';","import {previewHubApi as hubApi} from './hub/model';").replace("import KonsolissHub from './hub/KonsolissHub';","import KonsolissHub,{HubBookingPreview} from './hub/KonsolissHub';").replace('api={hubApi} initialPage','api={hubApi} preview initialPage');
if(home.includes("from './hub/api'")||!home.includes('api={hubApi} preview'))throw Error('Live Hub API must not enter Content Studio');
// The editor renders conversations offline. Never mount the customer action menu.
put('ChatTools.tsx',source('ChatTools.tsx').replace("import {MessageActionMenu} from '../../shared/messaging/ConversationMessageActions';","const MessageActionMenu=(_props:any)=>null;").replace('translate={label=>','translate={(label:string)=>'));
put('hub/model.ts',source('hub/model.ts'));
put('hub/KonsolissHub.tsx',source('hub/KonsolissHub.tsx').replace("'../../../shared/featurePalette/useFeaturePalette'","'../warehouseFixtureAdapter'").replace("'../../../shared/featurePalette/contract'","'../../../../featurePalette/featurePalette/contract'"));

// Konso uses fixture-only data in Content Studio, never the consumer RPC adapter.
home=home.replace("import {konsoApi} from './konso/api';\n",'').replace('api={konsoApi} previewAllowed={KONSOLISS_DEMO_TOUR_ENABLED}','fixtureOnly previewAllowed');
if(home.includes('./konso/api')||home.includes('api={konsoApi}'))throw Error('Live Konso API must not enter Content Studio');

// Preserve the isolated fixture-only sheets and the real calculator UI.
home=home.replace("import KonsolissLoadItems,{type LoadDestination} from './KonsolissLoadItems';","import KonsolissShipmentSamples from './KonsolissShipmentSamples';\nimport KonsolissLoadItemsPreview from './KonsolissLoadItemsPreview';\nimport KonsoLoadItemsFixture from './konso/KonsoLoadItemsFixture';\ntype LoadDestination={pieceId?:string;orderId?:string;page?:'form'|'details'|'list';loadBucket?:'ready'|'processing'|'payment'|'allocated'|'incoming'|'returning'|'paused'};");
home=home.replace(/<KonsolissLoadItems t=\{t\}[^\n]*?\/>/,"{konsoLoadPreview?<KonsoLoadItemsFixture t={t} dark={dark} locale={content.locale} copy={copy} account={null} fixtureOnly previewContainer={konsoPreviewContainer} onBack={closeKonsoAction} onBook={closeKonsoAction} onWarehouse={()=>{closeKonsoAction();onWarehouse?.()}} onShipment={closeKonsoAction} onMenu={()=>setQuickMenuOpen(true)}/>:<KonsolissLoadItemsPreview t={{bg:t.bg,tx:t.tx,mu:t.mu,ac:t.ac,card:t.inp,bd:t.bd}} onClose={()=>setSh(null)} onWarehouse={()=>setSh('warehouse')}/>} ");
if(home.includes('<KonsolissLoadItems ')||home.includes("from './KonsolissLoadItems'"))throw Error('Live Load Items component must not enter the isolated preview');
home=home.replace("sh==='book'||sh==='shipments'||sh==='orders'?<Book","sh==='shipments'?<KonsolissShipmentSamples dark={dark}/>:sh==='orders'?<HubBookingPreview t={t} copy={copy} dark={dark} showSamples={!hubBooking?.id} onClose={done}/>:sh==='book'?<Book");
home=home.replace("compact = false, calculator = false","compact = false, shipmentPreview = false, calculator = false").replace("compact?: boolean; calculator?:boolean","compact?: boolean; shipmentPreview?:boolean; calculator?:boolean").replace("calculator&&{paddingHorizontal:0","shipmentPreview&&{height:height*.82}, calculator&&{paddingHorizontal:0").replace("calculator={sh==='calc'}","shipmentPreview={sh==='shipments'||sh==='orders'} calculator={sh==='calc'}");
// A CMS draft edit refreshes only the isolated Admin calculator, not any customer shipment.
home=home.replace("return <Calculator t={t} copy={copy} locale={locale} onClose={onClose} fallback","return <Calculator key={JSON.stringify([locale,t,Object.entries(copy).filter(([name])=>name.startsWith('calc.')).sort(([a],[b])=>a.localeCompare(b))])} t={t} copy={copy} locale={locale} previewHeight={745} onClose={onClose} fallback");
if(!home.includes('return <Calculator key='))throw Error('Admin calculator draft refresh adapter missing');
home=home.replace("import MaskedView from '@react-native-masked-view/masked-view';","import NativeMaskedView from '@react-native-masked-view/masked-view';\nconst MaskedView=NativeMaskedView as unknown as React.ComponentType<{style?:import('react-native').ViewStyle;androidRenderingMode?:'software'|'hardware';maskElement:React.ReactElement;children?:React.ReactNode}>;");

home=home.replace('const KONSOLISS_DEMO_TOUR_ENABLED = konsolissDemoEnabled();','const KONSOLISS_DEMO_TOUR_ENABLED = true;'); // isolated CMS preview is always illustrative
for(const name of ['useKonsolissCopy','useCurrentKonsolissContainer','useKonsolissLoadProgress','useKonsolissContainerOccupancy','useKonsolissAssignedContainers','konsolissDemoContainers','supportApi'])home=home.replaceAll("'./"+name+"'","'./previewData'");
home=home.replaceAll("'../../shared/quickMenu/useFeatureTheme'","'./previewData'").replaceAll("'./KonsolissQuickMenu'","'./PreviewQuickMenu'").replace(', Modal,',',');
home=home.replace("'../../shared/ui/bottomNavigation'","'./bottomNavigation'");
home=home.replace(/require\('\.\.\/\.\.\/assets\/konsoliss\/([^']+)'\)/g,(_match,file)=>{const bytes=fs.readFileSync(path.join(root,'src/assets/konsoliss',file));const hash=crypto.createHash('sha256').update(bytes).digest('hex');hashes['assets/'+file]=hash;return '{uri:'+JSON.stringify('https://raw.githubusercontent.com/momojdy/tiss_tiss_beta/main/src/assets/konsoliss/'+file+'?v='+hash)+'}';});
home="// Generated from the approved consumer homepage. Run sync-konsoliss-preview.cjs.\nimport {Modal} from './PreviewModal';\n"+home;
put('konsolissHomeScreen.tsx',home);
for(const name of ['KonsolissContent.tsx','KonsolissShipmentSamples.tsx','formLayout.ts','cms/catalog.ts','cms/model.ts','konsolissNumbers.ts','konsolissLoadModel.ts','konsolissOccupancyModel.ts','konsolissPreviewScenarios.ts','useKonsolissPreviewController.ts'])put(name,source(name));
put('ThinMenuIcon.tsx',fs.readFileSync(path.join(root,'src/shared/quickMenu/ThinMenuIcon.tsx')));
const bottomNavigation=fs.readFileSync(path.join(root,'src/shared/ui/bottomNavigation.ts'));
hashes['shared/ui/bottomNavigation.ts']=crypto.createHash('sha256').update(bottomNavigation).digest('hex');
put('bottomNavigation.ts',bottomNavigation);
const quickMenuLogo=fs.readFileSync(path.join(root,'src/assets/wantiss-home-logo.png'));
const quickMenuLogoHash=crypto.createHash('sha256').update(quickMenuLogo).digest('hex');
hashes['root-assets/wantiss-home-logo.png']=quickMenuLogoHash;generated['wantiss-home-logo.png']=quickMenuLogoHash;
const quickMenuLogoDest=path.join(target,'wantiss-home-logo.png');
if(check){if(!fs.existsSync(quickMenuLogoDest)||!fs.readFileSync(quickMenuLogoDest).equals(quickMenuLogo)){console.error('Preview out of sync: wantiss-home-logo.png');failed=true;}}else{fs.mkdirSync(target,{recursive:true});fs.writeFileSync(quickMenuLogoDest,quickMenuLogo);}
put('KonsolissQuickMenuView.tsx',source('KonsolissQuickMenuView.tsx').replace("'../../shared/featurePalette/contract'","'../../../featurePalette/featurePalette/contract'").replace("'../../shared/featurePalette/UnreadDot'","'../../../featurePalette/featurePalette/UnreadDot'").replace("'../../shared/quickMenu/ThinMenuIcon'","'./ThinMenuIcon'").replace("require('../../assets/wantiss-home-logo.png')","require('./wantiss-home-logo.png')").replace('{Modal,','{').replace(',Modal,',',').replace("import React,", "import {Modal} from './PreviewModal';\nimport React,"));
// Warehouse screens share the consumer UI; replace only live data and media adapters.
let warehouse=source('KonsolissWarehouse.tsx').replace("import {supabase} from '../../lib/supabase';","import {disabledWarehouseApi as warehouseApi,usePaletteDocument} from './warehouseFixtureAdapter';").replaceAll('supabase.','warehouseApi.').replace('FlatList,Modal,Pressable','FlatList,Pressable').replace("import {Image} from 'expo-image';","import {Image} from 'react-native';").replace('cachePolicy="none" contentFit="cover"','resizeMode="cover"').replace('import React,',"import {Modal} from './PreviewModal';\nimport React,").replaceAll("'../../shared/quickMenu/useFeatureTheme'","'./previewData'").replaceAll("'./useKonsolissCopy'","'./previewData'").replaceAll("'./KonsolissQuickMenu'","'./PreviewQuickMenu'").replaceAll('supabase.','warehouseApi.').replace("import {usePaletteDocument} from '../../shared/featurePalette/useFeaturePalette';\n",'').replace("'../../shared/featurePalette/contract'","'../../../featurePalette/featurePalette/contract'");
warehouse=warehouse.replace("import type {LoadBucket} from './KonsolissLoadItems';","type LoadBucket='ready'|'processing'|'payment'|'allocated'|'incoming'|'returning'|'paused';");
put('KonsolissWarehouse.tsx',warehouse);
let warehouseCharge=source('WarehouseChargeCheckout.tsx').replace("import {supabase} from '../../lib/supabase';","import {disabledWarehouseApi as warehouseApi} from './warehouseFixtureAdapter';").replaceAll('supabase.','warehouseApi.').replace("import CheckoutPaymentAccount from './KonsolissPaymentAccount';","const CheckoutPaymentAccount=(_props:any)=>null;").replace("'../../shared/checkout/CheckoutFlow'","'./CheckoutFlow'");
put('WarehouseChargeCheckout.tsx',warehouseCharge);
const checkoutFlow=fs.readFileSync(path.join(root,'src/shared/checkout/CheckoutFlow.tsx'));hashes['shared/checkout/CheckoutFlow.tsx']=crypto.createHash('sha256').update(checkoutFlow).digest('hex');put('CheckoutFlow.tsx',checkoutFlow);
for(const name of ['warehousePreview.ts','WarehouseCourierMark.tsx'])put(name,source(name));
let warehousePhotos=source('KonsolissWarehousePhotos.tsx');
warehousePhotos=warehousePhotos.slice(0,warehousePhotos.indexOf('export function useWarehousePhotoUrls'))+`
export function useWarehousePhotoUrls(_paths:readonly string[],_accountId?:string|null):Record<string,string>{return {};}
export function WarehousePhotoGallery(_props:any){return null;}
`+warehousePhotos.slice(warehousePhotos.indexOf('export function WarehouseSamplePhoto'));
warehousePhotos=warehousePhotos.replace("import {supabase} from '../../lib/supabase';\n",'').replace("import {Image} from 'expo-image';\n",'');
put('KonsolissWarehousePhotos.tsx',warehousePhotos);
// Mirror the complete lazy, offline CBM bundle byte-for-byte into the Admin preview.
for(const name of fs.readdirSync(path.join(root,'src/screens/Konsoliss/cbm')).filter(name=>/\.tsx?$/.test(name)).sort())put('cbm/'+name,source('cbm/'+name));
// Mirror Sourcing+ landing presentation and the owner-provided original artwork offline.
put('sourcing/KonsolissSourcingLanding.tsx',source('sourcing/KonsolissSourcingLanding.tsx').replace("'../../../shared/featurePalette/useFeaturePalette'","'../warehouseFixtureAdapter'").replace("'../../../shared/featurePalette/contract'","'../../../../featurePalette/featurePalette/contract'"));
put('sourcing/layout.ts',source('sourcing/layout.ts'));
put('sourcing/model.ts',source('sourcing/model.ts'));
put('sourcing/ShopGuide.tsx',source('sourcing/ShopGuide.tsx'));
put('sourcing/KonsolissSourcingFlow.tsx',source('sourcing/KonsolissSourcingFlow.tsx'));
put('sourcing/SourcingCheckout.tsx',source('sourcing/SourcingCheckout.tsx').replace("'../../../shared/checkout/CheckoutFlow'","'../CheckoutFlow'"));
// The Content Studio has no live lookup, storage access or video player.
source('sourcing/SourcingVideo.tsx');source('sourcing/SourcingVideo.web.tsx');
put('sourcing/SourcingVideo.tsx','export default function SourcingVideo(_props:{url:string}){return null;}\n');
for(const name of ['sourcing/guide-marketplace.png','sourcing/guide-open.png','sourcing/smart-sourcing.png','sourcing/buy-for-me.png']){
 const bytes=fs.readFileSync(path.join(root,'src/screens/Konsoliss',name));
 const hash=crypto.createHash('sha256').update(bytes).digest('hex');hashes[name]=hash;generated[name]=hash;
 const destination=path.join(target,name);
 if(check){if(!fs.existsSync(destination)||!fs.readFileSync(destination).equals(bytes)){console.error('Preview out of sync: '+name);failed=true;}}
 else{fs.mkdirSync(path.dirname(destination),{recursive:true});fs.writeFileSync(destination,bytes);}
}
put('konso/model.ts',source('konso/model.ts'));
put('konso/KonsoScreen.tsx',source('konso/KonsoScreen.tsx').replace("'../../../shared/featurePalette/useFeaturePalette'","'../warehouseFixtureAdapter'").replace("'../../../shared/featurePalette/contract'","'../../../../featurePalette/featurePalette/contract'"));
put('konso/KonsoLoadItemsFixture.tsx',source('KonsolissLoadItems.tsx').replace("import {supabase} from '../../lib/supabase';","import {disabledWarehouseApi as warehouseApi,usePaletteDocument} from '../warehouseFixtureAdapter';").replaceAll('supabase.','warehouseApi.').replace("import {usePaletteDocument} from '../../shared/featurePalette/useFeaturePalette';\n",'').replace("from '../../shared/featurePalette/contract'","from '../../../../featurePalette/featurePalette/contract'").replace("from './KonsolissContent'","from '../KonsolissContent'").replace("from './konso/model'","from './model'").replace(',Modal,',',').replace("import React,","import {Modal} from '../PreviewModal';\nimport React,"));
put('source-manifest.json',JSON.stringify({generator:'sync-konsoliss-preview.cjs',sources:hashes,generated},null,2)+'\n');
if(failed)process.exitCode=1;else console.log(check?'PASS: Konsoliss preview matches consumer sources and assets':'Synchronized Konsoliss homepage preview');
