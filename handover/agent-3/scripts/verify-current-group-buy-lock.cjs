const assert=require('node:assert/strict');
const crypto=require('node:crypto');
const fs=require('node:fs');
const path=require('node:path');
const target=path.resolve(process.argv[2]||'.');
const read=file=>fs.readFileSync(path.join(target,file),'utf8');
const guard=require(path.join(target,'tests/restore-main-appearance.cjs'));
const group=JSON.parse(read('docs/homepage/WTX_DEC24_GENERAL_GROUP_BROWSE.json')).files;
const original=JSON.parse(read('docs/homepage/WTX_TB_003_PROTECTED_SURFACES.json')).protected;
const preview='src/screens/Main/home/discovery/PreviewProductScreen.tsx';
const adapter='src/screens/Main/home/GeneralProductPresentation.tsx';
const hash=value=>{
  const bytes=Buffer.from(value);
  return crypto.createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
};

for (const file of [preview,adapter]) {
  const source=read(file);
  const entry=group[file];
  let restored=Buffer.from(guard.restoreAfterGroupBrowse(file,source));
  assert.equal(hash(restored),entry.after);
  for (const [offset,length,previous] of [...entry.reverseEdits].reverse()) {
    restored=Buffer.concat([restored.subarray(0,offset),Buffer.from(previous),restored.subarray(offset+length)]);
  }
  assert.equal(hash(restored),entry.before);
  if(file===preview) assert.equal(hash(guard.restoreOriginalHomeSurface(file,source)),original[file]);
  assert.throws(()=>guard.restoreMobileSession(file,source+'\n// synthetic unauthorized edit\n'),
    /Owner-authorized (?:General quantity pricing|General kit display caption)/);
  console.log(JSON.stringify({file,previousGroupBuy:entry.after,beforeGroupBuy:entry.before,
    historicalProduct:file===preview?original[file]:null,deliberateUnauthorizedEditRejected:true}));
}
