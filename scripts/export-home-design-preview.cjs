// Disposable visual host; exports the actual components without editing the app entry/config.
const fs = require('node:fs'), path = require('node:path'), os = require('node:os');
const {spawnSync} = require('node:child_process');
const root = path.resolve(__dirname, '..');
const out = path.resolve(process.argv[2] || path.join(os.tmpdir(), 'wantiss-design-preview-export'));
const host = fs.mkdtempSync(path.join(os.tmpdir(), 'wantiss-design-host-'));
try {
  fs.symlinkSync(path.join(root, 'src'), path.join(host, 'src'), 'dir');
  fs.symlinkSync(path.join(root, 'node_modules'), path.join(host, 'node_modules'), 'dir');
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
  fs.writeFileSync(path.join(host, 'package.json'), JSON.stringify({...pkg, main: 'index.tsx'}));
  fs.copyFileSync(path.join(root, 'tests/fixtures', process.argv[3] === 'home-search-entry' ? 'home-search-entry.tsx.txt' : process.argv[3] === 'general-checkout' ? 'general-checkout-parity-entry.tsx.txt' : 'home-design-preview-entry.tsx.txt'), path.join(host, 'index.tsx'));
  fs.writeFileSync(path.join(host, 'app.json'), JSON.stringify({expo:{name:'Wantiss design preview',slug:'wantiss-design-preview',web:{bundler:'metro'}}}));
  fs.writeFileSync(path.join(host, 'metro.config.js'), `const {getDefaultConfig}=require('expo/metro-config');\nconst config=getDefaultConfig(__dirname);\nconfig.watchFolders=[${JSON.stringify(root)}];\nconfig.resolver.nodeModulesPaths=[${JSON.stringify(path.join(root,'node_modules'))}];\nmodule.exports=config;\n`);
  const result = spawnSync(process.execPath, [path.join(root, 'node_modules/expo/bin/cli'), 'export', '--platform', 'web', '--output-dir', out], {cwd:host, env:{...process.env, CI:'1'},stdio:'inherit'});
  process.exitCode = result.status ?? 1;
} finally {
  fs.rmSync(host,{recursive:true,force:true});
}
