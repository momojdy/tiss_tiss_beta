// Source-level component tree tests. No device/simulator or native layout engine is mocked as a screenshot.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const root = __dirname;
let state = [], index = 0, width = 390, fontScale = 1, refs = [], refIndex = 0, platform = "android";
let scheduled = new Map(), nextTimer = 0;
const queueTimer=(fn)=>{const id=++nextTimer;scheduled.set(id,fn);return id;};
const cancelTimer=id=>scheduled.delete(id);
const flushTimers=()=>{const jobs=[...scheduled.entries()];scheduled.clear();jobs.forEach(([,fn])=>fn());};
const element = (type, props) => ({type, props: props || {}});
const React = {
  useSyncExternalStore:(_,get)=>get(),
  Children:{toArray:children=>(Array.isArray(children)?children:[children]).filter(x=>x!=null&&typeof x!=='boolean')},
  isValidElement:n=>!!n&&typeof n==='object'&&!!n.props&&!!n.type,cloneElement:(n,props)=>({...n,props:{...n.props,...props}}),
  useState(initial) { const slot = index++; if (!(slot in state)) state[slot] = typeof initial === 'function' ? initial() : initial; return [state[slot], v => {state[slot] = typeof v === 'function' ? v(state[slot]) : v;}]; },
  useRef(initial) { const slot=refIndex++; return refs[slot]??(refs[slot]={current:initial}); }, useEffect() {}, useMemo(fn){return fn();}, useCallback(fn){return fn;},
};
const rn = new Proxy({Platform:{get OS(){return platform},select:o=>o[platform]??o.default}, useWindowDimensions:()=>({width,height:844,fontScale}), StyleSheet:{absoluteFill:{position:'absolute',left:0,top:0,right:0,bottom:0},create:o=>o}}, {get:(o,k)=>o[k]??String(k)});
const modules = new Map();
function load(name) {
  if (name === 'react') return {...React,default:React};
  if (name === 'react/jsx-runtime') return {jsx:element,jsxs:element,Fragment:'Fragment'};
  if (name === 'react-native') return rn;
  if (name === 'react-native-safe-area-context') return {useSafeAreaInsets:()=>({top:24,bottom:24})};
  if (name === 'expo-image') return {Image:'ExpoImage'};
  if (name === 'expo-status-bar') return {StatusBar:'StatusBar'};
  if (name === 'expo-linear-gradient') return {LinearGradient:'LinearGradient'};
  if (name === 'react-native-svg') return {default:'Svg',SvgXml:'SvgXml',Circle:'Circle',Ellipse:'Ellipse',G:'G',Path:'Path'};
  if (name.includes('async-storage')||name.includes('netinfo')) return {default:{}};
  if (name === './living-art/HomeMotion') return {HomeMotionProvider:'HomeMotionProvider'};
  if (name === './living-art/LivingArtIcon') return {LivingArtIcon:'LivingArtIcon',artSize:{Home:[58,58],Explore:[44,44],Artrium:[62,62],Library:[50,50],Bazaar:[35,35]}};
  if (name === './PreviewSheet') return {default:'PreviewSheet'};
  if (name === './ArtsLitsQuickMenu') return {default:'ArtsLitsQuickMenu'};
  if (name === 'react-native-worklets') return {};
  if (name === 'react-native-reanimated') return {useSharedValue:initial=>{const ref=React.useRef(null);if(!ref.current){let value=initial;ref.current={get:()=>value,set:v=>{value=v}};}return ref.current;}};
  if (name === './SpillPath') return {SpillPath:'Path'};
  if (name === './SpillSurface') return {SpillSurface:'SpillSurface',SpillScrollView:'ScrollView'};
  if (name === './ThemeSpill') return {default:'ThemeSpill',SpillPaper:'SpillPaper'};
  if (name === '../../shared/quickMenu/FloatingQuickMenuButton') return {FloatingQuickMenuButton:'FloatingQuickMenuButton'};
  if (/\.(png|jpg|svg)$/.test(name)) return name;
  const base=path.join(root,name); const file=[base,base+'.ts',base+'.tsx'].find(f=>fs.existsSync(f)&&fs.statSync(f).isFile());
  if(!file) throw Error('Unexpected import '+name);
  if(modules.has(file))return modules.get(file);
  const module={exports:{}}; modules.set(file,module.exports);
  const out=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,esModuleInterop:false}}).outputText;
  new Function('require','module','exports','setTimeout','clearTimeout',out)(load,module,module.exports,queueTimer,cancelTimer);return module.exports;
}
const Home=load('./ArtsLitsHomeScreen').default;
const {categories,profileOptions,connectionOptions,editorPicks,titleFor,destinations}=load('./model');
const {catalog}=load('./catalog');
const {discovery,defaultLayout,validateLayout,arrangeRows,showDiscovery,selectDiscovery,moveSection,entryEligible,resolveDiscovery,sampleMoney,requiredSections,sectionOrder,minimumItems,distinctItems,sampleDisclosure,canonicalAssetId,selectHomepageRows,previewRouteTitle,discoveryItem,sectionTitle,outsideOptionalBudget,sponsorEligible,preferNeighborImages,artworkSize,artworkAspectRatio,discoveryRailSlotHeight}=load('./homeRegistry');
const menuActions=[];const testInbox={messages:4,notifications:102,status:'ready',notificationColor:'#123456',messageColor:'#654321',retry(){}};
function tree(){index=0;refIndex=0;return Home({onBack(){},onUniversalAction:a=>menuActions.push(a),inbox:testInbox});}
function flatten(node, out=[]){if(Array.isArray(node)){node.forEach(x=>flatten(x,out));return out;}if(!node||typeof node!=='object'||!node.props)return out;out.push(node);flatten(node.props.children,out);return out;}
function rowsOf(scroll){return scroll.props.children.map(n=>({id:n.props.testID.slice('arts-lits-section-'.length),content:n.props.children}));}
function find(nodes,id){const n=nodes.find(n=>n.props.testID===id);assert.ok(n,'Missing '+id);return n;}
function preview(nodes){return nodes.find(n=>n.type==='PreviewSheet').props;}
function textLink(nodes,label){const n=nodes.find(n=>n.props.label===label);assert.ok(n,'Missing link '+label);return n;}
let scenarios=0;
for(const w of [320,375,390,430,768])for(const scale of [1,1.5])for(const [profile] of profileOptions)for(const [connection] of connectionOptions)for(const sponsor of [false,true])for(const mode of ['personalized','showcase','cms']){
  width=w;fontScale=scale;state=[];refs=[];scheduled.clear();let nodes=flatten(tree());const p=preview(nodes);p.setProfile(profile);p.setConnection(connection);p.setSponsor(sponsor);p.setDisplayMode(mode);nodes=flatten(tree());
  const scroll=find(nodes,'arts-lits-home-scroll');assert.equal(scroll.type,'ScrollView');assert.equal(scroll.props.scrollEnabled,undefined);for(const prop of ['directionalLockEnabled','onTouchStart','onTouchEnd','onTouchCancel','onMomentumScrollBegin','onMomentumScrollEnd','onScrollBeginDrag','onScrollEndDrag','initialNumToRender','maxToRenderPerBatch','updateCellsBatchingPeriod'])assert.equal(scroll.props[prop],undefined,prop+' must not gate native scrolling');assert.equal(new Set(rowsOf(scroll).map(r=>r.id)).size,rowsOf(scroll).length);assert.ok(scroll.props.contentContainerStyle.paddingBottom>=117);assert.ok(rowsOf(scroll).findIndex(r=>r.id==='editor')<rowsOf(scroll).findIndex(r=>r.id==='market'));const nav=find(nodes,'arts-lits-bottom-nav');assert.equal(nav.props.style.borderRadius,18);assert.equal(nav.props.style.backgroundColor,'rgba(255,255,255,0.88)');assert.equal(nav.props.style.borderColor,'rgba(255,255,255,0.55)');assert.equal(nav.props.style.height,65+Math.ceil(13*Math.max(1,scale))-13);const dock=find(nodes,'arts-lits-dock-position');assert.equal(dock.props.style.bottom,18);assert.equal(dock.props.style.left,14);assert.equal(dock.props.style.right,14);const sponsored=nodes.find(n=>n.props.testID==='arts-lits-sponsored-card');assert.equal(!!sponsored,sponsor);if(sponsored){const photo=find(flatten(sponsored),'arts-lits-sponsored-photo');assert.equal(photo.props.style.top,0);assert.equal(photo.props.style.bottom,0);assert.equal(photo.props.style.width,w<=350?86:104);assert.equal(flatten(photo).find(n=>n.type==='Image').props.source,'./assets/night.jpg');}for(const tab of ['home','explore','artrium','library','bazaar'])find(nodes,`arts-lits-tab-${tab}`);
  const shownIds=rowsOf(scroll).map(r=>r.id);assert.ok(shownIds.includes('museum-hero'));assert.ok(!shownIds.includes('museum-modes'));assert.equal(shownIds.includes('trending-art')||shownIds.includes('trending-books'),false);assert.equal(shownIds.filter(id=>id==='trending').length,1);const newCount=shownIds.filter(id=>discovery.some(d=>d.id===id)).length;if(mode==='personalized'){for(const id of load('./homeRegistry').defaultProfilePriorities[profile])assert.ok(shownIds.includes(id),`${profile}: missing priority ${id}`);assert.ok(shownIds.filter(id=>!outsideOptionalBudget(id)).length<=8);assert.ok(newCount<=8);}else for(const d of discovery)if(d.id!=='recently-viewed'||profile!=='new')assert.ok(shownIds.includes(d.id),'Missing '+d.id);if(profile==='new')assert.ok(!shownIds.includes('recently-viewed'));else {assert.ok(shownIds.includes('recently-viewed'),`${profile}/${mode}: missing history`);const history=selectDiscovery(defaultLayout,profile,mode,'HT','en').find(d=>d.id==='recently-viewed');assert.equal(history.items.length,3);assert.equal(new Set(history.items.map(i=>i.assetId)).size,3);}for(const id of ['focus','floors','exhibitions','editor','market'])assert.ok(shownIds.includes(id),`${profile}/${mode}: missing ${id}`);
  for(const row of rowsOf(scroll)){const section=row.content?.props?.section;if(!section)continue;const rendered=flatten(row.content.type(row.content.props));const cards=rendered.filter(n=>new RegExp('^arts-lits-discovery-'+section.id+'-[0-9]+$').test(n.props.testID??''));assert.equal(cards.length,row.content.props.expanded===false?0:section.items.length,`${profile}/${mode}/${section.id}: card count`);assert.ok(row.content.props.expanded===false||cards.length>=minimumItems(section.variant),`${profile}/${mode}/${section.id}: underfilled`);}
  const editor=find(nodes,'arts-lits-editor-picks'),market=find(nodes,'arts-lits-marketplace');assert.ok(nodes.indexOf(editor)<nodes.indexOf(market));
  const erows=flatten(editor);editorPicks.forEach((e,i)=>{const b=find(erows,`arts-lits-editor-pick-${i}`);assert.equal(b.props.accessibilityLabel,`${e[0]}, ${e[1]}`);assert.equal(b.props.style.alignItems,'baseline');assert.ok(b.props.style.minHeight>=44);});
  const filters=find(flatten(market),'arts-lits-marketplace-filters');assert.ok(filters.props.horizontal&&filters.props.nestedScrollEnabled);assert.equal(filters.props.removeClippedSubviews,false);assert.ok(filters.props.style.height>=44);
  for(const c of categories)find(flatten(filters),`arts-lits-filter-${c.toLowerCase()}`);
  const visible=connection==='live'||connection==='offline';const items=nodes.filter(n=>n.props.testID?.startsWith('arts-lits-product-'));assert.equal(items.length,visible?6:0,`${profile}/${connection}`);
  scenarios++;
}
width=390;fontScale=1;state=[];refs=[];scheduled.clear();let nodes=flatten(tree());for(const cat of categories){find(nodes,`arts-lits-filter-${cat.toLowerCase()}`).props.onPress();nodes=flatten(tree());const items=nodes.filter(n=>n.props.testID?.startsWith('arts-lits-product-'));const expected=catalog.filter(v=>cat==='All'||v[2]===cat).slice(0,6);assert.deepEqual(items.map(n=>n.props.testID.slice('arts-lits-product-'.length)).sort(),expected.map(v=>v[0]).sort());assert.equal(find(nodes,`arts-lits-filter-${cat.toLowerCase()}`).props.accessibilityState.selected,true);}
find(nodes,'arts-lits-filter-all').props.onPress();nodes=flatten(tree());textLink(nodes,'Load more works').props.onPress();nodes=flatten(tree());assert.equal(nodes.filter(n=>n.props.testID?.startsWith('arts-lits-product-')).length,12);assert.equal(nodes.some(n=>n.props.label==='Load more works'),false);
for(const [i,e] of editorPicks.entries()){find(nodes,`arts-lits-editor-pick-${i}`).props.onPress();nodes=flatten(tree());assert.equal(preview(nodes).stack.at(-1),e[0]);preview(nodes).close();nodes=flatten(tree());assert.equal(preview(nodes).stack.length,0);}
find(nodes,'arts-lits-product-p01').props.onPress();nodes=flatten(tree());assert.equal(preview(nodes).stack.at(-1),'p01');
assert.equal(rowsOf(find(nodes,'arts-lits-home-scroll')).at(-1).id,'footer');
// Verify immediate measured section jumps, pending layout, Home reset, and dock inset.
preview(nodes).close();nodes=flatten(tree());
const calls=[];const nativeList={scrollTo:x=>calls.push(x)};
let list=find(nodes,'arts-lits-home-scroll');list.props.ref.current=nativeList;
find(nodes,'arts-lits-section-editor').props.onLayout({nativeEvent:{layout:{y:2200}}});
find(nodes,'arts-lits-tab-explore').props.onPress();nodes=flatten(tree());assert.equal(preview(nodes).stack.at(-1),'Explore');
preview(nodes).open('Editor’s picks');nodes=flatten(tree());assert.equal(preview(nodes).stack.length,0);assert.deepEqual(calls.at(-1),{y:2200,animated:true});assert.equal(scheduled.size,0);
const callsBeforeJump=calls.length;preview(nodes).open('Marketplace');nodes=flatten(tree());assert.equal(calls.length,callsBeforeJump);
find(nodes,'arts-lits-section-market').props.onLayout({nativeEvent:{layout:{y:3400}}});assert.deepEqual(calls.at(-1),{y:3400,animated:true});assert.equal(scheduled.size,0);
find(nodes,'arts-lits-tab-home').props.onPress();assert.deepEqual(calls.at(-1),{y:0,animated:true});
for(const [tab,label] of [['artrium','Museum'],['library','Library']]){find(nodes,'arts-lits-tab-'+tab).props.onPress();nodes=flatten(tree());assert.equal(preview(nodes).stack.at(-1),label);preview(nodes).close();nodes=flatten(tree());}
find(nodes,'arts-lits-tab-bazaar').props.onPress();nodes=flatten(tree());assert.deepEqual(calls.at(-1),{y:3400,animated:true});
find(nodes,'arts-lits-tab-bazaar').props.onLongPress();nodes=flatten(tree());assert.equal(preview(nodes).stack.at(-1),'Me');preview(nodes).close();nodes=flatten(tree());
find(nodes,'arts-lits-bottom-nav').props.onLayout({nativeEvent:{layout:{height:90}}});nodes=flatten(tree());assert.ok(find(nodes,'arts-lits-home-scroll').props.contentContainerStyle.paddingBottom>=142);

