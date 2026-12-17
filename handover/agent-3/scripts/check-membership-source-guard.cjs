const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');
const { restoreOriginalHomeSurface } = require('../../../tests/restore-main-appearance.cjs');
const { protected: protectedFiles } = require('../../../docs/homepage/WTX_TB_003_PROTECTED_SURFACES.json');

const root = path.resolve(__dirname, '../../..');
for (const screen of ['MembershipPreview', 'WardrobeImportPreview']) {
  const file = 'src/screens/Main/profilePreview/membership/' + screen + '.tsx';
  const current = fs.readFileSync(path.join(root, file), 'utf8');
  const restored = Buffer.from(restoreOriginalHomeSurface(file, current));
  const fingerprint = crypto.createHash('sha1').update('blob ' + restored.length + '\0').update(restored).digest('hex');
  assert.equal(fingerprint, protectedFiles[file]);
  assert.throws(() => restoreOriginalHomeSurface(file, current + '\n'), /Reviewed managed account copy/);
  console.log(screen + ' restored the original protected blob and rejected an extra edit.');
}
