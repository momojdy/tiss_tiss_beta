const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const target = path.resolve(process.argv[2] || '.');
const record = file => JSON.parse(fs.readFileSync(path.join(target, 'docs/homepage', file), 'utf8'));
const restores = require(path.join(target, 'tests/restore-main-appearance.cjs'));
const original = record('WTX_TB_003_PROTECTED_SURFACES.json').protected;
const preceding = record('WTX_DEC19_COMMITTED_LIVE_INTEGRATION.json').files;
const groupBuy = record('WTX_DEC24_GENERAL_GROUP_BROWSE.json').files;
const preview = 'src/screens/Main/home/discovery/PreviewProductScreen.tsx';
const buyer = 'src/screens/Main/home/GeneralProductPresentation.tsx';
const hash = source => {
  const bytes = Buffer.from(source);
  return crypto.createHash('sha1').update('blob ' + bytes.length + '\0').update(bytes).digest('hex');
};

// Previously committed Buyer adapter boundary recorded at 2fda3646.
assert.equal(groupBuy[buyer].before, '103404ed486064a31ba657f26d4411ec087d6fce');
for (const file of [preview, buyer]) {
  const source = fs.readFileSync(path.join(target, file));
  const tracked = groupBuy[file];
  assert.equal(hash(source), tracked.after);
  let restored = source;
  for (const [offset, length, previous] of [...tracked.reverseEdits].reverse()) {
    restored = Buffer.concat([restored.subarray(0, offset), Buffer.from(previous), restored.subarray(offset + length)]);
  }
  assert.equal(hash(restored), tracked.before);
  if (file === preview) {
    assert.equal(hash(restores.restoreSearchRecentGrid(file, source.toString())), preceding[file].before);
    assert.equal(hash(restores.restoreOriginalHomeSurface(file, source.toString())), original[file]);
  }
  assert.throws(() => restores.restoreMobileSession(file, source.toString() + '\n// synthetic unapproved edit\n'),
    /Owner-authorized live Group Buy without checkout/);
  console.log(JSON.stringify({ file, current: tracked.after, precedingGroupBuy: tracked.before,
    originalHomeBaseline: original[file] || null, unauthorizedEditRejected: true }));
}