// Sponsor opens the existing exhibition preview; no changes to admission or payment rules.
state=[];refs=[];nodes=flatten(tree());find(nodes,'arts-lits-sponsored-card').props.onPress();nodes=flatten(tree());assert.equal(preview(nodes).stack.at(-1),'Between Worlds');
for(const os of ['android','ios']){platform=os;state=[];refs=[];nodes=flatten(tree());assert.equal(find(nodes,'arts-lits-dock-position').props.style.bottom,18);const nav=find(nodes,'arts-lits-bottom-nav');const icons=flatten(nav).filter(n=>n.type==='LivingArtIcon');assert.deepEqual(icons.map(n=>n.props.name),['Home','Explore','Artrium','Library','Bazaar']);assert.equal(icons.every(n=>n.props.paused===false),true);}
assert.equal(validateLayout({schemaVersion:99,sections:[]}),defaultLayout);
const modified=validateLayout({schemaVersion:1,sections:[{id:'trending-art',enabled:false},{id:'market',enabled:false},{id:'trending-art',enabled:true},{id:'unknown',enabled:true}]});
assert.equal(modified.sections.find(x=>x.id==='trending').enabled,false);assert.equal(modified.sections.find(x=>x.id==='market').enabled,true);assert.equal(modified.sections.some(x=>x.id==='unknown'),false);
assert.equal(showDiscovery(discovery.find(x=>x.id==='comics'),'comics','personalized'),true);
assert.equal(showDiscovery(discovery.find(x=>x.id==='recently-viewed'),'new','showcase'),false);
state=[];refs=[];nodes=flatten(tree());preview(nodes).publishLayout(modified);nodes=flatten(tree());assert.equal(rowsOf(find(nodes,'arts-lits-home-scroll')).some(r=>r.id==='trending'),false);
preview(nodes).publishLayout(defaultLayout);preview(nodes).setDisplayMode('personalized');preview(nodes).setProfile('comics');nodes=flatten(tree());assert.ok(rowsOf(find(nodes,'arts-lits-home-scroll')).some(r=>r.id==='comics'));
// V9 mixed ranking and CMS contract: exact four disciplines, no fabricated limited tag, bidirectional movement, targeting and local lifecycle.
const {DiscoveryRow}=load('./DiscoveryRows');const {palettes}=load('./design');const trending=discovery.find(d=>d.id==='trending');assert.equal(trending.variant,'ranked');const clicked=[];const renderDiscovery=section=>flatten(DiscoveryRow({section,p:palettes.light,inset:21,small:false,language:'normal',open:x=>clicked.push(x)}));const rankNodes=renderDiscovery(trending);for(let i=0;i<4;i++){const n=find(rankNodes,`arts-lits-discovery-trending-${i}`);assert.equal(n.props.style.flexDirection,'row');n.props.onPress();assert.equal(clicked.at(-1),trending.items[i].target??`Discovery: ${trending.items[i].id}`);}for(const id of ['curated','emerging','events','poetry','comics']){const section=discovery.find(x=>x.id===id);const nodes=renderDiscovery(section);for(let i=0;i<section.items.length;i++)find(nodes,`arts-lits-discovery-${id}-${i}`);}assert.equal(trending.items.length,4);assert.deepEqual(trending.items.map(i=>i.caption.split(' · ')[0]),['Painting','Photography','Ceramics','Literature']);assert.ok(!discovery.flatMap(d=>d.items).some(i=>i.tag==='Limited'||i.tag==='Small batch'));
const original=validateLayout(defaultLayout);const idx=original.sections.findIndex(x=>x.id==='editor');const before=original.sections[idx-1].id,after=original.sections[idx+1].id;
assert.equal(moveSection(original,before,1).sections[idx].id,before);assert.equal(moveSection(original,after,-1).sections[idx].id,after);assert.equal(moveSection(original,'editor',1).sections[idx+1].id,'editor');assert.equal(moveSection(original,'editor',-1).sections[idx-1].id,'editor');assert.equal(validateLayout({...original,sections:original.sections.map(x=>x.id==='editor'?{...x,enabled:false}:x)}).sections.find(x=>x.id==='editor').enabled,true);
const rule={id:'trending',enabled:true,titles:{fr:'Tendances'},descriptions:{fr:'Classement exemple'},source:'manual',itemIds:[trending.items[2].id,trending.items[2].id,trending.items[0].id,'unknown'],itemCount:2,template:'book',regions:['HT'],audiences:['collector'],startsAt:'2026-01-01T00:00:00Z',endsAt:'2027-01-01T00:00:00Z',sponsored:true};
const constrained=validateLayout({...original,sections:original.sections.map(x=>x.id==='trending'?rule:x)}),entry=constrained.sections.find(x=>x.id==='trending');assert.equal(entry.template,'ranked');const malformed=validateLayout({...original,sections:original.sections.map(x=>x.id==='trending'?{...rule,startsAt:'bad'}:x)});assert.equal(malformed.sections.find(x=>x.id==='trending').enabled,false);assert.equal(entry.itemIds.length,2);assert.equal(entryEligible(entry,'collector','HT',Date.parse('2026-06-01')),true);assert.equal(entryEligible(entry,'collector','PH',Date.parse('2026-06-01')),false);assert.equal(entryEligible(entry,'reader','HT',Date.parse('2026-06-01')),false);assert.equal(entryEligible(entry,'collector','HT',Date.parse('2027-06-01')),false);const translated=resolveDiscovery(trending,entry,'fr');assert.equal(translated.title,'Tendances');assert.ok(translated.eyebrow.includes('Sponsored'));assert.equal(translated.items[0].id,trending.items[2].id);assert.equal(resolveDiscovery(trending,{...entry,itemIds:[]},'en').items.length,0);
state=[];refs=[];nodes=flatten(tree());assert.equal(preview(nodes).displayMode,'personalized');preview(nodes).previewLayout(constrained);nodes=flatten(tree());assert.equal(preview(nodes).displayMode,'cms');assert.equal(preview(nodes).layout.sections.find(x=>x.id==='trending').title,undefined);assert.ok(preview(nodes).draftLayout);preview(nodes).publishLayout(constrained);nodes=flatten(tree());assert.equal(preview(nodes).draftLayout,null);assert.ok(preview(nodes).canRollback);preview(nodes).rollbackLayout();nodes=flatten(tree());assert.equal(preview(nodes).layout.sections.find(x=>x.id==='trending').regions,undefined);
preview(nodes).setDisplayMode('personalized');preview(nodes).setProfile('new');nodes=flatten(tree());const omitted=discovery.find(d=>d.id!=='recently-viewed'&&!rowsOf(find(nodes,'arts-lits-home-scroll')).some(r=>r.id===d.id));assert.ok(omitted);preview(nodes).open('Section: '+omitted.id);nodes=flatten(tree());assert.equal(preview(nodes).stack.at(-1),'Explore section: '+omitted.id);for(const currency of ['USD','EUR','PHP','HTG'])assert.ok(sampleMoney(32,currency).includes(currency));
// V10 regression gates: unique item identity, actual image identity, minimums, full-home budget, independent quotation, migration and original assets.
const crypto=require('node:crypto');const newAssets=JSON.parse(fs.readFileSync(path.join(root,'v10-assets-manifest.json'),'utf8'));const originalAssets=JSON.parse(fs.readFileSync(path.join(root,'assets-manifest.json'),'utf8')).images;assert.equal(Object.keys(newAssets).length,19);const hashes=new Set(Object.values(originalAssets).map(x=>x.sha256));for(const [key,v] of Object.entries(newAssets)){const b=fs.readFileSync(path.join(root,'assets',v.file));assert.equal(b.length,v.bytes);assert.equal(crypto.createHash('sha256').update(b).digest('hex'),v.sha256);assert.ok(!hashes.has(v.sha256));hashes.add(v.sha256);assert.equal(v.isSample,true);assert.ok(v.origin.includes('Original procedural'));assert.ok(load('./assets').referenceAssets[key]);}const v102Assets=JSON.parse(fs.readFileSync(path.join(root,'v102-assets-manifest.json'),'utf8'));for(const [key,v] of Object.entries(v102Assets)){assert.ok(load('./assets').referenceAssets[key]);assert.ok(v.width>=500&&v.height>=400&&v.gitBlobSha.length===40);}
const v103Assets=JSON.parse(fs.readFileSync(path.join(root,'v103-assets-manifest.json'),'utf8'));for(const [key,v] of Object.entries(v103Assets)){const b=fs.readFileSync(path.join(root,'assets',v.file));assert.equal(b.length,v.bytes);assert.equal(crypto.createHash('sha1').update(Buffer.concat([Buffer.from(`blob ${b.length}\0`),b])).digest('hex'),v.gitBlobSha);assert.ok(load('./assets').referenceAssets[key]);}
const allItems=discovery.flatMap(d=>d.items);assert.equal(new Set(allItems.map(x=>x.id)).size,allItems.length);for(const i of allItems){assert.ok(i.id&&i.contentId&&i.assetId);assert.equal(i.assetId,canonicalAssetId(i.asset));assert.ok(i.isSample&&i.verification==='preview');assert.ok(originalAssets[i.asset]||newAssets[i.asset]||v102Assets[i.asset]||v103Assets[i.asset]);}assert.equal(new Set(allItems.filter(i=>i.asset.startsWith('v10-')).map(i=>i.asset)).size,19);
const sameTitle=[{...allItems[0],id:'unique-a',contentId:'unique-a',assetId:'img-a'},{...allItems[0],id:'unique-b',contentId:'unique-b',assetId:'img-b'}];assert.equal(distinctItems(sameTitle).length,2);assert.equal(distinctItems([sameTitle[0],{...sameTitle[1],assetId:'img-a'}]).length,1);assert.equal(canonicalAssetId('portrait'),canonicalAssetId('ceramics'));assert.equal(canonicalAssetId('books'),canonicalAssetId('gallery'));
for(const [profile] of profileOptions){const d=selectDiscovery(defaultLayout,profile,'personalized','HT','en');for(const section of d){assert.ok(section.items.length>=minimumItems(section.variant)||!!section.quote&&section.items.length===0);assert.equal(new Set(section.items.map(i=>i.assetId)).size,section.items.length);assert.equal(new Set(section.items.map(i=>i.contentId)).size,section.items.length);}}

