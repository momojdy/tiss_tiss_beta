// Lightweight React host harness: executes actual homepage and fixture warehouse callbacks, never renders the 3D canvas.
const fs=require('fs'),path=require('path'),ts=require('typescript');
module.exports=function homepageHarness(options={}){
 const slots=new Map(),cache=new Map(),events=[];let frame,index=0,root;let mode='light';
 const effects=new Map(),timers=new Map();let pending=[],seen=new Set(),clock=0,nextTimer=0,dirty=false,disposed=false;
 const schedule=(fn,delay,repeat=false)=>{const id=++nextTimer;timers.set(id,{fn,due:clock+delay,delay,repeat});return id;};
 const clear=id=>timers.delete(id);
 const effect=(fn,deps)=>{if(!options.timers)return;const key=frame+':'+index++;seen.add(key);const prior=effects.get(key);if(!prior||!deps||!prior.deps||deps.length!==prior.deps.length||deps.some((v,i)=>!Object.is(v,prior.deps[i])))pending.push(()=>{prior?.cleanup?.();effects.set(key,{deps,cleanup:fn()});});};
 const React={Fragment:({children})=>children,createElement:(type,props,...children)=>({type,props:props||{},children:children.length===1?children[0]:children.length?children:props?.children??[]}),createContext:value=>{const ctx={value};ctx.Provider={context:ctx};return ctx;},useContext:ctx=>ctx.value,useState:initial=>{const owner=frame,key=index++;if(!slots.has(owner))slots.set(owner,[]);const list=slots.get(owner);if(!(key in list))list[key]=typeof initial==='function'?initial():initial;return [list[key],value=>{const next=typeof value==='function'?value(list[key]):value;if(!Object.is(next,list[key])){list[key]=next;dirty=true;}}];},useRef:initial=>React.useState(()=>({current:initial}))[0],useEffect:effect,useMemo:fn=>fn(),useCallback:fn=>fn};
 const rn={};for(const name of ['View','Text','Pressable','Image','TextInput','ScrollView','Modal','StatusBar','KeyboardAvoidingView','RefreshControl','Switch'])rn[name]=name;
 rn.ActivityIndicator='ActivityIndicator';rn.FlatList=({data,renderItem,...props})=>React.createElement('FlatListHost',props,...data.map((item,index)=>renderItem({item,index})));
 rn.BackHandler={addEventListener:()=>({remove(){}})};rn.Alert={alert:(...args)=>events.push({alert:args})};rn.AppState={currentState:'active',addEventListener:()=>({remove(){}})};
 rn.AccessibilityInfo={isReduceMotionEnabled:async()=>true,addEventListener:()=>({remove(){}})};
 rn.StyleSheet={create:x=>x,absoluteFill:{}};rn.Platform={OS:'ios'};rn.useWindowDimensions=()=>({width:390,height:844});rn.Animated={Value:class{interpolate(){return 0;}},View:'AnimatedView',timing:()=>({start:done=>done?.({finished:true})})};rn.Easing={in:x=>x,out:x=>x,cubic:()=>0};
 function load(file){file=path.resolve(file);if(cache.has(file))return cache.get(file).exports;const module={exports:{}};cache.set(file,module);const source=ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.React,target:ts.ScriptTarget.ES2020}}).outputText;
 new Function('require','module','exports','setTimeout','clearTimeout','setInterval','clearInterval',source)(name=>{
  if(name==='react')return {...React,__esModule:true,default:React};if(name==='react-native')return rn;
  if(name==='react-native-safe-area-context')return {SafeAreaProvider:({children})=>children,useSafeAreaInsets:()=>({top:0,bottom:0,left:0,right:0})};
  if(name==='react-native-webview')return {WebView:'WebView'};
  if(name==='expo-screen-capture')return {usePreventScreenCapture:()=>{}};
  if(name==='@react-native-masked-view/masked-view')return {__esModule:true,default:'MaskedView'};
  if(name==='react-native-svg')return {__esModule:true,default:'Svg',...Object.fromEntries(['Path','G','Circle','Rect','Defs','LinearGradient','Stop','Line','Polyline'].map(x=>[x,x]))};
  if(name.endsWith('/useFeaturePalette'))return {useFeaturePalette:()=>({}),usePaletteDocument:()=>({schema:1,baseVersion:0,features:{}})};
  if(options.warehouse&&name==='react-native-qrcode-svg')return {__esModule:true,default:'QRCode'};
  if(options.warehouse&&name==='expo-clipboard')return {setStringAsync:async()=>true};
  if(options.warehouse&&name==='expo-image')return {Image:'Image'};
  if(options.warehouse&&name==='./KonsolissPaymentAccount')return {__esModule:true,default:()=>React.createElement('View',{accessibilityLabel:'Shared payment account boundary'})};
  if(name==='../../lib/supabase')return {supabase:new Proxy({},{get:()=>{throw Error('Fixture tried live network')}})};
  if(name.endsWith('/useFeatureTheme'))return {useFeatureTheme:()=>({dark:mode==='dark',toggle:()=>{mode=mode==='dark'?'light':'dark';events.push('theme');},error:null})};
  if(name.endsWith('/useUnreadSummary'))return {useUnreadSummary:()=>({notifications:0,messages:0,notificationColor:'#BD279F',messageColor:'#BD279F',status:'ready',retry:()=>events.push('retry')})};
  if(name==='./useKonsolissCopy')return {useKonsolissHomepageContent:()=>({copy:options.copy??catalog.konsolissLocaleDefaults(options.locale??'en'),images:{},locale:options.locale??'en',status:'ready',accountId:'fixture'})};
  if(name==='./useCurrentKonsolissContainer')return {useCurrentKonsolissContainer:()=>options.failed?{kind:'unavailable'}:options.empty||options.reservedOnly?{kind:'unassigned'}:{kind:'assigned',number:'KS-TEST',status:'filling'},currentKonsolissContainerLabel:(v,c)=>v.kind==='assigned'?v.number+' · '+c['status.filling']:c['status.unassigned']};
  if(name==='./useKonsolissAssignedContainers')return {useKonsolissAssignedContainers:()=>({containers:options.empty||options.failed||options.reservedOnly?[]:[{id:'c',number:'KS-TEST',status:'filling',demo:false}],state:options.failed||options.assignmentUnavailable?'unavailable':'ready'})};
  if(name==='./useKonsolissLoadProgress')return {useKonsolissLoadProgress:()=>options.snapshot?load(path.join(base,'konsolissLoadModel.ts')).parseKonsolissHomeSnapshot(options.snapshot):options.failed?{kind:'unavailable'}:options.empty?{kind:'unrecorded'}:(options.reservedOnly||options.assignedZero)?{kind:'recorded',progress:{reservedCbm:1,sentCbm:0,loadedCbm:0,inboundCbm:0,allocatedCbm:0,atWarehouseOrInTransitCbm:0,sentNotLoadedCbm:0,reservedNotSentCbm:1,loadedPercent:0}}:{kind:'recorded',progress:{reservedCbm:2,sentCbm:1,loadedCbm:0.5,inboundCbm:0.3,allocatedCbm:0.8,atWarehouseOrInTransitCbm:0.2,sentNotLoadedCbm:0.5,reservedNotSentCbm:1,loadedPercent:40}}};
  if(name==='./useKonsolissContainerOccupancy')return {useKonsolissContainerOccupancy:()=>options.empty||options.failed||options.unverified||options.reservedOnly?null:options.assignedZero?{containerType:'40HQ',capacityCbm:68,loadedCbm:25,otherCargoCbm:25,yourSpaceCbm:0,yourAllocatedCbm:0,freeCbm:43}:{containerType:'40HQ',capacityCbm:68,loadedCbm:51.7,otherCargoCbm:51.2,yourSpaceCbm:0.5,yourAllocatedCbm:0.8,freeCbm:16.3}};
  if(name==='../../shared/messaging/ConversationMessageActions')return {MessageActionMenu:()=>null};
  if(name==='expo-clipboard')return {hasUrlAsync:async()=>false,getStringAsync:async()=>''};
  // This suite exercises the homepage boundary, not the separate booking screen or payment API.
  if(name==='./KonsolissBookSpace')return {__esModule:true,default:()=>React.createElement('View',{accessibilityLabel:'Konsoliss booking screen test boundary'})};
  // Sourcing+ real screens use a fixture-only boundary here, never Supabase or storage.
  if(name==='./sourcing/api')return {sourcingApi:{list:async()=>[],detail:async()=>{throw Error('Fixture only')},submit:async()=>{throw Error('Fixture only')},message:async()=>{throw Error('Fixture only')},transition:async()=>{throw Error('Fixture only')},pickPhoto:async()=>null}};
  // Keep Hub navigation and forms real, replace only its account/network boundary.
  if(name==='./hub/api'){
   const {previewHubApi,emptyHub}=load(path.join(base,'hub/model.ts'));
   return {hubApi:{...previewHubApi,load:async()=>emptyHub(),createTicket:async(owner,subject,message,id)=>{events.push({owner,id,subject,message});if(options.supportFails)throw Error('offline');}}};
  }
  if(name==='./konso/api')return {konsoApi:{snapshot:async()=>({summary:null,containers:[],unassigned:[],offers:[],allocation_reconciled:true}),packages:async()=>{throw Error('Fixture tried live packages');}}};
  if(name==='./supportApi')return {supportRequestId:()=> 'test-request',sendKonsolissSupport:async(id,subject,message)=>{events.push({id,subject,message});if(options.supportFails)throw Error('offline');return 'TEST-TICKET';}};
  if(name.endsWith('.png'))return name;
  if(name.startsWith('.')){const full=path.resolve(path.dirname(file),name);return load(fs.existsSync(full+'.tsx')?full+'.tsx':full+'.ts');}
  throw Error('Unexpected dependency '+name);
 },module,module.exports,options.timers?(fn,delay)=>schedule(fn,delay):setTimeout,options.timers?clear:clearTimeout,options.timers?(fn,delay)=>schedule(fn,delay,true):setInterval,options.timers?clear:clearInterval);return module.exports;
 }
 const base=path.resolve(__dirname,'../../src/screens/Konsoliss');const catalog=load(path.join(base,'cms/catalog.ts'));const oldDemo=process.env.EXPO_PUBLIC_KONSOLISS_DEMO;process.env.EXPO_PUBLIC_KONSOLISS_DEMO='1';let Homepage;try{Homepage=load(path.join(base,options.checkout?'KonsolissCheckout.tsx':options.warehouse?'KonsolissWarehouse.tsx':'konsolissHomeScreen.tsx')).default;}finally{if(oldDemo===undefined)delete process.env.EXPO_PUBLIC_KONSOLISS_DEMO;else process.env.EXPO_PUBLIC_KONSOLISS_DEMO=oldDemo;}
 function render(node,where='root'){
  if(node==null||typeof node==='boolean')return null;if(typeof node!=='object')return node;if(Array.isArray(node))return node.map((n,i)=>render(n,where+'.'+i));
  if(node.type?.context){const ctx=node.type.context,old=ctx.value;ctx.value=node.props.value;const output=render(node.children,where+'.provider');ctx.value=old;return output;}
  if(typeof node.type==='function'){const oldFrame=frame,oldIndex=index;frame=where+':'+node.type.name;index=0;const child=node.type({...node.props,children:node.children});const output=render(child,where+'.component');frame=oldFrame;index=oldIndex;return output;}
  if(node.type==='Modal'&&node.props.visible===false)return null;
  if(node.type==='ScrollView'&&node.props.ref)node.props.ref.current={scrollTo:args=>events.push({scroll:args})};
  return {...node,children:render(node.children,where+'.children')};
 }
 const text=node=>node==null?'':Array.isArray(node)?node.map(text).join(''):typeof node==='object'?text(node.children):String(node);
 const all=(node,predicate)=>node==null?[]:Array.isArray(node)?node.flatMap(n=>all(n,predicate)):typeof node==='object'?[...(predicate(node)?[node]:[]),...all(node.children,predicate)]:[];
 const renderRoot=()=>{const node=React.createElement(Homepage,options.checkout?{snapshot:options.checkout,t:{bg:'#FFFBD4',tx:'#2B1210',mu:'#8A7166',ac:'#A90E02',inp:'#FFF9DF',bd:'#E8D5B5'},tx:(_key,fallback)=>fallback,destination:'Haiti · Port-au-Prince',goods:'General',cards:options.cards??[],onBack:()=>events.push('back'),onFinish:()=>events.push('finish'),onRefresh:()=>events.push('refresh'),onOpenWallet:()=>events.push('wallet'),onAddCard:()=>events.push('addcard'),busy:false,notice:''}:options.warehouse?{fixtureOnly:true,initialPieceId:options.initialPieceId,initialPage:options.initialPieceId?undefined:options.page||'list',onBack:()=>events.push('back'),onBook:()=>events.push('book')}:{onBack:()=>events.push('back'),onUniversalAction:action=>events.push(action)});if(options.previewIndex===undefined){root=render(node);return;}const ctx=load(path.join(base,'KonsolissContent.tsx')).KonsolissContentContext;root=render(React.createElement(ctx.Provider,{value:{copy:options.copy??catalog.konsolissLocaleDefaults(options.locale??'en'),images:{},previewIndex:options.previewIndex}},node));};
 const update=()=>{if(disposed)return;let passes=0;do{if(++passes>20)throw Error('Effect render loop');dirty=false;seen=new Set();pending=[];renderRoot();if(options.timers){for(const [key,value] of effects)if(!seen.has(key)){value.cleanup?.();effects.delete(key);}const run=pending;pending=[];run.forEach(fn=>fn());}}while(options.timers&&dirty);};
 const advance=ms=>{const end=clock+ms;for(;;){const next=[...timers.entries()].filter(([,v])=>v.due<=end).sort((a,b)=>a[1].due-b[1].due||a[0]-b[0])[0];if(!next)break;const [id,t]=next;clock=t.due;if(t.repeat)t.due+=t.delay;else timers.delete(id);t.fn();update();}clock=end;};
 const dispose=()=>{disposed=true;for(const v of effects.values())v.cleanup?.();effects.clear();};update();
 return {events,advance,dispose,parseCheckoutCards:(raw)=>load(path.join(base,'KonsolissCheckout.tsx')).parseCheckoutCards(raw),timerCount:()=>timers.size,byId:id=>all(root,n=>n.props.testID===id),webviews:()=>all(root,n=>n.type==='WebView'),text:()=>text(root),find:(label)=>all(root,n=>n.props.accessibilityLabel===label),buttons:label=>all(root,n=>n.type==='Pressable'&&text(n).trim()===label),click:node=>{if(!node)throw Error('Control not found');node.props.onPress({stopPropagation(){}});update();},type:(label,value)=>{const node=all(root,n=>n.type==='TextInput'&&n.props.accessibilityLabel===label)[0];if(!node)throw Error('Input not found '+label);node.props.onChangeText(value);update();},update};
};

