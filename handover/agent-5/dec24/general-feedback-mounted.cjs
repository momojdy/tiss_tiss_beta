const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [baseline, candidate, records, output] = process.argv.slice(2);
assert(baseline && candidate && records && output, 'Provide both Admin exports, the isolated PostgreSQL records and an output directory');
const {initial, firstPage, secondPage} = JSON.parse(fs.readFileSync(records, 'utf8'));
const question = initial.find(row => row.kind === 'question');
const review = initial.find(row => row.kind === 'review');
const expected = secondPage[0];
const backend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/';

async function verify(directory, patched) {
  const server = serve(directory);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM, args: [
    '--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ]});
  const page = await browser.newPage({viewport: {width: 425, height: 880}, serviceWorkers: 'block'});
  page.setDefaultTimeout(12000);
  const errors = [], writes = [], offsets = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket('**/*', socket => socket.close());
  let holdNext = false, releaseOld, activeStaff = 1;
  const heldRead = new Promise(resolve => { releaseOld = resolve; });
  let rows = firstPage;
  try {
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== backend || !url.pathname.startsWith(rpc)) return route.abort();
      const name = url.pathname.slice(rpc.length);
      const args = request.postDataJSON();
      const reply = data => route.fulfill({json: data});
      if (name === 'wantiss_general_admin_orders') return reply([]);
      if (name === 'wantiss_general_feedback_queue') {
        offsets.push(args.p_offset);
        if (!patched) return reply(initial);
        if (offsets.length === 1) return reply({not: 'a valid queue'});
        if (holdNext && activeStaff === 1) {
          holdNext = false;
          await heldRead;
          return reply(initial);
        }
        return reply(activeStaff === 2 ? [] : args.p_offset === 50 ? secondPage : rows);
      }
      assert.equal(name, 'wantiss_general_feedback_decide');
      writes.push(args);
      if (!patched) return reply(false);
      if (args.p_id === expected.id) {
        rows = [question, review];
        return reply(false);
      }
      assert.equal(args.p_id, question.id);
      rows = rows.filter(row => row.id !== args.p_id);
      return reply(true);
    });
    const button = name => page.getByRole('button', {name, exact: true});
    const label = name => page.getByText(name, {exact: true});
    const audit = page.getByLabel('Audit reason', {exact: true});
    const switchStaff = async (owner, level) => {
      activeStaff = owner;
      await page.evaluate(([n, grant]) => globalThis.setFeedbackFixtureStaff(n, grant), [owner, level]);
    };
    async function openDecision(name) {
      await button(name).last().click();
      await audit.fill('Synthetic audit reason');
    }

    await page.goto(origin);
    await button('Open').click();
    await button('Customer feedback').click();
    if (!patched) {
      await label(question.body).waitFor();
      await openDecision('Approve');
      await button('Confirm').click();
      await label('Saved').waitFor();
      assert.equal(writes.length, 1);
      assert.deepEqual(errors, []);
      return {reportedSavedAfterFalseReceipt: true};
    }

    await label('Could not load customer feedback.').waitFor();
    assert.equal(await button('Approve').count(), 0);
    assert.equal(await label('No pending feedback on this page.').count(), 0);
    await button('Retry feedback').click();
    await label(firstPage[0].body).waitFor();
    await button('Next').click();
    await label(expected.body).waitFor();
    assert.deepEqual(offsets.slice(0, 3), [0, 0, 50]);
    await openDecision('Approve');
    await button('Confirm').click();
    await label('Could not confirm the decision. Close this form and check the refreshed queue before trying again.').waitFor();
    assert.equal(await label('Saved').count(), 0);
    assert.equal(await label('Feedback approved').count(), 0);
    assert.deepEqual(writes[0], {p_kind: expected.kind, p_id: expected.id, p_approve: true, p_reason: 'Synthetic audit reason'});
    await button('Confirm').click();
    await label('This feedback page or your access changed. Close the form and reopen the current item.').waitFor();
    assert.equal(writes.length, 1);
    await button('Cancel').click();
    await label(question.body).waitFor();

    await button('Approve').first().click();
    await audit.fill('Synthetic audit reason');
    await button('Confirm').click();
    await label('Feedback approved').waitFor();
    await label(review.body).waitFor();
    await label(question.body).waitFor({state: 'hidden'});
    assert.deepEqual(writes[1], {p_kind: 'question', p_id: question.id, p_approve: true, p_reason: 'Synthetic audit reason'});
    await page.screenshot({path: path.join(output, 'remaining-synthetic-review.png')});
    await openDecision('Reject');
    await switchStaff(1, 'view');
    await button('Confirm').click();
    await label('This feedback page or your access changed. Close the form and reopen the current item.').waitFor();
    assert.equal(writes.length, 2);
    await button('Cancel').click();
    await label(review.body).waitFor({state: 'hidden'});
    assert.equal(await button('Customer feedback').count(), 0);
    await switchStaff(1, 'manage');
    await label(review.body).waitFor();

    holdNext = true;
    const old = page.waitForRequest(request => request.url().endsWith(rpc + 'wantiss_general_feedback_queue'));
    await button('Refresh feedback').click();
    await old;
    await switchStaff(2, 'manage');
    await label('No pending feedback on this page.').waitFor();
    releaseOld();
    await page.waitForLoadState('networkidle');
    assert.equal(await label(question.body).count(), 0);
    assert.equal(await label(review.body).count(), 0);
    assert.equal(await button('Approve').count(), 0);
    assert.deepEqual(errors, []);
    return {malformedReadShowsRetry: true, twoPages: true, falseReceiptHidesSuccessAndInvalidatesForm: true,
      confirmedExactDecision: true, revokedFormDenied: true, previousStaffResponseIgnored: true, decisionCalls: writes.length};
  } finally {
    releaseOld();
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

(async () => {
  fs.mkdirSync(output, {recursive: true});
  const results = {baseline: await verify(baseline, false), candidate: await verify(candidate, true)};
  fs.writeFileSync(path.join(output, 'mounted.json'), JSON.stringify(results, null, 2) + '\n');
  console.log(JSON.stringify(results, null, 2));
})().catch(error => {console.error(error); process.exitCode = 1;});