const poetry=discovery.find(d=>d.id==='poetry');const noBooks=resolveDiscovery(poetry,{id:poetry.id,enabled:true,source:'manual',itemIds:[]},'en');assert.ok(noBooks.quote);assert.equal(noBooks.items.length,0);const quoteTree=renderDiscovery(noBooks);find(quoteTree,`arts-lits-quote-${poetry.quote.id}`);assert.equal(quoteTree.some(n=>n.props.testID==='arts-lits-discovery-poetry-0'),false);const edited=resolveDiscovery(poetry,{id:poetry.id,enabled:true,quote:{...poetry.quote,text:'Edited independent quote',isSample:true}},'en');assert.equal(edited.quote.text,'Edited independent quote');assert.equal(resolveDiscovery(poetry,{id:poetry.id,enabled:true,quote:null},'en').quote,undefined);
assert.equal(sampleDisclosure({...trending,isSample:false,items:trending.items.map(i=>({...i,isSample:false,verification:'verified'})),verification:'verified'}),undefined);assert.ok(sampleDisclosure(trending));assert.equal(discovery.find(d=>d.id==='poetry').title,'In verse');assert.equal(discovery.find(d=>d.id==='awards').title,'The literary selection');assert.equal(discovery.find(d=>d.id==='limited').title,'Collector’s editions');
const legacy=validateLayout({schemaVersion:2,maxDiscovery:6,sections:[{id:'poetry',enabled:true,source:'manual',itemIds:['Leaves of Grass']}]});assert.equal(legacy.schemaVersion,3);assert.equal(legacy.maxOptional,6);assert.equal(legacy.sections.find(x=>x.id==='poetry').itemIds[0],poetry.items[0].id);const hidden=validateLayout({...original,sections:original.sections.map(x=>x.id===before?{...x,enabled:false}:x)});const moved=moveSection(hidden,'editor',-1);const visibleOrder=x=>x.sections.filter(s=>s.enabled).map(s=>s.id);assert.equal(visibleOrder(moved).indexOf('editor'),visibleOrder(hidden).indexOf('editor')-1);assert.equal(visibleOrder(moveSection(moved,'editor',1)).indexOf('editor'),visibleOrder(hidden).indexOf('editor'));
// V10.1: human-readable internal routes, correct natural cover proportions, all required museum rows, actual visible-neighbor movement, history, and both asset credit sets.
for(const d of discovery){assert.equal(previewRouteTitle('Explore section: '+d.id),d.title);for(const item of d.items){assert.equal(titleFor('Discovery: '+item.id),item.title);assert.equal(discoveryItem(item.id).title,item.title);}}
assert.equal(titleFor('Discovery: invalid-id'),'Item unavailable');assert.equal(sectionTitle('floors'),'Walk the floors');assert.ok(destinations['Image credits'][0].includes('V8'));assert.ok(destinations['Image credits'][0].includes('V10/V10.1'));
const coverNodes=renderDiscovery(discovery.find(d=>d.id==='comics'));const comicCard=find(coverNodes,'arts-lits-discovery-comics-0');const coverNode=flatten(comicCard).find(n=>typeof n.type==='function'&&n.type.name==='Cover');assert.equal(coverNode.props.width,108);assert.equal(coverNode.props.height,135);const photoNode=flatten(coverNode.type(coverNode.props)).find(n=>typeof n.type==='function'&&n.type.name==='Photo');assert.equal(photoNode.props.fit,'contain');
const leaves=find(renderDiscovery(poetry),'arts-lits-discovery-poetry-0');const leavesCover=flatten(leaves).find(n=>typeof n.type==='function'&&n.type.name==='Cover');const leavesPhoto=flatten(leavesCover.type(leavesCover.props)).find(n=>typeof n.type==='function'&&n.type.name==='Photo');assert.equal(leavesPhoto.props.style.height,135);assert.ok(Math.abs(leavesPhoto.props.style.width/135-240/350)<1e-10);assert.equal(leavesPhoto.props.style.backgroundColor,'transparent');
const realSheet=load('./PreviewSheet.tsx').default;state=[];refs=[];nodes=flatten(tree());const sheetProps=preview(nodes);for(const section of discovery)for(const item of section.items){if(!item.target){state=[];refs=[];index=0;refIndex=0;const rendered=flatten(realSheet({...sheetProps,stack:['Discovery: '+item.id]}));const header=rendered.find(n=>n.props.accessibilityRole==='header');assert.equal(header.props.children,item.title);}}
const forced=validateLayout({...defaultLayout,sections:defaultLayout.sections.map(e=>['focus','floors','exhibitions'].includes(e.id)?{...e,enabled:false,regions:['US'],audiences:['new']}:e)});for(const id of ['focus','floors','exhibitions']){const e=forced.sections.find(x=>x.id===id);assert.ok(e.enabled);assert.equal(e.regions,undefined);assert.equal(e.audiences,undefined);}
state=[];refs=[];nodes=flatten(tree());const p101=preview(nodes);const expectedVisible=p101.visibleSectionIdsForLayout(defaultLayout);assert.deepEqual(expectedVisible,rowsOf(find(nodes,'arts-lits-home-scroll')).map(r=>r.id));const actualSet=new Set(expectedVisible);const editorPos=expectedVisible.indexOf('editor');for(const direction of [-1,1]){const afterMove=moveSection(defaultLayout,'editor',direction,actualSet);const actual=p101.visibleSectionIdsForLayout(afterMove);const expected=expectedVisible[editorPos+direction];if(expected&&!['market','footer'].includes(expected)){assert.equal(actual.indexOf('editor'),editorPos+direction);assert.equal(actual[editorPos],expected);}}
assert.equal(moveSection(defaultLayout,'gifting',1,new Set(['editor','market'])),defaultLayout);
// V10.2: priority selection remains valid even at a budget of four; hidden rows and manual shortages do not steal a slot.
const {defaultProfilePriorities,profilePriority}=load('./homeRegistry');
for(const [profile] of profileOptions){for(const sponsor of [false,true]){state=[];refs=[];nodes=flatten(tree());const ps=preview(nodes);ps.setProfile(profile);ps.setSponsor(sponsor);ps.publishLayout({...defaultLayout,maxOptional:4});ps.setDisplayMode('personalized');nodes=flatten(tree());const list=find(nodes,'arts-lits-home-scroll');const ids=rowsOf(list).map(r=>r.id);for(const id of defaultProfilePriorities[profile])assert.ok(ids.includes(id),`${profile} minimum budget: ${id}`);assert.equal(ids.filter(id=>!outsideOptionalBudget(id)).length,4);assert.equal(ids.includes('sponsored'),sponsor);}}
const custom=validateLayout({...defaultLayout,profilePriorities:{returning:['events','gifting','recommended','trending','market','unknown']}});assert.deepEqual(profilePriority(custom,'returning'),['events','gifting','recommended','trending']);assert.equal(profilePriority(custom,'new')[0],'discover');
state=[];refs=[];nodes=flatten(tree());preview(nodes).publishLayout(custom);preview(nodes).setDisplayMode('personalized');nodes=flatten(tree());for(const id of custom.profilePriorities.returning)assert.ok(rowsOf(find(nodes,'arts-lits-home-scroll')).some(r=>r.id===id));
const museumRows=selectDiscovery(defaultLayout,'museum','personalized','HT','en');assert.ok(museumRows.some(d=>d.id==='audio-guides'&&d.items.length===3));const memberRows=selectDiscovery(defaultLayout,'member','personalized','HT','en');assert.ok(memberRows.some(d=>d.id==='limited'&&d.items.length===3));
// V10.3: sponsorship bypasses only the organic budget, not schedule or targeting.
const fixedNow=Date.parse('2026-11-26T00:00:00Z');
let sponsorCases=0;
for(const [profile] of profileOptions)for(const budget of [4,5,6,7,8,9,10])for(const mode of ['personalized','showcase','cms'])for(const scenario of ['active','inactive','future','expired','audience-mismatch','region-mismatch']){
 state=[];refs=[];nodes=flatten(tree());const ps=preview(nodes);ps.setProfile(profile);ps.publishLayout({...defaultLayout,maxOptional:budget});ps.setDisplayMode(mode);ps.setSponsorScenario(scenario);nodes=flatten(tree());assert.equal(!!nodes.find(n=>n.props.testID==='arts-lits-sponsored-card'),scenario==='active');assert.equal(preview(nodes).sponsorAccess,scenario==='active');if(mode==='personalized'){const ids=rowsOf(find(nodes,'arts-lits-home-scroll')).map(r=>r.id);assert.ok(ids.filter(id=>!outsideOptionalBudget(id)).length<=budget);for(const id of defaultProfilePriorities[profile])assert.ok(ids.includes(id));}sponsorCases++;
}
for(const patch of [{enabled:false},{startsAt:'2026-11-27T00:00:00Z'},{endsAt:'2026-11-26T00:00:00Z'},{regions:['US']},{audiences:['new']}]){const layout={...defaultLayout,sections:defaultLayout.sections.map(x=>x.id==='sponsored'?{...x,...patch}:x)};assert.equal(sponsorEligible(layout,'returning','HT','active',fixedNow),false);}
assert.equal(sponsorEligible(defaultLayout,'returning','HT','active',fixedNow),true);
for(const d of discovery)for(const i of d.items)if(artworkAspectRatio(i.asset)){const dim=artworkSize(i.asset,208,156);assert.ok(Math.abs(dim.width/dim.height-artworkAspectRatio(i.asset))<1e-9);assert.ok(dim.width<=208+1e-9&&dim.height<=156+1e-9);}
const rec103=discovery.find(d=>d.id==='recommended'),neighbor103={...discovery.find(d=>d.id==='merchandise'),items:[{...rec103.items[2],alternateAssets:[]}]};const preferred103=preferNeighborImages([neighbor103,rec103],[neighbor103.id,rec103.id],defaultLayout,'personalized').find(d=>d.id===rec103.id);assert.equal(preferred103.items.length,rec103.items.length);assert.deepEqual(preferred103.items.map(i=>i.id),rec103.items.map(i=>i.id));assert.notEqual(preferred103.items[2].assetId,rec103.items[2].assetId);assert.equal(preferNeighborImages([neighbor103,rec103],[neighbor103.id,rec103.id],defaultLayout,'showcase')[1].items[2].asset,rec103.items[2].asset);
// B1: inspect rendered card slots, rather than just the helper calculations.
for(const id of ['recently-viewed','audio-guides','comics','poetry','recommended','limited']){
 const d=discovery.find(x=>x.id===id),tree=renderDiscovery(d);
 const slots=d.items.map((_,i)=>find(tree,`arts-lits-discovery-slot-${id}-${i}`));
 assert.equal(new Set(slots.map(n=>n.props.style.height)).size,1,id+' unequal image slots');
 for(const slot of slots){assert.equal(slot.props.style.backgroundColor,'transparent');assert.equal(slot.props.style.justifyContent,'center');const photo=flatten(slot).find(n=>typeof n.type==='function'&&n.type.name==='Photo');if(photo&&artworkAspectRatio(photo.props.asset)){const {width,height}=photo.props.style;assert.ok(Math.abs(width/height-artworkAspectRatio(photo.props.asset))<1e-9);assert.ok(height<=slot.props.style.height+1e-9);}}
}
const curatedB1=discovery.find(x=>x.id==='curated'),curatedNodesB1=renderDiscovery(curatedB1);
for(let i=1;i<curatedB1.items.length;i++){const slot=find(curatedNodesB1,`arts-lits-discovery-slot-curated-${i}`);assert.equal(slot.props.style.aspectRatio,1.4);assert.equal(slot.props.style.backgroundColor,'transparent');}
assert.equal(discoveryRailSlotHeight([],130,false),130);assert.equal(discoveryRailSlotHeight(discovery.find(d=>d.id==='recently-viewed').items,130,false),156);
for(const d of discovery)for(const i of d.items)for(const a of i.alternateAssets??[])assert.ok(load('./assets').referenceAssets[a],`Unknown alternate ${a}`);
console.log('B1: aligned rail/feature slots and mapped alternate assets verified.');
console.log('V10.3: '+sponsorCases+' sponsor scenarios, schedule/target eligibility, artwork aspect ratios, neighboring image preference without row loss.');
console.log('V10.2: row-local dedupe, actual card counts, four priority sections at minimum budget, configurable priority overrides, proportional legacy covers verified.');
// Full showcase remains available; all original fixtures and profile switches stay intact.
console.log('V10.1 regression gates passed: user-facing sheet titles, 4:5 covers, three history cards across non-new profiles, protected museum rows, visible-neighbor order, updated credits.');
console.log(`Native component-tree checks passed: ${scenarios} combinations of widths, text scales, profiles, connection states and sponsorship; all three editorial routes, seven filters, pagination, and product routing. Native rendering still requires device testing.`);

