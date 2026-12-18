const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
function load(path,deps={}){
 const m={exports:{}};
 const code=ts.transpileModule(read(path),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020,jsx:ts.JsxEmit.React}}).outputText;
 new Function('require','module','exports',code)(name=>{assert.ok(name in deps,name);return deps[name]},m,m.exports);
 return m.exports;
}
const selectionModel=load('src/lib/generalChatSelection.ts');
const product={id:'shoe',business_id:'shop',merchant_name:'Highshop',title:'Sneaker',currency:'USD',price_minor:1200,skus:[
 {id:'white-39',name:'White · 39',available:true,stock:15,price_minor:1200,option_values:{Color:'White',Size:'39'}},
 {id:'black-40',name:'Black · 40',available:true,stock:3,price_minor:1400,option_values:{Color:'Black',Size:'40'}},
 {id:'white-40',name:'White · 40',available:false,stock:0,price_minor:1200,option_values:{Color:'White',Size:'40'}}
]};
const selection={options:{sku:'black-40'},quantity:2,mediaIndex:1};
const inquiry={market_id:'market',product_id:'shoe',title:'Sneaker',currency:'USD',price_minor:1200};
test('Keep selection preserves exact SKU; stale/out-of-stock and excessive quantities cannot be kept',()=>{
 assert.deepEqual(selectionModel.initialGeneralChatSelection(product),{options:{sku:'white-39'},quantity:1,mediaIndex:0});
 assert.equal(selectionModel.initialGeneralChatSelection(product,selection).options.sku,'black-40');
 assert.equal(selectionModel.initialGeneralChatSelection(product,{...selection,quantity:999}).quantity,3);
 assert.equal(selectionModel.initialGeneralChatSelection(product,{...selection,options:{sku:'white-40'}}).options.sku,'');
 assert.equal(selectionModel.canKeepGeneralChatSelection(product,selection),true);
 assert.equal(selectionModel.canKeepGeneralChatSelection(product,{...selection,quantity:4}),false);
 assert.equal(selectionModel.canKeepGeneralChatSelection(product,{...selection,options:{sku:'white-40'}}),false);
});
function hookHarness(){
 let states=[],effects=[],index=0,effectIndex=0,pending=[];
 const createElement=(type,props,...children)=>({type,props:{...props,children}});
 const react={__esModule:true,default:{createElement,Fragment:'Fragment'},useState(initial){
  const i=index++;if(!(i in states))states[i]=typeof initial==='function'?initial():initial;
  return [states[i],value=>{states[i]=typeof value==='function'?value(states[i]):value}];
 },useEffect(fn,deps){const i=effectIndex++,old=effects[i];if(!old||!deps||deps.some((v,j)=>v!==old.deps[j])){pending.push(()=>{old?.cleanup?.();effects[i]={deps,cleanup:fn()}});}}};
 return {react,reset(){effects.forEach(e=>e?.cleanup?.());states=[];effects=[];},render(fn,props){index=effectIndex=0;pending=[];const tree=fn(props);pending.forEach(run=>run());return tree;}};
}
const rn={View:'View',Text:'Text',Pressable:'Pressable',ScrollView:'ScrollView',ActivityIndicator:'ActivityIndicator',StyleSheet:{create:x=>x,absoluteFill:{},absoluteFillObject:{}}};
const palette={ink:'#111',muted:'#777',accent:'#BF008E',outgoing:'#FBE8EF',incoming:'#fff'};
const visual={conversationPalette:palette,darkConversationPalette:palette};
const find=(tree,pred)=>{if(!tree||typeof tree!=='object')return null;if(Array.isArray(tree)){for(const child of tree){const result=find(child,pred);if(result)return result;}return null;}if(pred(tree))return tree;return find(tree.props?.children,pred);};
const tick=()=>new Promise(resolve=>setImmediate(resolve));
const service={return_window_days:null,delivery_available:false,pickup_available:false};
test('real inquiry Pressables invoke service/options/buy callbacks and pass the kept SKU',async()=>{
 const h=hookHarness(),calls=[];
 const {GeneralInquiryCard}=load('src/shared/messaging/GeneralInquiryCard.tsx',{
  react:h.react,'react-native':rn,'expo-image':{Image:'Image'},'@expo/vector-icons':{MaterialCommunityIcons:'Icon'},
  '../../lib/generalCommerce':{generalMoney:(n,c)=>c+' '+n,readGeneralProductCards:async()=>[product],readGeneralProductService:async()=>service},
  '../../screens/Main/home/GeneralCoverMedia':{useGeneralCover:()=>({url:'https://example.test/cover'})},
  '../../lib/generalShopChat':{withShopRequestDeadline:run=>run()},'./ConversationVisuals':visual
 });
 const props={inquiry,dark:true,selection,onService:item=>calls.push(['service',item]),onAction:(p,a,s)=>calls.push([a,p.id,s])};
 h.render(GeneralInquiryCard,props);await tick();const tree=h.render(GeneralInquiryCard,props);
 for(const id of ['general-chat-returns-service','general-chat-choose-options','general-chat-buy']){
  const button=find(tree,x=>x.props?.testID===id);assert.ok(button,id);assert.notEqual(button.props.disabled,true);button.props.onPress();
 }
 assert.deepEqual(calls,[['service',inquiry],['options','shoe',selection],['buy','shoe',selection]]);
});
test('in-chat panels execute actual service loading and keep selected available variant without writing cart',async()=>{
 const root=hookHarness();
 const variantRows=product.skus.map(s=>({id:s.id,available:s.available,stock:s.stock,priceMinor:s.price_minor,photoIndex:s.id==='black-40'?1:0}));
 const {GeneralChatProductOverlay}=load('src/screens/Main/home/GeneralChatProductOverlay.tsx',{
  react:root.react,'react-native':rn,'@expo/vector-icons':{MaterialCommunityIcons:'Icon'},'react-native-safe-area-context':{useSafeAreaInsets:()=>({bottom:0})},
  '../../../lib/generalCommerce':{generalMoney:(n,c)=>c+' '+n,readGeneralProductService:async()=>service},'../../../lib/generalShopChat':{withShopRequestDeadline:run=>run()},
  '../../../lib/generalChatSelection':selectionModel,'../../../shared/messaging/ConversationVisuals':visual,
  './GeneralProductPresentation':{asShoppingProduct:()=>({images:['white','black']}),useProductGallery:()=>[],useGeneralVariantRows:()=>variantRows},
  './GeneralVariantSelector':{GeneralVariantSelector:'VariantSelector'},'./discovery/PreviewPrimitives':{PreviewImage:'PreviewImage'}
 });
 // The child components close over the same mocked hooks, so render them as independent test cases.
 let kept,closed=0;
 const rootTree=root.render(GeneralChatProductOverlay,{destination:{kind:'options',marketId:'market',product},dark:true,onClose:()=>closed++,onKeep:value=>kept=value});
 const panel=find(rootTree,x=>x.type?.name==='OptionsPanel');assert.ok(panel);
 let view=root.render(panel.type,panel.props);
 find(view,x=>x.type==='VariantSelector').props.onChange(selection);
 view=root.render(panel.type,panel.props);
 const confirm=find(view,x=>x.props?.testID==='general-chat-keep-selection');assert.equal(confirm.props.disabled,false);confirm.props.onPress();assert.deepEqual(kept,selection);
 find(rootTree,x=>x.props?.accessibilityLabel==='Close product panel').props.onPress();assert.equal(closed,1);
 root.reset();
 const serviceRoot=root.render(GeneralChatProductOverlay,{destination:{kind:'service',marketId:'market',productId:'shoe',title:'Sneaker'},dark:true,onClose:()=>{}});
 const servicePanel=find(serviceRoot,x=>x.type?.name==='ServicePanel');assert.ok(servicePanel);
 root.render(servicePanel.type,servicePanel.props);await tick();
 const serviceView=root.render(servicePanel.type,servicePanel.props);
 assert.equal(find(serviceView,x=>x.type?.name==='ServiceRow'&&x.props.title==='Returns').props.detail,'Return policy not specified');
 assert.equal(find(serviceView,x=>x.type?.name==='ServiceRow'&&x.props.title==='Delivery').props.detail,'Not currently offered in this market');
 assert.equal(find(serviceView,x=>x.type?.name==='ServiceRow'&&x.props.title==='Store pickup').props.detail,'Not currently offered in this market');
 const code=read('src/screens/Main/home/GeneralChatProductOverlay.tsx');
 assert.match(code,/readGeneralProductService\(destination.marketId,destination.productId\)/);
 assert.match(code,/Return policy not specified/);assert.match(code,/Not currently offered in this market/);
 assert.doesNotMatch(code,/Alert\.alert|<Modal|changeGeneralCart|beginGeneralCheckout/);
});
test('both chat entry points host the in-place panels; selected SKU crosses both buy routes',()=>{
 const messages=read('src/screens/Main/mainMessagesScreen.tsx'),shopping=read('src/screens/Main/home/GeneralShopping.tsx'),merchant=read('src/screens/businessSpace/BusinessSpaceCommunicationScreens.tsx');
 assert.match(messages,/setInquiryPanel\(\{kind:'options',marketId,product,selection\}\);return/);
 assert.match(messages,/setInquiryPanel\(\{kind:'service'/);
 assert.match(messages,/onKeep=\{selection=>/);
 assert.match(messages,/reviewPurchase|generalInquiry.onAction\(product,action,selection\)/);
 assert.match(shopping,/reviewPurchase\(product,selection\)/);
 assert.match(shopping,/prepare\(request.product,request.selection\?\.mediaIndex\?\?0,request.selection/);
 assert.match(merchant,/onService=\{item=>/);
 const sql=read('supabase/migrations/20261218150618_wantiss_general_shop_presence_from_messages.sql');
 assert.match(sql,/c.feature='general' and wantiss_import_private.account_allowed\(u\)/);
 assert.match(sql,/new.sender_id is distinct from actor/);
 assert.match(sql,/bm.business_id=c.business_id and bm.user_id=actor/);
 assert.match(sql,/perform public.wantiss_general_shop_heartbeat\(seller\)/);
 assert.doesNotMatch(sql,/auth\.users|wantiss_message_presence|checkout_enabled/);
});
