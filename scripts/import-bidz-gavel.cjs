// Run from the consumer repository root: node scripts/import-bidz-gavel.cjs /path/to/Bidz_Homepage_Gavel.html
const fs=require('node:fs'),crypto=require('node:crypto'),path=require('node:path');
const file=process.argv[2];if(!file)throw Error('Pass the approved Gavel HTML');
const bytes=fs.readFileSync(file),hash=crypto.createHash('sha256').update(bytes).digest('hex');
if(hash!=='506e006e5e28329043725c234b160a5da296ed3c19b52bec9e1d6fa69e591af9')throw Error('Reference hash mismatch; do not silently substitute artwork');
const source=bytes.toString('utf8'),match=source.match(/const images=(\{[^\n]*\});/);
if(!match)throw Error('Embedded photo registry not found');const images=JSON.parse(match[1]);
if(Object.keys(images).length!==27||Object.values(images).some(v=>!/^data:image\/webp;base64,[A-Za-z0-9+/=]+$/.test(v)))throw Error('Invalid reference photos');
const target=path.resolve('src/screens/Bidz/referenceAssets.ts');
fs.writeFileSync(target,'// Generated from the frozen Gavel HTML; development-only.\nexport const referenceReady=true;\nexport const referenceImages:Record<string,string>='+JSON.stringify(images)+';\n');
console.log('Imported '+Object.keys(images).length+' exact reference photographs from '+hash);