console.log('B3: ordinary native ScrollView, no touch timers or direction lock, immediate measured shortcuts verified.');

// B4: removal applies to all modes and legacy CMS layouts, without deleting Museum routes.
assert.ok(!sectionOrder.includes('museum-modes'));assert.ok(!requiredSections.has('museum-modes'));assert.ok(!defaultLayout.sections.some(e=>e.id==='museum-modes'));
const oldMuseumLayout=validateLayout({...defaultLayout,sections:[...defaultLayout.sections,{id:'museum-modes',enabled:true}]});assert.ok(!oldMuseumLayout.sections.some(e=>e.id==='museum-modes'));assert.ok(destinations.Museum.includes('Walk through the museum'));assert.ok(destinations.Museum.includes('Browse as gallery'));
console.log('B4: museum viewing options removed from homepage and CMS; Museum destinations preserved.');

// B5: exact uploaded HTML artwork, isolated to the museum hero.
assert.equal(crypto.createHash('sha256').update(fs.readFileSync(path.join(root,'assets/museum-hero-v6.svg'))).digest('hex'),'9dd30be59ddf54066e14a6e368c1f41f96032845ead30c66fe80fe1d1227d280');
state=[];refs=[];nodes=flatten(tree());const originalMuseumHero=find(nodes,'arts-lits-museum-original-illustration');const svgNode=flatten(originalMuseumHero).find(n=>n.type==='SvgXml');assert.ok(svgNode);assert.equal(svgNode.props.width,'100%');assert.equal(svgNode.props.height,'100%');assert.equal(svgNode.props.xml,fs.readFileSync(path.join(root,'assets/museum-hero-v6.svg'),'utf8'));assert.equal(originalMuseumHero.props.pointerEvents,'none');const museumPress=flatten(find(nodes,'arts-lits-section-museum-hero')).find(n=>n.props.accessibilityRole==='button');museumPress.props.onPress();nodes=flatten(tree());assert.equal(preview(nodes).stack.at(-1),'Museum');console.log('B5: original V6 museum illustration and hero route verified.');

