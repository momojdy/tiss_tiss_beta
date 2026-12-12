const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),manifest=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_PROTECTED_SURFACES.json'),'utf8'));
const blob=source=>{const b=Buffer.from(source);return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');};
function reverseCorrection(file,source,section){
 const record=section?.files.find(x=>x.path===file&&x.patches);
 if(!record)return source;
 assert.equal(blob(source),record.after,'Approved correction source: '+file);
 for(const patch of [...record.patches].reverse()){
  assert.equal(source.split(patch.after).length,2,'Unique correction context: '+file);
  source=source.replace(patch.after,()=>patch.before);
 }
 assert.equal(blob(source),record.before,'Preserve the prior exact source: '+file);
 return source;
}
function restoreProtectedSurface(file,source){
 source=reverseCorrection(file,source,manifest.productDetailAssetCompatibility);
 return reverseCorrection(file,source,manifest.appearanceInteractionCorrection);
}
function restoreMainAppearance(file,source){
 const record=manifest.mainAppearanceVisualPass?.files.find(x=>x.path===file);
 if(!record)return source;
 source=reverseCorrection(file,source,manifest.productDetailAssetCompatibility);
 source=reverseCorrection(file,source,manifest.wishMasonry004I);
 source=reverseCorrection(file,source,manifest.wishAlignment004G);
 assert.equal(blob(source),record.after,'Appearance-only approved source: '+file);
 for(const patch of [...record.patches].reverse())source=source.split(patch.after).join(patch.before);
 assert.equal(blob(source),record.before,'Preserve pre-appearance source: '+file);
 return source;
}
module.exports={restoreMainAppearance,restoreProtectedSurface};
