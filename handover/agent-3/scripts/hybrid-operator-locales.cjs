const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {chromium}=require('playwright');
const serve=require('../../../scripts/serve-census-export.cjs');
const [root]=process.argv.slice(2);
if(!root)throw new Error('Pass the localized operator fixture export.');
const published=JSON.parse(fs.readFileSync(path.resolve(__dirname,'../../agent-5/evidence/dec25-hybrid/copy.json'),'utf8'));
const project='ycbirmgppwavorwudlrv';
const actor='10000000-0000-4000-8000-000000000101';
const operator='10000000-0000-4000-8000-000000000103';
const server=serve(root);
const cases=[
  ['en','en','English','glowz'], ['fr','fr','Français','gatherz'], ['ht','ht','Kreyòl Ayisyen','glowz'],
  ['es','es','Español','gatherz'], ['zh-Hans','zh-CN','简体中文','glowz'],
];

async function main() {
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin='http://127.0.0.1:'+server.address().port;
  const browser=await chromium.launch({executablePath:process.env.CHROMIUM||'/usr/bin/chromium',args:['--no-sandbox']});
  try {
    for(const [locale,storageLocale,language,feature] of cases) {
      const page=await browser.newPage({viewport:{width:320,height:740},reducedMotion:'reduce',serviceWorkers:'block'});
      const errors=[], storageReads=[];
      const user={id:actor,role:'authenticated',aud:'authenticated',email:'operator@example.test'};
      await page.addInitScript(({actor,feature,project,user})=>{
        globalThis.session={actor,feature,epoch:'locale'};
        localStorage.setItem('sb-'+project+'-auth-token',JSON.stringify({
          access_token:'synthetic-visual-only',refresh_token:'synthetic-refresh',expires_at:Math.floor(Date.now()/1000)+3600,
          token_type:'bearer',user,
        }));
      },{actor,feature,project,user});
      page.on('pageerror',error=>errors.push(error.message));
      await page.routeWebSocket('**/*',socket=>socket.close());
      await page.route('**/*',route=>{
        const request=route.request(), url=new URL(request.url());
        if(url.origin===origin || ['blob:','data:'].includes(url.protocol))return route.continue();
        if(url.origin!=='https://'+project+'.supabase.co')return route.abort();
        const answer=json=>route.fulfill({json});
        if(url.pathname==='/auth/v1/user')return answer(user);
        if(url.pathname==='/rest/v1/user_settings'){
          assert.equal(url.searchParams.get('user_id'),'eq.'+actor);
          return answer([{language}]);
        }
        if(url.pathname==='/functions/v1/wantiss-public-content'){
          const requested=request.postDataJSON().locale;
          storageReads.push(requested);
          return answer({content:published.filter(row=>row.locale===requested),assets:[]});
        }
        if(url.pathname.endsWith('/wantiss_operator_list_v1'))return answer([
          {actor_id:actor,feature,operator_id:operator,scope:'independent',workspace:null},
        ]);
        if(url.pathname.endsWith('/wantiss_operator_drafts_v1'))return answer([]);
        return route.abort();
      });
      try {
        await page.goto(origin);
        await page.getByTestId('fixture-language').filter({hasText:new RegExp('^'+locale+'$')}).waitFor();
        const copy=published.find(row=>row.locale===storageLocale).payload;
        const brand=feature==='glowz'?'Glowz':'Gatherz';
        await page.getByRole('heading',{name:copy.choose,exact:true}).waitFor();
        const choice=page.getByRole('button',{name:[copy.individual,brand,operator].join(' · '),exact:true});
        await choice.press('Enter');
        await page.getByText(copy.empty,{exact:true}).waitFor();
        assert.equal(await choice.getAttribute('aria-pressed'),'true');
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
        assert(storageReads.includes(storageLocale));
        assert.deepEqual(errors,[]);
        console.log(JSON.stringify({locale,storageLocale,feature,viewport:{width:320,height:740},
          syntheticPublishedCopy:true,accountLocaleHydrated:true,selectionExposed:true}));
      } finally {await page.close();}
    }
  } finally {await browser.close();}
}
main().catch(error=>{console.error(error);process.exitCode=1;})
  .finally(()=>{server.closeAllConnections();server.close();});
