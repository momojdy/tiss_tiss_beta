const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const serve = require('../../../scripts/serve-census-export.cjs');
const { visit } = require('../../agent-3/scripts/fixture.cjs');

const [root,out] = process.argv.slice(2);
if (!root || !out) throw new Error('Pass the pinned Expo web export and an evidence directory.');
const server = serve(path.resolve(root));
const syntheticToken = '0123456789abcdef'.repeat(4);
const transfers = [];
const cases = [];
const limitations = [];
let releaseResponse, reportRequest;
const requestCaptured = new Promise(resolve => { reportRequest = resolve; });
const waitToRespond = new Promise(resolve => { releaseResponse = resolve; });

async function run() {
  fs.mkdirSync(out,{recursive:true});
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    await visit({ origin,viewport:{width:390,height:844},
      async handle({route,method,endpoint,respond}) {
        if (method !== 'POST') return false;
        if (endpoint === '/rest/v1/rpc/resolve_qr_identity') {
          assert.equal(route.request().postDataJSON().p_token,syntheticToken);
          await respond({valid:true,qr_type:'wallet_receive',destination:'wallet-receive',display_name:'Synthetic QA Recipient',wallet_number_last4:'0123',is_self:false});
          return true;
        }
        if (endpoint === '/rest/v1/rpc/transfer_wallet_by_qr') {
          transfers.push(route.request().postDataJSON());
          reportRequest();
          await waitToRespond;
          await respond({ok:true,duplicate:true,request_id:transfers[0].p_request_id});
          return true;
        }
        return false;
      },
      async exercise({page,button,label}) {
        const header = page.getByTestId('wallet-page-header');
        const title = name => header.getByText(name,{exact:true}).waitFor();
        const back = () => button('Back',header).click();
        await page.getByTestId('home-dock-me').click();
        await label('Wallet').click();
        await button(/^Send(?: money)?$/i).click();
        await title('Send money');
        await button('Paste a Wallet link').click();
        await title('Paste Wallet link');
        await page.getByRole('textbox',{name:'Wantiss QR link',exact:true}).fill(syntheticToken);
        await button('Open QR').click();
        await title('Wallet recipient');
        await label('Wallet ending in 0123').waitFor();
        const amount = page.getByRole('textbox',{name:'Transfer amount in USD',exact:true});
        await amount.fill('0');
        await button('Review and send').click();
        await page.getByRole('alert').waitFor();
        assert.equal(transfers.length,0);
        await amount.fill('9.93');
        await button('Review and send').click();
        await title('Review transfer');
        await label('Send USD $9.93 to Synthetic QA Recipient').waitFor();
        await back();
        assert.equal(await amount.inputValue(),'9.93');
        assert.equal(transfers.length,0);
        cases.push('Invalid amount and cancellation before confirmation issue no transfer request.');
        await button('Review and send').click();
        await Promise.all([
          page.waitForRequest(request=>request.url().endsWith('/rest/v1/rpc/transfer_wallet_by_qr')),
          button('Confirm & send').evaluate(node=>{node.click();node.click();}),
        ]);
        await requestCaptured;
        assert.equal(transfers.length,1);
        assert.equal(transfers[0].p_recipient_token,syntheticToken);
        assert.equal(transfers[0].p_amount,9.93);
        assert.match(transfers[0].p_request_id,/^[a-f0-9-]{36}$/);
        releaseResponse();
        await title('Transfer result');
        await label('Transfer already processed').waitFor();
        await label('This request was already processed. No additional transfer was made.').waitFor();
        assert.equal(transfers.length,1);
        const done = label('Done');
        await done.waitFor();
        const accessibleDone = await button('Done').count();
        await done.click();
        await title('Send money');
        if (!accessibleDone) limitations.push('The Done action is visibly clickable and lacks a button role on web. Keyboard and screen-reader acceptance remains open.');
        cases.push('Rapid confirmation makes one scoped request, presents the duplicate result and returns to Send money.');
      },
    });
    fs.writeFileSync(path.join(out,'wallet-transfer-confirmation.json'),JSON.stringify({transport:'intercepted browser fixture',cases,limitations},null,2)+'\n');
    cases.forEach(text=>console.log('PASS '+text));
    limitations.forEach(text=>console.log('OPEN '+text));
  } finally {
    releaseResponse();
    server.closeAllConnections();
    server.close();
  }
}
run().catch(error=>{console.error(error);process.exitCode=1;});
