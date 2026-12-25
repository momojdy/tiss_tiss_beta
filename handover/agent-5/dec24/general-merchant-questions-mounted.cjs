const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, records, evidence] = process.argv.slice(2);
assert(directory && records && evidence, 'Provide the merchant export, isolated feedback records and evidence directory');
const {merchantFixture: {market, product, publishedQuestion, pendingAnswer}} = JSON.parse(fs.readFileSync(records, 'utf8'));
const backend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/';
const secondMarket = '00000000-0000-4000-8000-000000000099';

async function run() {
  const server = serve(directory);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM, args: [
    '--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ]});
  const page = await browser.newPage({viewport: {width: 390, height: 840}, serviceWorkers: 'block'});
  page.setDefaultTimeout(12000);
  const writes = [], errors = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket('**/*', socket => socket.close());
  const mismatches = process.env.WANTISS_ANSWER_CONFIRMATION === '1' ? [
    [{...pendingAnswer, own: false}],
    [{...pendingAnswer, author_kind: 'verified_buyer'}],
    [{...pendingAnswer, body: 'Another answer'}],
    [pendingAnswer, pendingAnswer],
    [],
  ] : [];
  const confirmedAttempt = 2 + mismatches.length;
  let releaseOld, primaryReads = 0;
  const held = new Promise(resolve => { releaseOld = resolve; });

  try {
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== backend || !url.pathname.startsWith(rpc)) return route.abort();
      const args = request.postDataJSON(), routine = url.pathname.slice(rpc.length);
      const reply = json => route.fulfill({json});
      if (routine === 'wantiss_general_community') {
        assert.equal(args.p_product_id, product);
        if (args.p_market_id === secondMarket) return reply({questions: []});
        assert.equal(args.p_market_id, market);
        assert.equal(args.p_offset, 0);
        if (++primaryReads === 1) return reply(null);
        const answers = mismatches[writes.length - 2] ?? (writes.length >= confirmedAttempt ? [pendingAnswer] : []);
        return reply({questions: [{...publishedQuestion, answers}]});
      }
      assert.equal(routine, 'wantiss_general_answer_question');
      assert.equal(args.p_question_id, publishedQuestion.id);
      writes.push(args);
      if (writes.length === 1) return reply(null);
      if (writes.length <= confirmedAttempt) return reply(pendingAnswer.id);
      await held;
      return reply('00000000-0000-4000-8000-000000000098');
    });
    const button = name => page.getByRole('button', {name, exact: true});
    const label = text => page.getByText(text, {exact: true});
    const input = page.getByLabel('Seller answer', {exact: true});
    const notice = page.getByTestId('merchant-question-notices');
    await page.goto(origin);
    await button('Product questions').click();
    await label('Could not load product questions.').waitFor();
    assert.equal(await button('Answer as seller').count(), 0);
    await button('Retry').click();
    await label(publishedQuestion.body).waitFor();
    await button('Answer as seller').click();
    await input.fill(pendingAnswer.body);
    await button('Submit seller answer').click();
    await label('Could not confirm the answer. Retry this answer to check the submission.').waitFor();
    assert.equal(await input.inputValue(), pendingAnswer.body);
    assert.equal(await notice.innerText(), '');
    await button('Cancel answer').click();
    await button('Answer as seller').click();
    await input.fill(pendingAnswer.body);
    for (const _ of mismatches) {
      await button('Submit seller answer').click();
      await label('Could not confirm the answer. Retry this answer to check the submission.').waitFor();
      assert.equal(await input.inputValue(), pendingAnswer.body);
      assert.equal(await notice.innerText(), '');
    }
    assert.equal(writes.length, confirmedAttempt - 1);
    await button('Submit seller answer').click();
    await notice.getByText('Answer submitted for moderation').waitFor();
    await label(pendingAnswer.body).waitFor();
    await label('Seller · pending').waitFor();
    for (const write of writes) assert.deepEqual(write, writes[0]);
    await page.screenshot({path: path.join(evidence, 'seller-answer-pending.png')});

    await button('Answer as seller').click();
    await input.fill('Synthetic delayed answer');
    const third = page.waitForRequest(request =>
      request.url().endsWith(rpc + 'wantiss_general_answer_question') && request.postDataJSON().p_body === 'Synthetic delayed answer');
    await button('Submit seller answer').click();
    await third;
    await button('Synthetic additional market').click();
    await label('No approved questions on this page.').waitFor();
    assert.equal(await label(publishedQuestion.body).count(), 0);
    const old = page.waitForResponse(response => response.url().endsWith(rpc + 'wantiss_general_answer_question'));
    releaseOld();
    await old;
    await page.waitForLoadState('networkidle');
    assert.equal(await notice.innerText(), 'Answer submitted for moderation');
    await button('Switch merchant fixture').click();
    await button('Product questions').waitFor({state: 'hidden'});
    assert.equal(await button('Answer as seller').count(), 0);
    assert.deepEqual(errors, []);
    const result = {questionId: publishedQuestion.id, pendingAnswerId: pendingAnswer.id, failedReadRetry: true,
      sameOperationAfterUnconfirmedResponse: true, sellerPendingReadback: true, marketIsolation: true,
      lateReceiptIgnored: true, ineligibleRoleHidden: true, mismatchedReadbacksDenied: mismatches.length, writeRequests: writes.length};
    fs.writeFileSync(path.join(evidence, 'mounted.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
  } finally {
    releaseOld();
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

fs.mkdirSync(evidence, {recursive: true});
run().catch(error => {console.error(error); process.exitCode = 1;});
