const assert = require('node:assert/strict');

module.exports = async function verifySettingsAppearance({ actors, pg, scenario, withPage, evidence }) {
  const { owner } = actors;
  assert.match(owner.id, /^[a-f0-9-]{36}$/i);
  pg(`insert into public.account_modes(user_id, mode) values ('${owner.id}', 'buyer') on conflict do nothing;
      insert into public.user_settings(user_id, language) values ('${owner.id}', 'Français')
      on conflict (user_id) do update set language=excluded.language;`);

  const colors = heading => heading.evaluate(title => {
    const header = title.parentElement;
    return {
      page: getComputedStyle(header.parentElement).backgroundColor,
      header: getComputedStyle(header).backgroundColor,
      title: getComputedStyle(title).color,
    };
  });
  async function chooseAppearance(ui, mode) {
    const { page } = ui;
    await page.getByTestId('main-appearance-open').tap();
    await page.getByTestId(`main-appearance-${mode}`).tap();
    const save = page.getByTestId('main-appearance-save');
    await save.tap();
    await save.waitFor({ state: 'hidden' });
  }

  await scenario('Buyer Settings Detail follows manual Main appearance while preserving the saved language', () =>
    withPage({}, async ui => {
      const { page, text } = ui;
      await ui.fill('Email', owner.email);
      await ui.fill('Password', owner.password);
      await ui.button('Sign in').tap();
      await page.getByTestId('home-dock-me').tap();
      await text('Paramètres').tap();
      await page.getByTestId('main-appearance-open').waitFor();
      await chooseAppearance(ui, 'dark');
      const dark = await colors(text('Paramètres'));
      assert.deepEqual(dark, { page: 'rgb(34, 28, 39)', header: 'rgb(34, 28, 39)', title: 'rgb(245, 239, 246)' });

      await text('Langue').tap();
      await text('Français').waitFor();
      await ui.screenshot('buyer-language-detail-dark');
      assert.deepEqual(await colors(text('Langue')), dark);
      await page.getByRole('radio', { name: 'Français', exact: true, checked: true }).waitFor();
      await ui.label('Retour').tap();
      await text('Paramètres').waitFor();
      await text('Notifications').tap();
      await text('Device notifications').waitFor();
      assert.deepEqual(await colors(text('Notifications')), dark);
      await ui.label('Retour').tap();
      await chooseAppearance(ui, 'light');
      const light = await colors(text('Paramètres'));
      assert.deepEqual(light, { page: 'rgb(255, 255, 255)', header: 'rgb(255, 255, 255)', title: 'rgb(30, 27, 58)' });

      await text('Langue').tap();
      await text('Français').waitFor();
      assert.deepEqual(await colors(text('Langue')), light);
      await page.getByRole('radio', { name: 'Français', exact: true, checked: true }).waitFor();
      await ui.screenshot('buyer-language-detail-light');
      await ui.label('Retour').tap();
      await text('Paramètres').waitFor();
      assert.equal(pg(`select language from public.user_settings where user_id='${owner.id}'`), 'Français');
      assert.equal(ui.requests.filter(({ method, path }) => path === '/rest/v1/user_settings' && method !== 'GET').length, 0);
      evidence.cases.push({ name: 'buyer-settings-detail-appearance', dark, light, scopedDetails: ['Language', 'Notifications'], returnTarget: 'Buyer Settings', locale: 'fr', preferenceWrites: 0 });
    }));
};
