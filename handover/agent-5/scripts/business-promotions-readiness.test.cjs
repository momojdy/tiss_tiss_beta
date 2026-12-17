const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createRequire } = require('node:module');
const base = path.resolve(process.env.HOME_CONSUMER_ROOT || process.cwd());
const ts = createRequire(path.join(base, 'package.json'))('typescript');
const file = path.join(base,'src/screens/businessSpace/BusinessSpaceAccountScreens.tsx');
const ast = ts.createSourceFile(file,fs.readFileSync(file,'utf8'),ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX);
const bodies = ast.statements.filter(n=>ts.isFunctionDeclaration(n)&&['PromotionsPage','LegacyPromotionsPage'].includes(n.name?.text)).map(n=>n.getText());
const js = ts.transpileModule(bodies.join('\n')+'\nmodule.exports = {PromotionsPage, LegacyPromotionsPage};',{
 compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}
}).outputText;

function render(query,goodies=false,id='merchant-a'){
 const calls=[];
 const app={biz:{id},userId:'synthetic-vendor',meta:{feats:['fixture-feature']},sheet: key=>calls.push(key)};
 const tags=Object.fromEntries(['Pg','Btn','ErrBox','Loading','View','Divided','Row','FIcon','Pill','Pressable','Text','Empty','GoodiesPromotionsPage'].map(x=>[x,x]));
 const jsx=(type,props,key)=>({type,props,key});
 const env={...tags,module:{exports:{}},require:()=>({jsx,jsxs:jsx}),useManagedAccountCopy:()=> (_key, fallback)=>fallback,useApp:()=>app,useS:()=>({}),useAct:()=>({}),useQ:()=>query,isGoodiesWorkspace:()=>goodies};
 env.exports = env.module.exports;
 new Function(...Object.keys(env),js)(...Object.values(env));
 const {LegacyPromotionsPage,PromotionsPage}=env.module.exports;
 return {legacy:LegacyPromotionsPage(),mount:PromotionsPage(),calls};
}
function nodes(value){
 if(Array.isArray(value))return value.flatMap(nodes);
 if(!value||typeof value!=='object')return [];
 return [value,...nodes(value.props?.children),...nodes(value.props?.right)];
}
const row = {id:'promo-1',funded_by:'vendor',status:'active'};

test('loading, failed and unconfirmed reads preserve the draft entry without stale row actions or a successful empty state',()=>{
 for (const query of [{l:true,d:[]},{l:false,e:'Unavailable',d:[row]},{l:false,d:null},{l:false,d:{}}]){
  const result = nodes(render(query).legacy);
  assert(result.some(n=>['ErrBox','Loading'].includes(n.type)));
  assert(!result.some(n=>['Pressable','Empty'].includes(n.type)));
  assert(result.some(n=>n.type==='Btn'&&n.props.label==='Create'));
 }
});

test('refreshing existing rows hides vendor mutation until the current read succeeds',()=>{
 for(const [l,enabled] of [[true,false],[false,true]]){
  const result=nodes(render({l,d:[row]}).legacy);
  assert(result.some(n=>n.type==='Btn'));
  assert.equal(result.some(n=>n.type==='Pressable'),enabled);
 }
 const empty=nodes(render({l:false,d:[]}).legacy);
 assert(empty.some(n=>n.type==='Empty'&&n.props.title==='No promotions yet'));
});

test('the dedicated Goodies mount stays distinct',()=>{
 assert.equal(render({},true).mount.type,'GoodiesPromotionsPage');
});

test('changing workspaces remounts the legacy promotion query', () => {
  const first = render({ l: true, d: null }, false, 'merchant-a').mount;
  const second = render({ l: true, d: null }, false, 'merchant-b').mount;
  assert.notEqual(first.key, second.key);
});
