const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, recordFile, evidence, mode] = process.argv.slice(2);
assert(directory && recordFile && evidence && ['consumer','legacy','admin'].includes(mode));
const {ids, restored} = JSON.parse(fs.readFileSync(recordFile, 'utf8'));
const key = 'habita.home';
const primary = restored.payload.copy.Explore;
const legacy = '旧版房源首页';
const english = 'All locations published in English';
const host = 'https://ycbirmgppwavorwudlrv.supabase.co';
const user = {id:'10000000-0000-4000-8000-000000000051',aud:'authenticated',role:'authenticated'};

async function verify() {
  const server = serve(directory);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM,
    args:['--no-sandbox','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  const page = await browser.newPage({viewport:{width:480,height:900},serviceWorkers:'block'});
  page.setDefaultTimeout(12000);
  const reads=[], draftLocales=[], publishedIds=[], unexpected=[], errors=[];
  let current, failedRead=false;
  page.on('pageerror',error=>errors.push(error.message));
  page.on('dialog',dialog=>dialog.accept());
  await page.routeWebSocket('**/*',socket=>socket.close());
  if(mode!=='admin'){
    await page.addInitScript(user=>{
      localStorage.setItem('sb-ycbirmgppwavorwudlrv-auth-token',JSON.stringify({
        access_token:'synthetic-habita-session',refresh_token:'synthetic-habita-refresh',
        expires_at:Math.floor(Date.now()/1000)+3600,expires_in:3600,token_type:'bearer',user,
      }));
    },user);
  }
  const reference={id:'10000000-0000-4000-8000-000000009991',locale:'zh-Hans',version:5,status:'published',
    content_key:key,payload:{v:1,copy:{Explore:legacy},images:{}}};
  try {
    await page.route('**/*',async route=>{
      const request=route.request(),url=new URL(request.url());
      if(url.origin===origin||['data:','blob:'].includes(url.protocol))return route.continue();
      if(url.origin!==host)return route.abort();
      const reply=json=>route.fulfill({json});
      if(mode!=='admin'){
        if(url.pathname==='/auth/v1/user')return reply(user);
        if(url.pathname==='/rest/v1/user_settings') {
          assert.equal(request.method(),'GET');
          assert.equal(url.searchParams.get('user_id'),'eq.'+user.id);
          return reply({language:'简体中文',currency:'HTG'});
        }
        if(url.pathname==='/rest/v1/profiles')return reply({preferred_currency:'USD'});
        if(url.pathname==='/functions/v1/wantiss-public-content'){
          const {locale}=request.postDataJSON();
          reads.push(locale);
          const content=locale==='en'?[{locale,content_key:key,version:1,payload:{v:1,copy:{'All locations':english},images:{}}}]
            : locale==='zh-CN'&&mode==='consumer'?[restored] : locale==='zh-Hans'?[reference] : [];
          return reply({content,assets:[]});
        }
      } else {
        if(url.pathname==='/rest/v1/wantiss_cms_assets')return reply([]);
        if(url.pathname==='/rest/v1/wantiss_cms_content'){
          const locale=url.searchParams.get('locale')?.slice(3);
          reads.push(locale);
          assert.equal(url.searchParams.get('content_key'),'eq.'+key);
          if(failedRead)return route.fulfill({status:503,json:{message:'Synthetic locale read unavailable'}});
          if(locale==='zh-CN')return reply(current?[current]:[]);
          if(locale==='zh-Hans'){
            assert.equal(url.searchParams.get('status'),'in.(published)');
            return reply([reference]);
          }
          assert.equal(locale,'en');
          return reply([]);
        }
        if(url.pathname.endsWith('/wantiss_admin_save_cms_draft')){
          const input=request.postDataJSON();
          draftLocales.push(input.p_locale);
          assert.equal(input.p_content_key,key);
          assert.equal(input.p_locale,'zh-CN');
          assert.equal(input.p_payload.copy.Explore,primary);
          if(draftLocales.length===1)return reply(null);
          current={id:ids.restore,locale:input.p_locale,version:restored.version,status:'draft',payload:input.p_payload};
          return reply(current.id);
        }
        if(url.pathname.endsWith('/wantiss_admin_publish_cms_version')){
          const input=request.postDataJSON();
          assert.equal(input.p_content_id,ids.restore);
          publishedIds.push(input.p_content_id);
          current={...current,status:'published'};
          return reply(null);
        }
      }
      unexpected.push(request.method()+' '+url.pathname);
      return route.abort();
    });
    const label=value=>page.getByText(value,{exact:true});
    const button=value=>page.getByRole('button',{name:value,exact:true});
    await page.goto(origin);
    if(mode==='admin'){
      await label('Latest: No saved version · Published: None').waitFor();
      await button('Language').click();
      await button('zh-Hans').click();
      await label('Latest: No saved version · Published: v5 (legacy reference)').waitFor();
      const explore=page.getByLabel('Explore',{exact:true});
      assert.equal(await explore.inputValue(),legacy);
      await explore.fill(primary);
      await button('Save private draft').click();
      await label('The draft could not be confirmed. Refresh before retrying.').waitFor();
      assert.equal(await button('Publish saved draft').isEnabled(),false);
      await explore.fill(primary);
      await button('Save private draft').click();
      await label('Private draft saved: '+ids.restore).waitFor();
      await button('Publish saved draft').click();
      await label('Published Habita homepage content. Consumer reads it on next entry.').waitFor();
      await label('Latest: published v3 · Published: v3').waitFor();
      assert.equal(await explore.inputValue(),primary);
      assert.deepEqual(draftLocales,['zh-CN','zh-CN']);
      assert.deepEqual(publishedIds,[ids.restore]);
      fs.mkdirSync(evidence,{recursive:true});
      await page.screenshot({path:path.join(evidence,'habita-admin-published.png')});
      failedRead=true;
      await button('Language').click();
      await button('fr').click();
      await label('Latest: Unavailable · Published: None').waitFor();
      await explore.waitFor({state:'hidden'});
      assert.equal(await button('Save private draft').isEnabled(),false);
      assert.equal(await button('Publish saved draft').isEnabled(),false);
    } else {
      await label(mode==='legacy'?legacy:primary).waitFor();
      await label('zh-Hans').waitFor();
      await label('HTG').waitFor();
      await label(english).waitFor();
      assert.deepEqual([...reads].sort(),mode==='legacy'?['en','zh-CN','zh-Hans']:['en','zh-CN']);
    }
    assert.deepEqual(unexpected,[]);
    assert.deepEqual(errors,[]);
    fs.mkdirSync(evidence,{recursive:true});
    const result={mode,contentKey:key,reads,draftLocales,publishedIds,
      displayedCopy:mode==='legacy'?legacy:primary,protectedPreferenceWrites:0};
    fs.writeFileSync(path.join(evidence,'mounted-'+mode+'.json'),JSON.stringify(result,null,2)+'\n');
    console.log(JSON.stringify(result));
  } finally {
    await browser.close();
    await new Promise(resolve=>server.close(resolve));
  }
}

verify().catch(error=>{console.error(error);process.exitCode=1;});
