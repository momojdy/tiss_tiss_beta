const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto');
const root=path.resolve(__dirname,'..');
const record=require('../docs/homepage/WTX_DEC26_HOME_LOGO_FIX.json');
const blob=b=>crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
test('original Wantiss Home logo is bundled and used by every corrected surface',()=>{
 const asset=fs.readFileSync(path.join(root,record.asset.path));assert.equal(blob(asset),record.asset.sha);assert.equal(asset.subarray(0,8).toString('hex'),'89504e470d0a1a0a');
 for(const item of record.files){const source=fs.readFileSync(path.join(root,item.path),'utf8');assert.equal(blob(Buffer.from(source)),item.after);assert.match(source,/require\('[^']*assets\/wantiss-home-logo\.png'\)/);assert.doesNotMatch(source,/require\('[^']*assets\/icon\.png'\)/);let restored=source;for(const edit of [...item.patches].reverse()){assert.ok(restored.includes(edit.after));restored=restored.replace(edit.after,()=>edit.before);}assert.equal(blob(Buffer.from(restored)),item.before);}
});