// B7: use the editorial serif for the four labels; leave the dock alpha and routes unchanged.
for(const os of ['ios','android']){platform=os;state=[];refs=[];nodes=flatten(tree());const nav=find(nodes,'arts-lits-bottom-nav');assert.equal(nav.props.style.backgroundColor,'rgba(255,255,255,0.88)');for(const name of ['Explore','Artrium','Library','Bazaar']){const tab=find(nodes,'arts-lits-tab-'+name.toLowerCase());const label=flatten(tab).find(n=>n.type==='Text'&&n.props.children===name);assert.ok(label);assert.equal(label.props.style.fontFamily,load('./design').serif);}}
console.log('B7: editorial nav typography and existing dock opacity verified.');

// B8: uniform labeled-tab geometry, preserved Home center and no shifted hit targets.
for(const w of [320,350,375,390,430,460,600]){width=w;state=[];refs=[];nodes=flatten(tree());const nav=find(nodes,'arts-lits-bottom-nav');const home=find(nodes,'arts-lits-tab-home');const sw=Math.min(w,460),inner=sw-30,oldEye=Math.max(96,Math.min(122,sw*.29)),oldHome=(inner-oldEye)/4,gap=sw<=350?8:10;assert.equal(home.props.style.width,oldHome+gap);assert.equal(home.props.style.flex,0);const art=flatten(home).find(n=>n.props.pointerEvents==='none');assert.ok(Math.abs(home.props.style.width/2+art.props.style.transform[0].translateX-oldHome/2)<1e-9);for(const name of ['explore','artrium','library','bazaar']){const tab=find(nodes,'arts-lits-tab-'+name);assert.equal(tab.props.style.flex,1);assert.equal(tab.props.style.width,undefined);assert.equal(tab.props.style.transform,undefined);}assert.ok((inner-home.props.style.width)/4>=44);assert.equal(nav.props.style.backgroundColor,'rgba(255,255,255,0.88)');}
const dockArtwork=fs.readFileSync(path.join(root,'living-art/LivingArtIcon.tsx'),'utf8');assert.ok(dockArtwork.includes('Artrium:.728'));assert.ok(dockArtwork.includes('bazaarSaturation=0.58'));assert.ok(dockArtwork.includes('<G filter="url(#bazaar-editorial-saturation)">'));assert.ok(!dockArtwork.includes('!loaded&&<Image source={bazaarSource}'));console.log('B8: equal labeled-tab slots, unchanged Home center, smaller Artrium and approved Bazaar grade verified.');

