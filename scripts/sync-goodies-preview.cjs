/* Mirror current customer components into the existing isolated CMS preview.
 * Native/provider boundaries and preview transports stay in the admin repo.
 * This script never deploys or publishes content. */
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),ts=require('typescript');
const customer=path.resolve(__dirname,'..'),admin=path.resolve(customer,'../tiss-admin'),target=path.join(admin,'src/features/admin/goodiesConsumer');
const previousManifest=path.join(target,'previewSourceManifest.json');
const previousCopies=fs.existsSync(previousManifest)?JSON.parse(fs.readFileSync(previousManifest,'utf8')).copies||[]:[];
const copies=[];
function write(relative,source,origins){const file=path.join(target,relative);fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file,source);copies.push({target:relative,origins:origins.map(origin=>({file:origin,sha256:crypto.createHash('sha256').update(fs.readFileSync(path.join(customer,origin))).digest('hex')}))});}
function declarations(file,names){const source=fs.readFileSync(path.join(customer,file),'utf8'),ast=ts.createSourceFile(file,source,99,true);return ast.statements.filter(n=>ts.isFunctionDeclaration(n)&&names.includes(n.name?.text)).map(n=>n.getText(ast)).join('\n\n');}
// Refresh the copied interface from the current consumer source before adding editor identities.
function mirror(dir,rel=''){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const relative=path.posix.join(rel,entry.name),file=path.join(dir,entry.name);if(entry.isDirectory())mirror(file,relative);else if(/\.tsx?$/.test(entry.name)&&!['GoodiesCourierScreen.tsx','goodiesCourierBackgroundLocation.ts'].includes(relative)){const origin='src/features/Goodies/'+relative;let code=fs.readFileSync(file,'utf8');
 if(relative==='store.ts'){code=code.replace("export const KEY =",`export let previewOnly = false;\nexport const setPreviewOnly=(value:boolean)=>{previewOnly=value;};\nexport let editLocked=false;\nexport const setEditLocked=(value:boolean)=>{editLocked=value;};\nexport const KEY =`);for(const name of ['load','refreshLiveSchedules','refreshStoreDistance','refreshStoreDistances'])code=code.replace(new RegExp('(export async function '+name+'\\([^)]*\\)(?::[^\\{]+)?\\s*\\{)'), name==='load'?'$1\n  if(previewOnly){onHydrated?.();return;}':'$1\n  if(previewOnly)return;');
  // Edit mode exposes the first-order campaign for selection; customer eligibility is unchanged.
  code=code.replace('export const first = () => ','export const first = () => (previewOnly && editLocked) || ');
 }
 if(relative==='helpPayApi.ts')code=code.replace("process.env.EXPO_PUBLIC_GOODIES_SHARED_PAYMENTS_RELEASED==='true'",'true /* isolated preview only; funding RPCs are always blocked */');
 if(relative==='content.ts'){code=code.replace('emoji: string; image?: string | null; title:', 'id?: string;emoji: string; image?: string | null; title:').replace('({emoji: m.emoji,','({id:m.id,emoji: m.emoji,');code=code.replace('export let C: any = null;',`let draftControlled=false;\nexport const setDraftControlled=(value:boolean)=>{draftControlled=value;};\nexport let C: any = null;`).replace('export function loadContent(): Promise<void> {','export function loadContent(): Promise<void> {\n  if(draftControlled)return Promise.resolve();');}
 if(relative==='builders/engine.tsx'){code="import {previewOnly} from '../store';\n"+code;code=code.replace('export async function loadBuilders() {','export async function loadBuilders() {\n  if(previewOnly)return;');}
 if(relative==='GoodiesApp.tsx'){
  // Consumer-only discovery resolves a live catalog route. Keep it outside the isolated CMS preview.
  code=code.replace(/^import .*from '..\/..\/lib\/(homeGoodiesDiscovery|goodiesDiscoveryRpc)';\n/gm,'')
   .replace(', discoveryIntent}: {','}: {').replace(';discoveryIntent?:GoodiesDiscoveryIntent','')
   .replace('!discoveryIntent&&','').replace('!discoveryIntent&&','')
   .replace('  const ordinaryHomeEntry = embedded && !initialRoute && !discoveryIntent;\n','')
   .replace("(!!initialRoute?.startsWith('store:')||!!discoveryIntent)","!!initialRoute?.startsWith('store:')")
   .replace('!!discoveryIntent || ','')
   .replace('    const discoveryAbort=new AbortController();\n','')
   .replace(/        if\(discoveryIntent\)\{[\s\S]*?\}else if \(!destinationApplied\)/,'        if (!destinationApplied)')
   .replace(' && !discoveryIntent','').replace(' discoveryAbort.abort();','')
   .replace("{ordinaryHomeEntry && onExit ? <Cta ghost label={label('lbl.interface.back','Back')} onPress={onExit} /> : null}",'')
   .replace('  // Show Goodies\' own account-independent Home surface during local hydration.\n','')
   .replace('ordinaryHomeEntry && !accountHydrated','embedded && !initialRoute && !accountHydrated');
 }
 if(relative==='GoodiesApp.tsx'){code=code.replace('push, refreshLiveSchedules','push, setPreviewOnly, refreshLiveSchedules').replace('push, refreshGoodiesAccess','push, setPreviewOnly, refreshGoodiesAccess').replace('initialRoute}: {','initialRoute, previewMode=false}: {').replace('initialRoute?:string})','initialRoute?:string;previewMode?:boolean})').replace('    let active = true;\n    let stopSync:', '    setPreviewOnly(previewMode);\n    let active = true;\n    let stopSync:').replace('if (active) stopSync = startGoodiesSync();','if (active && !previewMode) stopSync = startGoodiesSync();').replace("from '../../screens/Wallet/WalletAddNewCardScreen'","from './screens/AddCard'");}
 if(relative==='screens/Shop.tsx')code=code.replace('../../../shared/checkout/CheckoutFlow','../shared/checkout/CheckoutFlow').replaceAll("Platform.OS === 'web'",'false').replaceAll("Platform.OS !== 'web'",'true');
 if(relative==='screens/Payments.tsx')code=code.replace("from '../../../components/wallet/WalletBalance'","from './WalletBalance'");
 // Keep the existing Goodies content preview on its bundled design defaults.
 if(['GoodiesQuickMenu.tsx','components/GoodiesQuickMenuSurface.tsx','screens/Browse.tsx'].includes(relative)){
  const palettePrefix=relative==='GoodiesQuickMenu.tsx'?'../featurePalette/featurePalette/':'../../featurePalette/featurePalette/';
  code=code.replace(/from ['"][^.]*((?:\.\.\/)+)shared\/featurePalette\/(contract|UnreadDot)['"]/g,(_match,_prefix,name)=>"from '"+palettePrefix+name+"'");
  code=code.replace(/import {useFeaturePalette} from '[^']+';/,"import {useFeaturePalette} from '"+(relative==='GoodiesQuickMenu.tsx'?'./':'../')+"previewFeaturePalette';");
  code=code.replace("useUnreadSummary(dark)","useUnreadSummary()");
 }
 if(relative==='components/GoodiesQuickMenuSurface.tsx')code=code.replace("from '../../../shared/quickMenu/ThinMenuIcon'","from '../previewMenu'");
 if(relative==='GoodiesQuickMenu.tsx')code=code.replace("from '../gatherz/GatherzQuickMenu'","from './previewMenu'").replace("from '../../shared/quickMenu/ThinMenuIcon'","from './previewMenu'").replace("from '../../shared/inbox/useUnreadSummary'","from './previewUnread'");
 write(relative,code,[origin]);
}}}
for(const copy of previousCopies){if(copy.origins?.length&&copy.origins.every(origin=>origin.file.startsWith('src/features/Goodies/')&&!fs.existsSync(path.join(customer,origin.file)))){const obsolete=path.resolve(target,copy.target);if(!obsolete.startsWith(target+path.sep))throw Error('Invalid generated preview path');fs.rmSync(obsolete,{force:true});}}
mirror(path.join(customer,'src/features/Goodies'));
const checkoutFlow='src/shared/checkout/CheckoutFlow.tsx';write('shared/checkout/CheckoutFlow.tsx',fs.readFileSync(path.join(customer,checkoutFlow),'utf8'),[checkoutFlow]);
const builderTemplates='src/screens/businessSpace/goodiesTemplates.ts';write('previewBuilderTemplates.ts',fs.readFileSync(path.join(customer,builderTemplates),'utf8'),[builderTemplates]);
const locales='src/lib/locales.ts';write('previewLocales.ts',fs.readFileSync(path.join(customer,locales),'utf8'),[locales]);
const menu='src/shared/quickMenu/ThinMenuIcon.tsx';write('previewMenu.tsx',"import React from 'react';\nimport Svg,{Circle,Path,Rect,Line,Polyline,G} from 'react-native-svg';\n"+declarations(menu,['ThinMenuIcon']),[menu]);
const balance='src/components/wallet/WalletBalance.tsx';write('screens/WalletBalance.tsx',fs.readFileSync(path.join(customer,balance),'utf8').replace("from '../../lib/supabase'","from '../previewRuntime'").replace('import { supabase }','import { previewBackend as supabase }').replace('useRef<View>','useRef<React.ElementRef<typeof View>>'),[balance]);

const card='src/features/Goodies/screens/CardAuthentication.tsx';write('screens/CardAuthentication.tsx',fs.readFileSync(path.join(customer,card),'utf8').replace("from 'react-native-webview'","from '../previewNative'"),[card]);
const sharedWallet='src/screens/Wallet/WalletHelpPayScreen.tsx';write('screens/WalletHelpPay.tsx',fs.readFileSync(path.join(customer,sharedWallet),'utf8').replaceAll("from '../../features/Goodies/","from '../"),[sharedWallet]);
const wallet='src/screens/Wallet/WalletAddNewCardScreen.tsx';let s=fs.readFileSync(path.join(customer,wallet),'utf8');s=s.replace("from 'react-native-webview'","from '../previewNative'").replace("from '../../lib/supabase'","from '../previewRuntime'").replace("import { supabase }", "import { previewBackend as supabase }").replace("from '../../lib/functionError'", "from '../previewRuntime'").replace("import { functionErrorMessage }", "import { previewFunctionError as functionErrorMessage }").replace('<WebView<{}>','<WebView').replace('useRef<ScrollView>','useRef<React.ElementRef<typeof ScrollView>>').replace('useRef<TextInput>','useRef<React.ElementRef<typeof TextInput>>');
s="import {usePreviewScenario} from '../previewNative';\n"+s;s=s.replace('  const insets = useSafeAreaInsets();','  const insets = useSafeAreaInsets();\n  const previewScenario=usePreviewScenario();',1).replace('const [processing, setProcessing] = useState(false)','const [processing, setProcessing] = useState([\'saving\',\'success\'].includes(previewScenario))').replace('const [success, setSuccess] = useState(false)','const [success, setSuccess] = useState(previewScenario===\'success\')');s=s.replace('const proc = useRef(new Animated.Value(0))', "const proc = useRef(new Animated.Value(['saving','success'].includes(previewScenario)?1:0))").replace('const okAnim = useRef(new Animated.Value(0))', "const okAnim = useRef(new Animated.Value(previewScenario==='success'?1:0))");write('screens/AddCard.tsx',s,[wallet]);
const ui='src/features/Goodies/components/ui.tsx';s=fs.readFileSync(path.join(customer,ui),'utf8');s="import {Sel,useEditableText,useContentSelection,type GoodiesSelection} from '../editContext';\nimport {editLocked} from '../store';\n"+s;
s=s.replace('color, lines, align}:','color, lines, align, cmsKey, cmsKeys, contentTarget}:').replace('align?: any})','align?: any; cmsKey?:string; cmsKeys?:string[];contentTarget?:GoodiesSelection})');s=s.replace('<Text numberOfLines={lines}', '<Text {...useContentSelection(contentTarget)} {...useEditableText(children,cmsKey,cmsKeys)} numberOfLines={lines}');
s=s.replace('onBack, stripe = true}:','onBack, stripe = true, cmsKey}:').replace('stripe?: boolean})','stripe?: boolean;cmsKey?:string})');s=s.replace('<Text numberOfLines={1}', '<Text {...useEditableText(title,cmsKey)} numberOfLines={1}');
s=s.replace('disabled, small}:','disabled, small, cmsKey, cmsKeys}:').replace('small?: boolean})','small?: boolean;cmsKey?:string;cmsKeys?:string[]})');const ci=s.indexOf('export function Cta');s=s.slice(0,ci)+s.slice(ci).replace('  const th = useTheme();','  const th = useTheme();\n  const editable=useEditableText(label,cmsKey,cmsKeys);',1).replace('<Pressable disabled={disabled} onPress={onPress}', '<Pressable disabled={editable.onPress?false:disabled} onPress={editable.onPress||onPress}',1);
s=s.replace('multiline, keyboard}:','multiline, keyboard, cmsKey, cmsPlaceholderKey}:').replace('keyboard?: any})','keyboard?: any;cmsKey?:string;cmsPlaceholderKey?:string})');const ii=s.indexOf('export function Input');s=s.slice(0,ii)+s.slice(ii).replace('  const th = useTheme();','  const th = useTheme();\n  const editable=useEditableText(placeholder,cmsPlaceholderKey);',1).replace('<T size={13} weight="600"','<T cmsKey={cmsKey} size={13} weight="600"',1).replace('<TextInput value={value}', '<TextInput editable={!editLocked} onPressIn={editable.onPress} value={value}',1);s=s.replace('onLink, right}:','onLink, right, sel, cmsKey, cmsLinkKey}:').replace('onLink?: () => void; right?: any})','onLink?: () => void; right?: any;sel?:GoodiesSelection;cmsKey?:string;cmsLinkKey?:string})');
 s=s.replace('{title}</T>', '{title}</T>');
 s=s.replace('<T size={13} weight="600" color={th.br}>{link}</T>', '<T cmsKey={cmsLinkKey} size={13} weight="600" color={th.br}>{link}</T>');
 const shStart=s.indexOf('export function Sh('),shEnd=s.indexOf('export const Rail',shStart);
 s=s.slice(0,shStart)+s.slice(shStart,shEnd).replace('<T size={18}', '<T cmsKey={sel?.id||cmsKey} size={18}')+s.slice(shEnd);
 // A transparent hit target works even when the native input is disabled in edit mode.
 s=s.replace('<TextInput editable={!editLocked}', '<View><TextInput editable={!editLocked}').replace("textAlignVertical: multiline ? 'top' : 'center'}} />", "textAlignVertical: multiline ? 'top' : 'center'}} />{editLocked && editable.onPress ? <Pressable accessibilityLabel={'Edit '+(cmsPlaceholderKey||'placeholder')} onPress={editable.onPress} style={{position:'absolute',top:0,left:0,right:0,bottom:0}} /> : null}</View>");
 s=s.replace('export function Grad(', `function safeChildren(children:any):any {return React.Children.map(children,child=>typeof child==='string'||typeof child==='number'?<T>{String(child)}</T>:child);}
export function Grad(`).replace('{children}</LinearGradient>', '{safeChildren(children)}</LinearGradient>');
 s=s.replaceAll('{children}</View>', '{safeChildren(children)}</View>').replaceAll('{children}</ScrollView>', '{safeChildren(children)}</ScrollView>').replace('      {children}\n    </View>', '      {safeChildren(children)}\n    </View>');
 s=s.replace('<T cmsKey={sel?.id||cmsKey} size={18} weight="600" style={{flexShrink: 1}}>{title}</T>', '{sel ? <Sel sel={sel} style={{flexShrink:1}}><T size={18} weight="600">{title}</T></Sel> : <T size={18} weight="600" style={{flexShrink:1}}>{title}</T>}');
 s=s.replace('onPress, color}:','onPress, color, cmsKey}:').replace('color?: string})','color?: string;cmsKey?:string})').replace('red}: {label: string; green?: boolean; red?: boolean}','red,cmsKey}: {label: string; green?: boolean; red?: boolean;cmsKey?:string}');
 s=s.replace('<T size={13} weight="600" color={color ||','<T cmsKey={cmsKey} size={13} weight="600" color={color ||').replace('<T size={11.5} weight="600" color={red','<T cmsKey={cmsKey} size={11.5} weight="600" color={red');
 write('components/ui.tsx',s,[ui]);
const overlays='src/features/Goodies/components/Overlays.tsx';s=fs.readFileSync(path.join(customer,overlays),'utf8').replace('{Modal, View','{View');s="import {Modal} from '../previewNative';\n"+s;write('components/Overlays.tsx',s,[overlays]);
// Explicit identities are added without changing expressions, strings, or visual attributes.
function instrument(file){let source=fs.readFileSync(file,'utf8'),ast=ts.createSourceFile(file,source,99,true),edits=[];
 function ids(node){const out=[];function walk(n){if(ts.isCallExpression(n)&&['label','cmsText','cmsLabel','cardText','walletText'].includes(n.expression.getText(ast))&&n.arguments[0]){out.push(n.arguments[0].getText(ast));return;}if(ts.isCallExpression(n)&&['tr','t'].includes(n.expression.getText(ast))&&n.arguments[0]&&ts.isStringLiteral(n.arguments[0]))out.push(JSON.stringify('lbl.interface.'+n.arguments[0].text));ts.forEachChild(n,walk);}walk(node);return [...new Set(out)];}
 function attrId(init){if(!init||!ts.isJsxExpression(init)||!init.expression)return[];return ids(init.expression);}
 function visit(node){if(ts.isJsxElement(node)||ts.isJsxSelfClosingElement(node)){
  const open=ts.isJsxElement(node)?node.openingElement:node,tag=open.tagName.getText(ast),props=open.attributes.properties,existing=new Set(props.filter(ts.isJsxAttribute).map(a=>a.name.getText(ast)));let add='';
  if(['T','Text','EditableNativeText'].includes(tag)&&!existing.has('cmsKey')&&!existing.has('cmsKeys')){const keys=ts.isJsxElement(node)?node.children.filter(ts.isJsxExpression).flatMap(ids):[];const unique=[...new Set(keys)];if(unique.length)add=unique.length===1?` cmsKey={${unique[0]}}`:` cmsKeys={[${unique.join(',')}]}`;}
  if(['Cta','Input','Bar','Sh','Chip','Badge'].includes(tag)){for(const prop of props){if(!ts.isJsxAttribute(prop))continue;const name=prop.name.getText(ast),dest=['Bar','Sh'].includes(tag)&&name==='title'?'cmsKey':tag==='Sh'&&name==='link'?'cmsLinkKey':name==='label'?'cmsKey':tag==='Input'&&name==='placeholder'?'cmsPlaceholderKey':'';if(!dest||existing.has(dest))continue;const keys=attrId(prop.initializer);if(keys.length===1)add+=` ${dest}={${keys[0]}}`;else if(keys.length>1&&tag==='Cta'&&!existing.has('cmsKeys'))add+=` cmsKeys={[${keys.join(',')}]}`;}}
  if(add)edits.push({pos:open.tagName.end,text:add});
 }ts.forEachChild(node,visit);}visit(ast);
 // Native Text gains the same selection semantics as the existing T primitive.
 let hasText=false;function imports(n){if(ts.isImportDeclaration(n)&&n.moduleSpecifier.text==='react-native'&&n.importClause?.namedBindings&&ts.isNamedImports(n.importClause.namedBindings)){for(const el of n.importClause.namedBindings.elements)if(el.name.text==='Text'&&!el.propertyName){hasText=true;edits.push({pos:el.getStart(ast),end:el.end,text:'Text as UnusedNativeText'});}}ts.forEachChild(n,imports);}if(!file.endsWith('/components/ui.tsx'))imports(ast);
 edits.sort((a,b)=>b.pos-a.pos);for(const e of edits)source=source.slice(0,e.pos)+e.text+source.slice(e.end||e.pos);
 if(hasText){const rel=path.relative(path.dirname(file),path.join(target,'EditableNativeText')).replaceAll(path.sep,'/');source=`import {EditableNativeText as Text} from '${rel.startsWith('.')?rel:'./'+rel}';\n`+source;}
 fs.writeFileSync(file,source);
}
for(const relative of ['GoodiesApp.tsx','GoodiesQuickMenu.tsx','components/GoodiesQuickMenuSurface.tsx','screens/CardAuthentication.tsx','screens/HelpPay.tsx','screens/AddCard.tsx','screens/Shop.tsx','screens/Account.tsx','screens/Browse.tsx','screens/Payments.tsx','screens/WalletBalance.tsx','screens/WalletHelpPay.tsx','components/Sheets.tsx','components/cards.tsx','builders/Builder.tsx'])instrument(path.join(target,relative));

function structuralTargets(file){let source=fs.readFileSync(file,'utf8'),ast=ts.createSourceFile(file,source,99,true),edits=[];
 function wrap(node,target){edits.push({start:node.getStart(ast),end:node.end,text:`<Sel sel={${target}}>${node.getText(ast)}</Sel>`});}
 function visit(n){if(ts.isJsxElement(n)||ts.isJsxSelfClosingElement(n)){const open=ts.isJsxElement(n)?n.openingElement:n,tag=open.tagName.getText(ast),text=n.getText(ast);let owner='';for(let p=n.parent;p;p=p.parent)if(ts.isFunctionDeclaration(p)&&p.name){owner=p.name.text;if(['Mode','PromoCard','CategoryTile','Options'].includes(owner))break;}
 if(file.endsWith('/screens/Browse.tsx')){
  if(tag==='Mode'&&/md.*md\[0\]/.test(text))edits.push({start:open.tagName.end,end:open.tagName.end,text:' contentId={md?.[0]?.id}'});
  else if(tag==='Mode'&&/md.*md\[1\]/.test(text))edits.push({start:open.tagName.end,end:open.tagName.end,text:' contentId={md?.[1]?.id}'});
  else if(tag==='Mode'&&/md.*md\[2\]/.test(text))edits.push({start:open.tagName.end,end:open.tagName.end,text:' contentId={md?.[2]?.id}'});
  if(tag==='PromoCard')edits.push({start:open.tagName.end,end:open.tagName.end,text:' contentId={x.id}'});
  if(tag==='T'&&['Mode','PromoCard'].includes(owner)){const children=ts.isJsxElement(n)?n.children.filter(ts.isJsxExpression).map(x=>x.expression?.getText(ast)):[];for(const field of ['title','sub','btn'])if(children.includes(field))edits.push({start:open.tagName.end,end:open.tagName.end,text:` contentTarget={contentId?{kind:'${owner==='Mode'?'mode':'promo'}',id:contentId,field:'${field}'}:undefined}`});}
  if(tag==='T'&&owner==='CategoryTile'&&text.includes('tx(category.name)'))edits.push({start:open.tagName.end,end:open.tagName.end,text:" contentTarget={{kind:'category',id:category.id,field:'title'}}"});
  if((tag==='CachedContentImage'||tag==='Text')&&['Mode','PromoCard','CategoryTile'].includes(owner)&&!/fontSize: (?:10|11)/.test(text)){
    const target=owner==='CategoryTile'?"{kind:'category',id:category.id,field:'art'}":`{kind:'${owner==='Mode'?'mode':'promo'}',id:contentId||'',field:'art'}`;
    // Text/image geometry stays on its existing element; touch events identify the asset.
    edits.push({start:open.tagName.end,end:open.tagName.end,text:` ${tag==='Text'?'onPress':'onTouchEnd'}={assetSelection(${target})} {...{onClick:assetSelection(${target})}}`});
  }
 }
 if(file.endsWith('/builders/Builder.tsx')){
   if(tag==='Header'&&text.includes('title={b.name}'))edits.push({start:n.getStart(ast),end:n.end,text:`<BSel target={{builderId:b.id,part:'builder'}}>${text}</BSel>`});
   if(tag==='T'&&owner==='Options'&&text.includes('{g.name}'))edits.push({start:n.getStart(ast),end:n.end,text:`<BSel target={{builderId:b.id,part:'group',groupId:g.id}}>${text}</BSel>`});
   if(tag==='OptTile')edits.push({start:n.getStart(ast),end:n.end,text:`<BSel key={it.id} target={{builderId:b.id,part:'ingredient',groupId:g.id,itemId:it.id}}>${text}</BSel>`});
 }
 }ts.forEachChild(n,visit);}visit(ast);
 // Do not nest an editor transformation inside another replacement.
 const valid=edits.filter(e=>!edits.some(x=>x!==e&&x.end>x.start&&x.start<=e.start&&x.end>=e.end));
 for(const e of valid.sort((a,b)=>b.start-a.start))source=source.slice(0,e.start)+e.text+source.slice(e.end);
 if(file.endsWith('/builders/Builder.tsx'))source=source.replace('</ScrollView>\n        </View>);})}', `</ScrollView><AddChip target={{builderId:b.id,part:'addIngredient',groupId:g.id}} label="Add ingredient" />\n        </View>);})}`).replace('<Options b={b} />',`<Options b={b} /><AddChip target={{builderId:b.id,part:'addGroup'}} label="Add section" />`);
 if(file.endsWith('/screens/Browse.tsx'))source=source.replace('function Mode({title,','function Mode({contentId,title,').replace('function PromoCard({','function PromoCard({contentId,').replace('}: {id: string; kind:', '}: {contentId?:string;id: string; kind:').replace('{kind: string; title:', '{contentId?:string;kind: string; title:').replace('onFail}: {uri:', 'onFail,onTouchEnd,onClick}: {onTouchEnd?:any;onClick?:any;uri:').replace('<Image key={uri', '<Image onTouchEnd={onTouchEnd} {...{onClick}} key={uri');
 if(file.endsWith('/screens/Browse.tsx')){for(const name of ['Mode','PromoCard','CategoryTile'])source=source.replace(new RegExp('(function '+name+'\\([^\\n]+\\{)\\n'), '$1\n  const assetSelection=useAssetSelectionContext();\n');}
 source="import {Sel,BSel,AddChip,useAssetSelectionContext} from '../editContext';\n"+source;
 fs.writeFileSync(file,source);
}
structuralTargets(path.join(target,'screens/Browse.tsx'));
structuralTargets(path.join(target,'builders/Builder.tsx'));
fs.writeFileSync(path.join(target,'previewSourceManifest.json'),JSON.stringify({scope:'Source mirroring and native/provider adapter boundaries; not hosted verification',copies},null,2)+'\n');
console.log('Mirrored customer group/card components, UI primitives and overlays; instrumented exact CMS identities.');

// All mirrored backend and device persistence calls are confined to local ports.
function harden(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory())harden(file);else if(/\.tsx?$/.test(file)){let value=fs.readFileSync(file,'utf8');const rel=path.relative(path.dirname(file),path.join(target,'previewRuntime')).replaceAll(path.sep,'/');const port=rel.startsWith('.')?rel:'./'+rel;value=value.replace(/import\s*{\s*supabase\s*}\s*from\s*['"][^'"]*lib\/supabase['"];?/g,`import {previewBackend as supabase} from '${port}';`).replace(/import AsyncStorage from ['"]@react-native-async-storage\/async-storage['"];?/g,`import {previewStorage as AsyncStorage} from '${port}';`);value=value.replace(/import\s*{fetchPublishedWantissContent}\s*from\s*['"][^'"]*lib\/wantissCms['"];?/g,`import {previewPublishedContent as fetchPublishedWantissContent} from '${port}';`);value=value.replace(/import \* as Location from ['"]expo-location['"];?/g,`import {previewLocation as Location} from '${relNative(file)}';`).replace(/import \* as Clipboard from ['"]expo-clipboard['"];?/g,`import {previewClipboard as Clipboard} from '${relNative(file)}';`).replace(/from ['"]expo-camera['"]/g,`from '${relNative(file)}'`).replace(/from ['"]react-native-maps['"]/g,`from '${relNative(file)}'`);
 if(/\b(?:Modal|Share|Linking)\b/.test(value)){const names=[];value=value.replace(/import\s*\{([^}]+)\}\s*from\s*['"]react-native['"]/g,(all,list)=>{let next=list;for(const name of ['Modal','Share','Linking']){const re=new RegExp('\\b'+name+'\\b(?!\\s+as)');if(re.test(next)){next=next.replace(re,name+' as UnusedNative'+name);names.push(name);}}return 'import {'+next+"} from 'react-native'";});if(names.length)value=`import {${[...new Set(names)].map(n=>n==='Share'?'previewShare as Share':n==='Linking'?'previewLinking as Linking':'Modal').join(',')}} from '${relNative(file)}';\n`+value;}
 value=value.replace(/from ['"][^'"]*lib\/locales['"]/g,`from '${port.replace(/previewRuntime$/,'previewLocales')}'`).replace(/import\s*{resolveGoodiesDeliveryProof}\s*from\s*['"][^'"]*services\/goodiesDeliveryProof['"];?/g,`import {previewDeliveryProof as resolveGoodiesDeliveryProof} from '${port}';`);
 value=value.replace(/useRef<ScrollView>/g,'useRef<React.ElementRef<typeof ScrollView>>').replace(/import DateTimePicker(?:,\s*\{DateTimePickerAndroid\})? from ['"]@react-native-community\/datetimepicker['"]/g,`import {PreviewDateTimePicker as DateTimePicker,PreviewDateTimePickerAndroid as DateTimePickerAndroid} from '${relNative(file)}'`);
 if(file.endsWith('/store.ts'))value=value.replace(/(export async function refreshStoreDistances?[^\n]*\{)/g,'$1\n  if(previewOnly)return {};');
 fs.writeFileSync(file,value.replace(/[ \t]+$/gm,''));}}}
function relNative(file){const rel=path.relative(path.dirname(file),path.join(target,'previewNative')).replaceAll(path.sep,'/');return rel.startsWith('.')?rel:'./'+rel;}
harden(target);
