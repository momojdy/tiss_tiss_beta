const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),manifest=JSON.parse(fs.readFileSync(path.join(root,'docs/homepage/WTX_TB_003_PROTECTED_SURFACES.json'),'utf8'));
const blob=source=>{const b=Buffer.from(source);return crypto.createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');};
function restoreMainAppearance(file,source){
 const record=manifest.mainAppearanceVisualPass?.files.find(x=>x.path===file);
 if(!record)return source;
 assert.equal(blob(source),record.after,'Appearance-only approved source: '+file);
 for(const patch of [...record.patches].reverse())source=source.split(patch.after).join(patch.before);
 assert.equal(blob(source),record.before,'Preserve pre-appearance source: '+file);
 return source;
}
module.exports={restoreMainAppearance};
