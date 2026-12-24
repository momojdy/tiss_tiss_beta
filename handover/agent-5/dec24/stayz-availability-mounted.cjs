const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {chromium} = require('playwright');
const serve = require('../../../scripts/serve-census-export.cjs');

const [directory, fixturePath, evidence] = process.argv.slice(2);
assert(directory && fixturePath && evidence, 'Pass the Stayz merchant web export, isolated fixture and evidence directory');
const fixture = JSON.parse(fs.readFileSync(fixturePath, 'utf8'));
const {property, other, business, anotherBusiness, dates, hours, otherDates, workspaceRows} = fixture;
const third = workspaceRows.find(row => row.status === 'published' && row.id !== property.id && row.id !== other.id);
const backend = 'https://ycbirmgppwavorwudlrv.supabase.co';
const rpc = '/rest/v1/rpc/';

async function verify() {
  const server = serve(directory);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const origin = 'http://127.0.0.1:' + server.address().port;
  const browser = await chromium.launch({executablePath: process.env.CHROMIUM, args: [
    '--no-sandbox', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1',
  ]});
  const page = await browser.newPage({viewport: {width: 390, height: 860}, timezoneId: 'UTC', serviceWorkers: 'block'});
  page.setDefaultTimeout(12000);
  await page.clock.setFixedTime(new Date('2026-12-24T12:00:00Z'));
  const errors = [], workspaceRead = [], dateRead = [], hourRead = [], unsupported = [];
  page.on('pageerror', error => errors.push(error.message));
  await page.routeWebSocket('**/*', socket => socket.close());
  let releaseThird, initialDateFailure = true;
  const held = new Promise(resolve => { releaseThird = resolve; });
  try {
    await page.route('**/*', async route => {
      const request = route.request(), url = new URL(request.url());
      if (url.origin === origin || ['data:', 'blob:'].includes(url.protocol)) return route.continue();
      if (url.origin !== backend) return route.abort();
      const reply = json => route.fulfill({json});
      if (url.pathname.endsWith('/feature_orders') && request.method() === 'GET') return reply([]);
      if (!url.pathname.startsWith(rpc)) return route.abort();
      const routine = url.pathname.slice(rpc.length), args = request.postDataJSON();
      if (routine === 'wantiss_stayz_merchant_discovery_status_v1') {
        assert([business, anotherBusiness].includes(args.p_business));
        return reply(args.p_business === business ? workspaceRows : []);
      }
      if (routine === 'wantiss_stayz_vendor_workspace_v1') {
        workspaceRead.push(args);
        assert.equal(args.p_business, business);
        assert(workspaceRows.some(row => row.id === args.p_listing));
        if (workspaceRead.length === 1) return reply({id: other.id, status: 'published'});
        return reply({id: args.p_listing, status: 'published'});
      }
      if (routine === 'stayz_unavailable_dates') {
        dateRead.push(args.p_listing);
        if (args.p_listing === third.id) {
          await held;
          return reply(['2026-12-31']).catch(() => undefined);
        }
        if (args.p_listing === other.id) return reply(otherDates);
        assert.equal(args.p_listing, property.id);
        if (initialDateFailure) {
          initialDateFailure = false;
          return reply(['2026-02-30']);
        }
        return reply(dates);
      }
      if (routine === 'stayz_busy_hours') {
        hourRead.push(args);
        assert.equal(args.p_listing, property.id);
        assert(Object.hasOwn(hours, args.p_date));
        return reply(hours[args.p_date]);
      }
      unsupported.push(routine);
      return route.abort();
    });

    const button = name => page.getByRole('button', {name, exact: true});
    const label = text => page.getByText(text, {exact: true});
    const panel = title => button('Availability · ' + title);
    await page.goto(origin);
    await panel(property.title).click();
    const error = label('Could not load Stayz availability.');
    await error.waitFor();
    assert.deepEqual(dateRead, []);
    assert.equal(await button(dates[0]).count(), 0);
    const malformed = page.waitForResponse(response => response.url().endsWith(rpc + 'stayz_unavailable_dates'));
    await button('Retry').click();
    await malformed;
    await error.waitFor();
    assert.deepEqual(dateRead, [property.id]);
    await button('Retry').click();
    await button(dates[0]).click();
    await label(hours[dates[0]].join(' · ')).waitFor();
    const enteredDate = page.getByLabel('Busy hours date (YYYY-MM-DD)', {exact: true});
    await enteredDate.fill('2026-02-30');
    assert.equal(await button('Check busy hours').isEnabled(), false);
    await enteredDate.fill('2026-12-26');
    await button('Check busy hours').click();
    await label(hours['2026-12-26'].join(' · ')).scrollIntoViewIfNeeded();
    await page.screenshot({path: path.join(evidence, 'merchant-availability-hours.png')});
    await enteredDate.fill('2026-12-25');
    await button('Check busy hours').click();
    await label('No busy hours reported for this date.').waitFor();
    assert.deepEqual(hourRead, [dates[0], '2026-12-26', '2026-12-25'].map(p_date => ({p_listing: property.id, p_date})));
    assert.equal(await button('2026-12-29').count(), 0);

    await button('Close availability').click();
    await panel(other.title).click();
    await label('No reported unavailable overnight dates this month.').waitFor();
    assert.equal(await button(dates[0]).count(), 0);
    await button('Next month').click();
    await button(otherDates[0]).waitFor();
    await button('Close availability').click();

    const stale = page.waitForRequest(request => request.url().endsWith(rpc + 'stayz_unavailable_dates') &&
      request.postDataJSON().p_listing === third.id);
    await panel(third.title).click();
    await stale;
    await button('Switch Stayz fixture workspace').click();
    await panel(third.title).waitFor({state: 'hidden'});
    releaseThird();
    await page.waitForLoadState('networkidle');
    assert.equal(await button('2026-12-31').count(), 0);
    assert.equal(await button('Close availability').count(), 0);
    assert.deepEqual(unsupported, []);
    assert.deepEqual(errors, []);
    const result = {propertyId: property.id, comparedReadback: dates, propertyCheckedBeforeAvailability: true,
      malformedResponseRequiresRetry: true, dayUseHoursWithoutUnavailableOvernightDate: true, emptyMonthAndHours: true, otherPropertyIsolated: true,
      lateWorkspaceResponseIgnored: true, workspaceReads: workspaceRead.length, availabilityReads: dateRead.length,
      hourReads: hourRead.length, mutationCalls: 0};
    fs.writeFileSync(path.join(evidence, 'mounted.json'), JSON.stringify(result, null, 2) + '\n');
    console.log(JSON.stringify(result, null, 2));
  } finally {
    releaseThird();
    await browser.close();
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
}

fs.mkdirSync(evidence, {recursive: true});
verify().catch(error => {console.error(error); process.exitCode = 1;});