// B15: fixed trigger, live theme colors, detail layer, and no capture fallback.
width=390;state=[];refs=[];nodes=flatten(tree());
const trigger=()=>find(nodes,'arts-lits-floating-quick-menu');
const quick=()=>nodes.find(n=>n.type==='ArtsLitsQuickMenu');
const openHomeMenu=()=>{trigger().props.onPress();nodes=flatten(tree());assert.equal(quick().props.visible,true);assert.equal(quick().props.inbox,testInbox);};
const headerNodes=flatten(find(nodes,'arts-lits-section-header'));
assert.ok(headerNodes.some(n=>n.props.name==='search'));
assert.ok(!headerNodes.some(n=>['bell','saved','more'].includes(n.props.name)));
assert.ok(!flatten(find(nodes,'arts-lits-home-scroll')).some(n=>n.props.testID==='arts-lits-floating-quick-menu'));
assert.equal(trigger().props.top,25);assert.equal(trigger().props.right,21);assert.equal(trigger().props.background,'#00635e');
for(const action of ['home','messages','notifications','wallet','activity','help','feedback','business']){openHomeMenu();quick().props.onAction(action);nodes=flatten(tree());assert.equal(quick(),undefined);}
assert.deepEqual(menuActions,['home','messages','notifications','wallet','activity','help','feedback','business']);
const head=find(nodes,'arts-lits-section-header');head.props.onLayout({nativeEvent:{layout:{y:0,height:77}}});const headline=find(nodes,'arts-lits-section-headline');headline.props.onLayout({nativeEvent:{layout:{y:120,height:131}}});openHomeMenu();quick().props.onAction('dark');nodes=flatten(tree());const homeSpill=()=>nodes.find(n=>n.type==='ThemeSpill');assert.ok(homeSpill());assert.equal(preview(nodes).preferences.theme,'light');for(const progress of [.15,.35,.65,.90]){homeSpill().props.clock.set(progress);nodes=flatten(tree());assert.equal(nodes.find(n=>n.type==='SpillPaper').props.clock.get(),progress);assert.equal(preview(nodes).preferences.theme,'light');assert.ok(find(nodes,'arts-lits-section-headline'));assert.ok(find(nodes,'arts-lits-museum-original-illustration'));assert.ok(find(nodes,'arts-lits-bottom-nav'));assert.equal(find(nodes,'arts-lits-home-scroll').props.scrollEnabled,undefined);const foreground=find(nodes,'arts-lits-live-foreground');assert.equal(foreground.props.collapsable,false);assert.equal(foreground.props.style.elevation,1);assert.ok(find(flatten(foreground),'arts-lits-home-scroll'));assert.ok(find(flatten(foreground),'arts-lits-museum-original-illustration'));assert.ok(find(flatten(foreground),'arts-lits-bottom-nav'));assert.ok(!flatten(foreground).some(n=>n.type==='SpillPaper'));}assert.equal(trigger().props.background,'#00635e');const completedClock=homeSpill().props.clock;completedClock.set(1);homeSpill().props.onDone();nodes=flatten(tree());assert.equal(completedClock.get(),1,'Keep complete coverage until the destination theme commits');assert.equal(homeSpill(),undefined);assert.equal(preview(nodes).preferences.theme,'dark');assert.equal(trigger().props.background,'#f0e9dd');assert.equal(trigger().props.color,'#142021');openHomeMenu();assert.equal(quick().props.dark,true);
quick().props.onAction('saved');nodes=flatten(tree());assert.equal(preview(nodes).stack.at(-1),'Saved');assert.equal(quick(),undefined);
preview(nodes).onOpenQuickMenu();nodes=flatten(tree());assert.equal(preview(nodes).quickMenuOverlay.props.inline,true);
preview(nodes).quickMenuOverlay.props.close();nodes=flatten(tree());assert.equal(preview(nodes).quickMenuOverlay,null);assert.equal(preview(nodes).stack.at(-1),'Saved');
preview(nodes).onOpenQuickMenu();nodes=flatten(tree());preview(nodes).quickMenuOverlay.props.onAction('dark');nodes=flatten(tree());const detailSpill=()=>nodes.find(n=>n.type==='ThemeSpill');assert.ok(detailSpill());detailSpill().props.clock.set(.5);nodes=flatten(tree());assert.equal(preview(nodes).wave.clock.get(),.5);assert.equal(preview(nodes).preferences.theme,'dark');assert.equal(preview(nodes).stack.at(-1),'Saved');detailSpill().props.onDone();nodes=flatten(tree());assert.equal(detailSpill(),undefined);assert.equal(preview(nodes).preferences.theme,'light');assert.equal(preview(nodes).stack.at(-1),'Saved');
preview(nodes).onOpenQuickMenu();nodes=flatten(tree());preview(nodes).quickMenuOverlay.props.onAction('orders');nodes=flatten(tree());assert.equal(preview(nodes).stack.at(-1),'My Orders');assert.equal(preview(nodes).quickMenuOverlay,null);
const detailProps=preview(nodes);state=[];refs=[];index=0;refIndex=0;const detailNodes=flatten(realSheet(detailProps));assert.ok(find(detailNodes,'arts-lits-detail-floating-quick-menu'));assert.equal(detailNodes.find(n=>n.type==='Modal').props.onRequestClose,detailProps.back);
const triggerSource=fs.readFileSync(path.resolve(root,'../../shared/quickMenu/FloatingQuickMenuButton.tsx'),'utf8');assert.ok(triggerSource.includes('QUICK_MENU_DOT_SIZES=[5,7,10]'));assert.ok(triggerSource.includes("position:'absolute'"));assert.ok(triggerSource.includes('width:49,height:42'));
console.log('B10: floating Quick Menu, unequal dots, detail overlay and theme/action return paths checked.');

