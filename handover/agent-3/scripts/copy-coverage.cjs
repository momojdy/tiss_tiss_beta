const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');

const consumer = path.resolve(__dirname, '../../..');
const admin = process.argv[2];
if (!admin) throw new Error('Pass the paired Tiss Admin checkout.');

const ours = require(path.join(consumer, 'src/content/accountSurfaceCopy.json'));
const theirs = require(path.resolve(admin, 'src/features/admin/screens/content/accountSurfaceCopy.json'));
const dictionary = {};
const src = fs.readFileSync(path.join(consumer, 'src/lib/mainLanguageCopy.ts'), 'utf8');
new Function('exports', ts.transpileModule(src, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(dictionary);
const relevant = surfaces => Object.fromEntries(surfaces.filter(screen => ['Wallet', 'Social', 'Me'].includes(screen.group))
  .flatMap(screen => screen.fields.map(field => [screen.key + '/' + field.id, field.fallback])));
const consumerFields = relevant(ours);
const adminFields = relevant(theirs);
const onlyConsumer = Object.keys(consumerFields).filter(key => !(key in adminFields));
const onlyAdmin = Object.keys(adminFields).filter(key => !(key in consumerFields));
const fallbackDifferences = Object.keys(consumerFields).filter(key => key in adminFields && consumerFields[key] !== adminFields[key]);
const sample = ['Privacy & Permissions', 'Contacts', 'Insights', 'Cash In', 'Withdraw', 'Utility',
  'Favorite Billers', 'Scheduled Bill Payments', 'Tap to continue', 'Done', 'Close information guide',
  'Creator center', 'Drafts', 'No saved drafts', 'Comments'];
const bundled = Object.fromEntries(sample.map(source => [source, Object.fromEntries(
  ['en', 'ht', 'fr', 'es', 'zh-Hans'].map(code => [code, dictionary.translateMain(source, code)]))]));

console.log(JSON.stringify({ consumerFields: Object.keys(consumerFields).length, adminFields: Object.keys(adminFields).length,
  onlyConsumer, onlyAdmin, fallbackDifferences, bundled,
  note: 'Source registry and bundled dictionary comparison. Published CMS content was not requested.' }, null, 2));
