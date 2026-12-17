const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),ts=require('typescript'),React=require('react');
const file='src/features/Goodies/GoodiesApp.tsx',ast=ts.createSourceFile(file,fs.readFileSync(file,'utf8'),99,true),declaration=ast.statements.find(n=>ts.isFunctionDeclaration(n)&&n.name?.text==='GoodiesApp');
const navigation={exports:{}};
vm.runInNewContext(ts.transpileModule(fs.readFileSync('src/shared/ui/bottomNavigation.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText,{exports:navigation.exports});
function render(route,error=false,options={}){let stateIndex=0;const S={accountId:'b',stack:[{r:route,u:1}],notifs:[],serverUnread:0,orders:[{id:'private-old-order'}],pf:{n:'private-old-account'},goodiesAccess:{status:'suspended',reason:'private-old-restriction'}};if(options.carousel&&options.hydrated)S.goodiesAccess={status:'active'};const tags=new Set();function find(n){if(ts.isJsxOpeningElement(n)||ts.isJsxSelfClosingElement(n))tags.add(n.tagName.getText(ast));ts.forEachChild(n,find);}find(declaration);const module={exports:{}};
 const context={module,exports:module.exports,BOTTOM_NAV_CLEARANCE:navigation.exports.BOTTOM_NAV_CLEARANCE,React,Date,Platform:{OS:'android'},S,TABS:['home','cats','orders','cart'],NOCB:['addresses','orders','payments','checkout','profile'],FOOTED:['checkout'],useGoodies(){},useEffect(){},useMemo:fn=>fn(),useRef:initial=>({current:initial}),useState:initial=>{const index=stateIndex++;return[index===0?options.sheet||null:index===2?!!options.loaded:index===5?error:index===7?!!options.hydrated:initial,()=>{}];},useTheme:()=>({bg:'#fff',mut:'#333'}),useSafeAreaInsets:()=>({top:0,bottom:0}),reset:r=>S.stack=[{r,u:1}],push:(r,p)=>S.stack.push({r,p,u:2}),cur:()=>S.stack.at(-1),ui:{},label:(_id,text)=>text,tr:key=>key,PanResponder:{create:()=>({panHandlers:{}})},Animated:{Value:class{setValue(){}},View:'AnimatedView'},cnt:()=>1,totals:()=>({total:12345}),money:n=>'$'+n,A:{},...Object.fromEntries([...tags].filter(t=>!t.includes('.')).map(t=>[t,t]))};
 vm.runInNewContext(ts.transpileModule(declaration.getText(ast)+'\nmodule.exports=GoodiesApp;',{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText,context);
 return module.exports({initialRoute:options.carousel?undefined:route,onExit:options.carousel?()=>{}:undefined});
}
const elements=(node,out=[])=>{if(Array.isArray(node))node.forEach(n=>elements(n,out));else if(node&&typeof node==='object'){out.push(node);elements(node.props?.children,out);}return out;};
const text=node=>Array.isArray(node)?node.map(text).join(' '):node&&typeof node==='object'?text(node.props?.children):typeof node==='string'?node:'';
test('ordinary Goodies destinations retain their privacy gate without a branded loading screen',()=>{
 for(const route of ['addresses','orders','payments','profile','checkout','settings','favs:stores','promos','groupinvite:ABC12345']){const tree=render(route);assert.notEqual(tree.props.accessibilityRole,'progressbar',route);assert.ok(!elements(tree).some(e=>['Account','Orders','Checkout','Image','ActivityIndicator'].includes(e.type)),route);assert.doesNotMatch(text(tree),/private-old|Loading Goodies|Opening store|Getting everything ready/);}
});
test('failed account hydration exposes retry without a previous account restriction, cart or private page',()=>{
 const tree=render('home',true),visible=text(tree);assert.match(visible,/Goodies could not load/);assert.doesNotMatch(visible,/private-old|Your cart|12345/);assert.ok(elements(tree).some(e=>e.type==='Cta'&&e.props.label==='Try again'));
});

test('a native sheet can render only for the account that opened it',()=>{
 for(const accountId of ['a','b']){const value={kind:'ctform',privatePhone:'synthetic-owned-phone'};const tree=render('addresses',false,{loaded:true,sheet:{accountId,value}}),sheet=elements(tree).find(e=>e.type==='Sheets');if(accountId==='a')assert.ok(!sheet?.props.sheet);else assert.equal(sheet.props.sheet,value);}
});


test('restricted customers cannot open new Goodies shopping routes but retain history and recovery',()=>{
 for(const route of ['home','cart','checkout','reviews','flashdeals','grouporder']){
  const tree=render(route,false,{loaded:true});
  assert.match(text(tree),/Goodies access temporarily suspended/,route);
 }
 for(const route of ['orders','track','help-pay','help','addresses']){
  const tree=render(route,false,{loaded:true});
  assert.doesNotMatch(text(tree),/Goodies access temporarily suspended/,route);
 }
});

test('carousel entry has no branded loading screen and does not expose an unhydrated account',()=>{
 const tree=render('home',false,{carousel:true});assert.notEqual(tree.props.accessibilityRole,'progressbar');assert.ok(!elements(tree).some(e=>['ActivityIndicator','Image','Orders','Account','Checkout'].includes(e.type)));const home=elements(tree).find(e=>e.type==='HomeHydrating');assert.ok(home);assert.equal(typeof home.props.onExit,'function');assert.doesNotMatch(text(tree),/private-old|12345|Getting everything ready|Loading Goodies/);
});
test('carousel entry displays Home as soon as owned local state is restored while remote loading continues',()=>{
 const tree=render('home',false,{carousel:true,hydrated:true});assert.ok(elements(tree).some(e=>e.type==='Home'));assert.ok(elements(tree).some(e=>e.props?.pointerEvents==='box-none'&&e.props.style?.bottom===navigation.exports.BOTTOM_NAV_CLEARANCE+9));assert.doesNotMatch(text(tree),/Getting everything ready|Loading Goodies/);
});
test('ordinary account destinations are usable after owned local hydration without waiting for remote startup',()=>{
 for(const route of ['orders','payments','addresses','profile','settings']){
  const tree=render(route,false,{hydrated:true});assert.ok(elements(tree).some(e=>['Account','Orders'].includes(e.type)),route);assert.doesNotMatch(text(tree),/Loading Goodies|Opening store|Getting everything ready/);
 }
});

test('the branded loading screen is confined to a shared-shop message destination',()=>{
 const tree=render('store:synthetic-shared-store');assert.equal(tree.props.accessibilityRole,'progressbar');assert.match(text(tree),/Opening store/);assert.ok(elements(tree).some(e=>e.type==='Image'));
});

test('carousel startup failure retains Back and Retry',()=>{const tree=render('home',true,{carousel:true});assert.ok(elements(tree).some(e=>e.type==='Cta'&&e.props.label==='Back'));assert.ok(elements(tree).some(e=>e.type==='Cta'&&e.props.label==='Try again'));});

test('Home hydration surface has no private data or shopping actions; category rail has 3dp padding',()=>{const src=fs.readFileSync('src/features/Goodies/screens/Browse.tsx','utf8');const shell=src.slice(src.indexOf('function HomeHydrating('),src.indexOf('export function Home('));assert.ok(shell.length>0);assert.doesNotMatch(shell,/\bS\.|\bSTB\b|\bIT\b|\bST\b|addr\(|ActivityIndicator|go\(/);assert.match(fs.readFileSync('src/features/Goodies/GoodiesApp.tsx','utf8'),/ordinaryHomeEntry && !accountHydrated[\s\S]*?<HomeHydrating onExit=\{onExit\}/);assert.match(src,/marginTop: 18,paddingTop: 3/);});
