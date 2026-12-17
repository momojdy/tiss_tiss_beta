const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit } = require('./fixture.cjs');

const [root, output] = process.argv.slice(2);
if (!root || !output) throw new Error('Pass the Expo preview export and an evidence directory.');
const viewport = process.env.VISUAL_MODE === 'dark' ? {width:320,height:740} : {width:390,height:844};
const mode = viewport.width === 320 ? 'dark' : 'light';
const code = process.env.VISUAL_LOCALE || (mode === 'dark' ? 'fr' : 'en');
const languages = {en:'English',ht:'Kreyòl Ayisyen',fr:'Français',es:'Español','zh-Hans':'简体中文'};
assert(code in languages);
const title = code === 'fr' ? 'QA · Messages des boutiques' : 'QA · Shop messages';
const managedTitle = process.env.EXPECT_SHOP_MANAGED_TITLE === '1';
const scopedWalk = process.env.SHOP_MESSAGES_SCOPE !== 'entry';
const dictionary = {};
const languageSource = fs.readFileSync(path.join(__dirname,'../../../src/lib/mainLanguageCopy.ts'),'utf8');
new Function('exports',ts.transpileModule(languageSource,{compilerOptions:{module:ts.ModuleKind.CommonJS}}).outputText)(dictionary);
const t = label => dictionary.translateMain(label,code);
const manage = ['shop-messages-manage-orders','shop-messages-manage-marketing','shop-messages-blacklist'];
const server = serve(root);

async function run() {
  fs.mkdirSync(output,{recursive:true});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const writes = [];
  try {
    await visit({origin:`http://127.0.0.1:${server.address().port}`,viewport,language:languages[code],reducedMotion:'reduce',
      setupPage:page=>page.addInitScript(main=>localStorage.setItem('wantiss.manual-appearance.v1',JSON.stringify({version:1,main,allFeatures:null,features:{}})),mode),
      async handle({method,endpoint,route,respond}) {
        if (method === 'POST' && endpoint === '/functions/v1/wantiss-public-content') {
          const {locale} = route.request().postDataJSON();
          const values = {'en':'QA · Shop messages','fr':'QA · Messages des boutiques'};
          const payload = locale in values ? [{content_key:'dictionary.account.me.mainsettingsdetailscreen',locale,version:1,payload:{copy_b867a791765d:values[locale]}}] : [];
          await respond({content:payload,assets:[]});
          return true;
        }
        if (['POST','PATCH','PUT','DELETE'].includes(method) && /\/rest\/v1\/(?:user_settings$|(?:business_)?(?:notifications|messages|conversations)(?:\/|$)|rpc\/.*(?:send_message|blacklist|notification_preferences))/.test(endpoint)) {
          writes.push(endpoint);
          await respond({message:'Preview writes must stay in memory'},403);
          return true;
        }
        return false;
      },
      async exercise({page,button,label,fixture,signIn}) {
        const id = name => page.getByTestId(name);
        const main = id('shop-message-settings-main');
        const showSettings = async () => {
          await id('home-dock-me').click();
          await label(t('Settings')).click();
          await label(t('Notifications')).click();
          const row = id('settings-shop-messages');
          await row.waitFor();
          assert.equal(await row.getAttribute('aria-label'),title);
          await row.press('Enter');
          await main.waitFor();
          const header = main.getByRole('heading');
          assert.equal(await header.textContent(),managedTitle ? title : 'Shop messages');
          return header;
        };
        const leaveSettings = async () => {
          await button('Go back',main).press('Enter');
          await id('settings-shop-messages').waitFor();
          await button(t('Back')).first().click();
          await label(t('Notifications')).waitFor();
          await button(t('Back')).first().click();
          await id('home-dock-home').click();
          await id('home-search-input').waitFor();
        };
        const openChat = async () => {
          await button(/^Open featured product,/).first().click();
          await button('Message').first().click();
          await id('preview-seller-chat-screen').waitFor();
          await id('preview-chat-send-product').click();
          await id('preview-chat-info').click();
          await button('Add to blacklist').waitFor();
          for (const testID of manage) assert.equal(await id(testID).count(),0);
          await button('Add to blacklist').click();
          await id('preview-chat-confirm-blacklist').press('Enter');
          await id('preview-chat-confirm-blacklist').waitFor({state:'hidden'});
          await id('preview-seller-chat-screen').getByRole('button',{name:/^(Back|Go back)$/}).first().click();
          await id('preview-back').first().click();
          await id('home-search-input').waitFor();
        };
        if (scopedWalk) await openChat();
        const header = await showSettings();
        const orderName = await id('shop-messages-manage-orders').getAttribute('aria-label');
        const marketingName = await id('shop-messages-manage-marketing').getAttribute('aria-label');
        assert.deepEqual([orderName,marketingName],managedTitle ? ['Order service by shop','Marketing activities by shop'] : ['Manage shops','Manage shops']);
        const bounds = await header.evaluate(element=>({height:element.parentElement.getBoundingClientRect().height,clip:element.scrollWidth>element.clientWidth}));
        assert.equal(bounds.height,100);
        assert.equal(bounds.clip,false);
        const receive = id('shop-messages-receive').getByRole('switch').or(id('shop-messages-receive').and(page.getByRole('switch'))).first();
        const currentSwitch = await receive.isChecked();
        await receive.press('Space');
        assert.equal(await receive.isChecked(),!currentSwitch);
        await id('shop-messages-manage-orders').press('Enter');
        const orders = id('shop-message-settings-orders');
        await orders.getByText('Alerts are paused globally. Individual preferences are retained.',{exact:true}).waitFor();
        if (scopedWalk) assert.equal(await orders.getByRole('switch').count(),1);
        else await orders.getByText('Shops will appear after you start a conversation.',{exact:true}).waitFor();
        await button('Go back',orders).press('Enter');
        await id('shop-messages-blacklist').press('Enter');
        const blacklist = id('shop-message-settings-blacklist');
        if (scopedWalk) await button(/^Remove .* from blacklist$/,blacklist).press('Enter');
        await blacklist.getByText('No shops in your blacklist.',{exact:true}).waitFor();
        await button('Go back',blacklist).press('Enter');
        if (process.env.VISUAL_CAPTURE === '1') await page.screenshot({path:path.join(output,'shop-messages-'+mode+'.png')});
        await leaveSettings();
        await showSettings();
        assert.equal(await receive.isChecked(),!currentSwitch);
        await page.reload();
        const home = id('home-search-input');
        const login = button('Sign in');
        await home.or(login).first().waitFor();
        if (await login.isVisible()) await signIn();
        await showSettings();
        assert.equal(await receive.isChecked(),currentSwitch);
        assert.deepEqual(writes,[]);
        assert.deepEqual(fixture.sideEffects,[]);
        console.log(JSON.stringify({mode,code,viewport,scopedWalk,managedTitle,sourceLabel:title,header:await header.textContent(),bounds,orderName,marketingName,
          receiveKeyboardToggle:true,perShopOrderScope:true,blacklistEmpty:true,persistedWithinPreview:true,resetAfterReload:true,liveWrites:writes.length}));
      },
    });
  } finally { server.close(); }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
