const fs=require('node:fs');
const path=require('node:path');
const {spawnSync}=require('node:child_process');
const [checkout,output]=process.argv.slice(2).map(arg=>path.resolve(arg));
if(!checkout||!output) throw new Error('Pass the isolated Consumer checkout and output directory.');
const temporary=fs.mkdtempSync(path.join(path.dirname(output),'operator-locales-exporter-'));
try {
  fs.mkdirSync(path.join(temporary,'fixtures'));
  fs.copyFileSync(path.resolve(__dirname,'../../agent-5/dec24/export-component-fixture.cjs'),path.join(temporary,'export.cjs'));
  fs.copyFileSync(path.resolve(__dirname,'../fixtures/hybrid-operator-locales-entry.tsx.txt'),
    path.join(temporary,'fixtures/operator-workspace-entry.tsx.txt'));
  const result=spawnSync(process.execPath,[path.join(temporary,'export.cjs'),checkout,output,'operator-workspace'],{stdio:'inherit'});
  if(result.error)throw result.error;
  process.exitCode=result.status??1;
} finally {fs.rmSync(temporary,{recursive:true,force:true});}
