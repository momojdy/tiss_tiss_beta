const assert = require('node:assert/strict');

async function verifyBusinessRange({ actors, businesses, scenario, signIn, withPage, evidence }) {
  await scenario('Business Space Custom range rejects invalid dates and keeps the applied range after cancel', () =>
    withPage({}, async ({ button, fill, label, text, page, screenshot, requests }) => {
      await signIn({ button, fill }, actors.foreignOwner);
      await text(businesses.foreignName).waitFor();
      const dates = await page.evaluate(() => {
        const relative = days => {
          const date = new Date();
          date.setDate(date.getDate() + days);
          return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
        };
        return { future: relative(2), start: relative(-8), end: relative(-2), different: relative(-12) };
      });
      await text('Custom').tap();
      await text('Custom range').waitFor();
      const from = text('From').locator('xpath=..').locator('input[type="date"]');
      const toGroup = text('To').locator('xpath=..');
      const to = toGroup.locator('input[type="date"]');
      const oldPicker = toGroup.locator('[tabindex="0"]');
      if (await to.count() === 0 && await oldPicker.count() === 1) await oldPicker.tap();
      await to.waitFor({ timeout: 4000 });

      const begin = requests.length;
      await to.fill(dates.future);
      await button('Apply range').tap();
      await text('The end date cannot be in the future').waitFor();
      await text('Custom range').waitFor();
      await screenshot('business-custom-future-date');

      await to.fill('');
      await button('Apply range').tap();
      await text('Choose both dates').waitFor();
      await text('Custom range').waitFor();

      await from.fill(dates.start);
      await to.fill(dates.end);
      const refresh = page.waitForResponse(response => {
        if (new URL(response.url()).pathname !== '/rest/v1/rpc/goodies_vendor_dashboard_range') return false;
        const args = response.request().postDataJSON();
        return args?.p_business === businesses.foreignBusiness && args.p_from === dates.start && args.p_to === dates.end;
      });
      await button('Apply range').tap();
      await refresh;
      await text('Custom range').waitFor({ state: 'hidden' });
      await text(businesses.foreignName).waitFor();
      await text('Custom').tap();
      assert.equal(await from.inputValue(), dates.start);
      assert.equal(await to.inputValue(), dates.end);
      await text('Choose both dates').waitFor({ state: 'hidden' });
      await screenshot('business-custom-applied-range');

      await from.fill(dates.different);
      await label('Close').tap();
      await text('Custom range').waitFor({ state: 'hidden' });
      await text('Custom').tap();
      assert.equal(await from.inputValue(), dates.start);
      assert.equal(await to.inputValue(), dates.end);
      assert.ok(!requests.slice(begin).some(({ method, path }) =>
        ['PATCH', 'PUT', 'DELETE'].includes(method) || (method === 'POST' && /\/rpc\/(refund_order|request_payout|goodies_request_vendor_payout|goodies_register_payout_destination)$/.test(path))));
      evidence.cases.push({ name: 'business-custom-date-range', futureRejected: true, emptyRejected: true, savedRangeReopened: true, workspaceReadEmitted: true, cancelPreservedRange: true });
    }));
}

module.exports = verifyBusinessRange;
