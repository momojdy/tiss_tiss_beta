const assert = require('node:assert/strict');
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

const [consumer, admin] = process.argv.slice(2);
if (!consumer || !admin) throw new Error('Pass the Consumer and Tiss Admin Expo export directories.');
const hermesMagic = Buffer.from('c61fbc03c103191f', 'hex');
for (const [app, directory] of [['Consumer',consumer],['Tiss Admin',admin]]) {
  const metadata = JSON.parse(fs.readFileSync(path.join(directory,'metadata.json'),'utf8'));
  for (const platform of ['android','ios']) {
    const {bundle,assets} = metadata.fileMetadata[platform];
    assert.match(bundle,new RegExp(`^_expo/static/js/${platform}/index-[0-9a-f]+\\.hbc$`));
    const bytes = fs.readFileSync(path.join(directory,bundle));
    assert.ok(bytes.subarray(0,hermesMagic.length).equals(hermesMagic), `${app} ${platform} Hermes header`);
    assert.ok(assets.length > 0, `${app} ${platform} asset manifest`);
    for (const asset of assets) {
      assert.match(asset.path,/^assets\/[0-9a-f]+$/);
      assert.ok(fs.statSync(path.join(directory,asset.path)).size > 0, `${app} ${platform} asset ${asset.path}`);
    }
    console.log(JSON.stringify({app,platform,bundle,bytes:bytes.length,assets:assets.length,
      sha256:crypto.createHash('sha256').update(bytes).digest('hex')}));
  }
}