// Only the transparent tap blocker is above content. No native capture/decoder fallback.
const spillSource=fs.readFileSync(path.join(root,'ThemeSpill.tsx'),'utf8');assert.ok(spillSource.includes('requestAnimationFrame(step)'));assert.ok(!spillSource.includes('withTiming'));assert.ok(spillSource.includes('spillPath(width,height,progress,lead)'));assert.ok(spillSource.includes('react-native-svg'));assert.ok(!spillSource.includes('spillBands'));assert.ok(spillSource.includes('cancelAnimationFrame(frame)'));assert.ok(spillSource.includes('return null;'));assert.ok(spillSource.includes('zIndex:0,elevation:0'));assert.ok(!spillSource.includes('elevation:30'));assert.ok(!spillSource.includes('captureRef'));assert.ok(!spillSource.includes('onFallback'));require('./verify-theme-spill.cjs');console.log('B15: progressive live palette frames, content retention, final colors and detail route assertions added.');

// B16: preserve the native foreground above the decorative background on every frame.
const homeSource=fs.readFileSync(path.join(root,'ArtsLitsHomeScreen.tsx'),'utf8'),detailSource=fs.readFileSync(path.join(root,'PreviewSheet.tsx'),'utf8');assert.ok(homeSource.includes("zIndex:1,elevation:0,backgroundColor:'transparent'"));assert.ok(detailSource.includes("zIndex:1,elevation:0,backgroundColor:'transparent'"));assert.ok(!homeSource.includes("pointerEvents={spillTarget?'none':'auto'}"));assert.ok(!detailSource.includes("pointerEvents={props.themeTransitioning?'none':'auto'}"));assert.ok(!homeSource.includes('scrollEnabled='));assert.ok(!detailSource.includes('scrollEnabled='));console.log('B16: foreground/background layering stays intact while scrolling remains enabled.');

