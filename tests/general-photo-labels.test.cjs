const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),ts=require('typescript');
const read=p=>fs.readFileSync(p,'utf8');
const source=read('src/screens/Main/home/discovery/PreviewPrimitives.tsx');
const moduleObject={exports:{}};
const createElement=(type,props,...children)=>({type,props:{...props,children}});
let locale='en',states=[],cursor=0;
const react={createElement,default:{createElement},useState(value){const n=cursor++;return [states[n]??value,next=>{states[n]=typeof next==='function'?next(states[n]??value):next;}]}};
const deps={
 '../../../../shared/appearance/commerceStyles':{useCommerceTheme:(styles,colors)=>({styles,colors,dark:false})},
 '../../../../lib/generalShoppingCopy':{generalShoppingText:s=>s},
 '../../../../lib/wantissLanguage':{useWantissLanguage:()=>({locale})},
 react,'react-native':{Platform:{OS:'web'},Image:'Image',Pressable:'Pressable',Text:'Text',View:'View',StyleSheet:{create:x=>x,absoluteFill:{}}},
 'expo-image':{Image:'CachedImage'},'@expo/vector-icons':{MaterialCommunityIcons:'Icon'},
 'react-native-safe-area-context':{useSafeAreaInsets:()=>({top:0})},
 './previewTypes':{},'../homeConstants':{}
};
new Function('require','module','exports',ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.React}}).outputText)(n=>n.endsWith('.png')?1:deps[n],moduleObject,moduleObject.exports);
const {readPhotoTextLabel,photoTextLabelFrame,photoTextLabelCopy,PreviewImage}=moduleObject.exports;
const label={version:1,kind:'two_piece_set',x:642,y:3,w:158,h:85,width:800,height:800};
test('reviewed media label uses bounded coordinates and falls back to genuine image on malformed metadata',()=>{
 assert.deepEqual(readPhotoTextLabel({uri:'https://example.com/photo.jpg',wantissLabel:label}),label);
 for(const change of [{x:-1},{w:159},{h:900},{version:2},{kind:'unknown'},{width:0},{x:NaN}])assert.equal(readPhotoTextLabel({wantissLabel:{...label,...change}}),undefined);
 assert.equal(readPhotoTextLabel({uri:'https://example.com/photo.jpg'}),undefined);
 assert.equal(readPhotoTextLabel(1),undefined);
});
test('fit math positions the label correctly with full image, cropped hero and letterboxed zoom',()=>{
 assert.deepEqual(photoTextLabelFrame(label,{width:400,height:400},'cover'),{left:321,top:1.5,width:79,height:42.5});
 assert.deepEqual(photoTextLabelFrame(label,{width:400,height:800},'contain'),{left:321,top:201.5,width:79,height:42.5});
 assert.deepEqual(photoTextLabelFrame(label,{width:400,height:200},'cover'),{left:321,top:-98.5,width:79,height:42.5});
 assert.equal(photoTextLabelFrame(label,{width:0,height:200},'contain'),undefined);
});
test('locale-specific labels preserve set meaning; Chinese original and English fallback are deliberate',()=>{
 for(const l of ['en','fr','ht','es']){assert.ok(photoTextLabelCopy('supplier_china_stock',l));assert.equal(photoTextLabelCopy('two_piece_set',l).split('\n').length,2);}
 assert.equal(photoTextLabelCopy('two_piece_set','zh-Hans'),null);
 assert.equal(photoTextLabelCopy('two_piece_set','unknown'),photoTextLabelCopy('two_piece_set','en'));
});
test('actual image primitive strips label metadata before decoding and renders only after original photo loads',()=>{
 const asset={uri:'https://example.com/photo.jpg',height:800,width:800,wantissLabel:label};
 states=[];cursor=0;let tree=PreviewImage({source:asset});
 const image=tree.props.children[0];assert.equal(image.type,'CachedImage');assert.deepEqual(image.props.source,{uri:asset.uri,height:800,width:800});assert.equal(tree.props.children[1],null);
 image.props.onLoad();cursor=0;tree=PreviewImage({source:asset});const overlay=tree.props.children[1];assert.equal(typeof overlay.type,'function');
 states=[];cursor=0;locale='ht';let content=overlay.type(overlay.props);content.props.onLayout({nativeEvent:{layout:{width:400,height:400}}});cursor=0;content=overlay.type(overlay.props);
 assert.equal(content.props.pointerEvents,'none');assert.equal(content.props.children[0].props.children[0].props.children[0],'MAYO + PANTALON\n2 PYÈS');
 locale='zh-Hans';cursor=0;assert.equal(overlay.type(overlay.props),null);
 states=[];cursor=0;tree=PreviewImage({source:{uri:'https://example.com/no-label.jpg'}});assert.equal(tree.props.children[1],null);
});
test('buyer endpoints retain signing and authorization; reviewed labels cannot change image identities',()=>{
 const sql=read('supabase/migrations/20261225085823_wantiss_general_reviewed_media_text_labels.sql');
 assert.match(sql,/m\.sha256=l\.source_sha256/);assert.match(sql,/d\.rights_confirmed/);assert.match(sql,/catalogue_visible\(l\.product_id,p_market_id,p_actor\)/);
 assert.match(sql,/revoke all on function public\.wantiss_general_buyer_media_text_labels\(uuid,uuid,uuid\[\]\) from public,anon,authenticated/);
 for(const f of ['wantiss-general-media','wantiss-general-preview-media']){
 const edge=read('supabase/functions/'+f+'/index.ts');assert.match(edge,/auth\.getUser/);assert.match(edge,/createSignedUrls/);assert.match(edge,/wantiss_general_buyer_media_text_labels/);
 }
 assert.match(read('src/screens/Main/home/GeneralProductPresentation.tsx'),/generalPhotoSource\(photo\)/);
});
const multi={version:2,width:800,height:800,regions:[
 {x:10,y:20,w:120,h:40,tone:'light',copy:{en:'Black',fr:'Noir',ht:'Nwa',es:'Negro'}},
 {x:20,y:720,w:500,h:60,tone:'dark',copy:{en:'Pocket detail',fr:'Détail de la poche',ht:'Detay pòch la',es:'Detalle del bolsillo'}}
]};
test('v2 validates every reviewed rectangle and every localized copy, preserving v1 compatibility',()=>{
 const parsed=readPhotoTextLabel({uri:'https://example.com/photo.jpg',wantissLabel:multi});
 assert.deepEqual(parsed,multi);
 for(const patch of [{x:NaN},{y:-1},{w:1000},{tone:'orange'},{copy:{en:'Black'}},{copy:{...multi.regions[0].copy,ht:' '}}]){
  assert.equal(readPhotoTextLabel({uri:'https://example.com/photo.jpg',wantissLabel:{...multi,regions:[multi.regions[0],{...multi.regions[1],...patch}]}}),undefined);
 }
 assert.equal(readPhotoTextLabel({uri:'https://example.com/photo.jpg',wantissLabel:{...multi,regions:Array(65).fill(multi.regions[0])}}),undefined);
});
test('multi-region metadata renders the selected locale only after the original image has loaded',()=>{
 const asset={uri:'https://example.com/photo.jpg',height:800,width:800,wantissLabel:multi};
 states=[];cursor=0;let tree=PreviewImage({source:asset});
 assert.equal(tree.props.children[1],null);tree.props.children[0].props.onLoad();
 cursor=0;tree=PreviewImage({source:asset});const overlay=tree.props.children[1];assert.equal(typeof overlay.type,'function');
 states=[];cursor=0;locale='fr';let content=overlay.type(overlay.props);
 content.props.onLayout({nativeEvent:{layout:{width:400,height:800}}});cursor=0;content=overlay.type(overlay.props);
 const regions=content.props.children[0];assert.equal(regions.length,2);
 assert.equal(regions[0].props.children[0].props.children[0],'Noir');assert.equal(regions[1].props.children[0].props.children[0],'Détail de la poche');
 assert.equal(regions[0].props.style.backgroundColor,'#FFFFFF');
 locale='ht';cursor=0;content=overlay.type(overlay.props);assert.equal(content.props.children[0][0].props.children[0].props.children[0],'Nwa');
 locale='es';cursor=0;content=overlay.type(overlay.props);assert.equal(content.props.children[0][0].props.children[0].props.children[0],'Negro');
 locale='zh-Hans';cursor=0;assert.equal(overlay.type(overlay.props),null);
});
