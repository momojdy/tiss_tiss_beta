// Adds stable explicit CMS keys only to static UI copy; user/merchant data stays untouched.
const ts=require('typescript'),fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'../src/screens/Stayz');
const catalog=[];
const mapping={StayzButton:{title:'cmsKey'},StayzScreen:{title:'titleKey'},StayzSection:{title:'titleKey'},StayzChip:{label:'labelKey'},StayzRow:{label:'labelKey',sub:'subKey'},StayzTextField:{label:'labelKey',placeholder:'placeholderKey'},StayzStateView:{title:'titleKey',body:'bodyKey',action:'actionKey'}};
for(const file of fs.readdirSync(root).filter(f=>f.endsWith('.tsx'))){
 let source=fs.readFileSync(path.join(root,file),'utf8');const ast=ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX),edits=[];
 const page=file.replace(/^stayz/,'').replace(/Screen\.tsx$/, '').replace(/\.tsx$/,'')||'Shared';
 const add=(node,kind,text,keyAttr)=>{
   const normalized=text.replace(/\s+/g,' ').trim();if(!normalized)return;
   const attrs=node.attributes.properties;const present=attrs.find(a=>a.name?.text===keyAttr);
   const key=present&&present.initializer&&ts.isStringLiteral(present.initializer)?present.initializer.text:'stayz.'+page+'.'+kind+'.'+crypto.createHash('sha256').update(normalized).digest('hex').slice(0,12);
   if(!present)edits.push({pos:node.attributes.end,text:` ${keyAttr}="${key}"`});
   catalog.push({key,page,kind,defaultText:normalized});
 };
 const visit=node=>{
  if(ts.isJsxElement(node)||ts.isJsxSelfClosingElement(node)){
   const opening=ts.isJsxElement(node)?node.openingElement:node,tag=opening.tagName.getText(ast);
   if(tag==='StayzTxt'&&ts.isJsxElement(node)){
    const children=node.children.filter(c=>!ts.isJsxText(c)||c.text.trim());
    if(children.length===1){const c=children[0];if(ts.isJsxText(c))add(opening,'text',c.text,'cmsKey');else if(ts.isJsxExpression(c)&&c.expression&&ts.isStringLiteral(c.expression))add(opening,'text',c.expression.text,'cmsKey');}
   }
   for(const [attr,key] of Object.entries(mapping[tag]||{})){
    const a=opening.attributes.properties.find(a=>a.name?.text===attr);const init=a?.initializer;
    if(init&&ts.isStringLiteral(init))add(opening,attr,init.text,key);
   }
  }
  ts.forEachChild(node,visit);
 };
 visit(ast);edits.sort((a,b)=>b.pos-a.pos).forEach(e=>source=source.slice(0,e.pos)+e.text+source.slice(e.pos));fs.writeFileSync(path.join(root,file),source);
}
const labels=[...new Map(catalog.map(c=>[c.key,c])).values()].sort((a,b)=>a.page.localeCompare(b.page)||a.key.localeCompare(b.key));
fs.writeFileSync(path.join(root,'stayzLabelCatalog.json'),JSON.stringify(labels,null,2)+'\n');
console.log(`${labels.length} static Stayz labels in ${new Set(labels.map(l=>l.page)).size} screen/component groups`);

const pages=['Home','Results','Filters','Property','Photos','Reviews','Checkout','PaymentMethods','Processing','Confirmation','InsufficientBalance','MyStays','BookingDetail','CancelBooking','ChangeRequest','ExtendStay','WriteReview','Saved','Messages','Chat','Notifications','Profile','Help','Currency'];
fs.writeFileSync(path.join(root,'stayzPages.json'),JSON.stringify(pages,null,2)+'\n');
const adminFlag=process.argv.indexOf('--admin');
if(adminFlag!==-1){const target=path.resolve(process.argv[adminFlag+1],'src/features/admin/lib');for(const file of ['stayzLabelCatalog.json','stayzPages.json','stayzContentSchema.ts'])fs.copyFileSync(path.join(root,file),path.join(target,file));}