// Smooth vector paper stays isolated beneath the independently stacked content.
const paper=load('./ThemeSpill.tsx').SpillPaper;
for(const progress of [.05,.25,.5,.75,.95,1]){
 const background=paper({width:390,height:844,progress,color:'#142021'}),n=flatten(background);
 assert.equal(background.props.pointerEvents,'none');assert.equal(background.props.collapsable,false);
 assert.equal(n.filter(v=>v.type==='View').length,1,'No rectangle strips along the waterline');
 const svg=n.find(v=>v.type==='Svg'),paths=n.filter(v=>v.type==='Path');
 if(progress<1){assert.ok(svg);assert.equal(svg.props.viewBox,'0 0 390 844');assert.equal(svg.props.pointerEvents,'none');assert.equal(paths.length,load('./themeSpillGeometry').SPILL_EDGE_LAYERS.length);for(const path of paths){assert.ok(path.props.d.includes('C'));assert.ok(!/NaN|Infinity/.test(path.props.d));}}
 else {assert.equal(svg,undefined);assert.equal(background.props.style[1].backgroundColor,'#142021');}
}
assert.ok(detailSource.includes('testID="arts-lits-detail-live-foreground"'));assert.ok(detailSource.includes('elevation:panelWave?1:0'));console.log('Smooth vector waterline and stable foreground layering checked.');

// The headless clock belongs to the root, so opening/closing a detail during
// a spill preserves progress instead of mounting another clock in the modal.
state=[];refs=[];nodes=flatten(tree());openHomeMenu();quick().props.onAction('dark');nodes=flatten(tree());
homeSpill().props.clock.set(.4);nodes=flatten(tree());preview(nodes).open('Explore');nodes=flatten(tree());
assert.equal(nodes.filter(n=>n.type==='ThemeSpill').length,1);assert.equal(preview(nodes).wave.clock.get(),.4);assert.equal(preview(nodes).themeTransitioning,true);
const scrollingDetailProps=preview(nodes);index=0;refIndex=0;state=[];refs=[];
const scrollingDetail=flatten(realSheet(scrollingDetailProps));assert.equal(find(scrollingDetail,'arts-lits-detail-scroll').props.scrollEnabled,undefined);
console.log('Active spill: homepage/detail scrolling enabled and a single root clock retained across navigation.');

require('./verify-native-spill.cjs');

require('./living-art/verify-home-handoff.cjs');

// B21: lazy compact cultural sections and unchanged finite marketplace.
const {expandableDiscoveryIds,discoveryExpanded}=load('./homeRegistry');assert.equal(expandableDiscoveryIds.length,6);
for(const id of expandableDiscoveryIds){assert.ok(sectionOrder.includes(id));assert.equal(outsideOptionalBudget(id),false);assert.equal(discoveryExpanded(id,defaultLayout,'personalized',{}),id==='made-in-haiti');assert.equal(discoveryExpanded(id,defaultLayout,'showcase',{}),true);const d=discovery.find(x=>x.id===id);assert.ok(d.items.every(i=>i.isSample));assert.notEqual(resolveDiscovery(d,{id,enabled:true},'ht').title,d.title);}
state=[];refs=[];nodes=flatten(tree());preview(nodes).setDisplayMode('showcase');nodes=flatten(tree());for(const id of expandableDiscoveryIds){let row=rowsOf(find(nodes,'arts-lits-home-scroll')).find(r=>r.id===id);assert.equal(row.content.props.expanded,true);row.content.props.onToggle();nodes=flatten(tree());row=rowsOf(find(nodes,'arts-lits-home-scroll')).find(r=>r.id===id);assert.equal(row.content.props.expanded,false);const collapsed=flatten(row.content.type(row.content.props));assert.ok(!collapsed.some(n=>n.type==='Photo'||n.type==='Image'));assert.equal(find(collapsed,'arts-lits-expand-'+id).props.accessibilityState.expanded,false);assert.ok(find(nodes,'arts-lits-marketplace'));row.content.props.onToggle();nodes=flatten(tree());}assert.equal(catalog.length,12);console.log('B21: six cultural sections, lazy collapse and finite marketplace contract checked.');

 {
// B27: compact mode preserves core, sponsorship, finite marketplace and restores the same preference.
 state=[];refs=[];nodes=flatten(tree());const compactBefore=rowsOf(find(nodes,'arts-lits-home-scroll')).map(r=>r.id);
 find(nodes,'arts-lits-editorial-density').props.onPress();nodes=flatten(tree());const compactIds=rowsOf(find(nodes,'arts-lits-home-scroll')).map(r=>r.id);assert.deepEqual(compactIds,compactBefore.filter(outsideOptionalBudget));assert.ok(preview(nodes).preferences.home.compact);assert.ok(find(nodes,'arts-lits-marketplace'));assert.ok(find(nodes,'arts-lits-tab-bazaar'));
 find(nodes,'arts-lits-editorial-density').props.onPress();nodes=flatten(tree());assert.deepEqual(rowsOf(find(nodes,'arts-lits-home-scroll')).map(r=>r.id),compactBefore);assert.equal(preview(nodes).preferences.home.compact,false);
 find(nodes,'arts-lits-save-p01').props.onPress();nodes=flatten(tree());assert.ok(preview(nodes).preferences.saved.includes('p01'));assert.equal(find(nodes,'arts-lits-save-p01').props.accessibilityState.selected,true);
 find(nodes,'arts-lits-save-p01').props.onPress();nodes=flatten(tree());assert.ok(!preview(nodes).preferences.saved.includes('p01'));
 preview(nodes).setConnection('loading');nodes=flatten(tree());assert.ok(find(nodes,'arts-lits-marketplace-skeleton'));assert.ok(!nodes.some(n=>n.props.testID?.startsWith('arts-lits-product-')));
 preview(nodes).setConnection('offline');nodes=flatten(tree());assert.ok(find(nodes,'arts-lits-product-p01'));textLink(nodes,'Retry catalog');
 const {normalizeHomePreferences,rememberDiscovery,defaultHomePreferences}=load('./model');assert.deepEqual(normalizeHomePreferences({compact:true,expanded:{'made-in-haiti':false,market:false},category:'Books',recentSections:['voices-of-haiti','voices-of-haiti','unknown']}),{compact:true,expanded:{'made-in-haiti':false},category:'Books',recentSections:['voices-of-haiti']});
 assert.equal(rememberDiscovery(defaultHomePreferences,'market'),defaultHomePreferences);
 assert.deepEqual(rememberDiscovery(defaultHomePreferences,'voices-of-haiti').recentSections,['voices-of-haiti']);
 for(const id of ['made-in-haiti','behind-the-craft','voices-of-haiti','roots-heritage'])for(const i of discovery.find(d=>d.id===id).items){assert.ok(i.editorialSource.url.startsWith('https://'));assert.ok(i.isSample);assert.ok(i.caption.includes('illustration'));}
 console.log('B27: compact mode, saved cards, source references, skeleton, offline retry and preference normalization.');

}
