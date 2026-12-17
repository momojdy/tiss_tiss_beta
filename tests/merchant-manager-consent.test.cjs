const assert = require('node:assert/strict');
const fs = require('node:fs');
const { test } = require('node:test');
const vm = require('node:vm');
const path = require('node:path');

const source = fs.readFileSync(path.join(__dirname, '../docs/general-import/merchant-manager-consent/consent.js'), 'utf8');
const host = 'https://merchant.example.invalid/';
const ticket = 'a'.repeat(43);

function loadPage(url, session = new Map(), key = 'sb_publishable_fixture') {
  const elements = new Map();
  const events = new Map();
  const calls = [];
  const urls = [];
  const document = {
    body: { dataset: { api: 'https://db.example.invalid', publishableKey: key } },
    querySelector(id) {
      if (!elements.has(id)) {
        elements.set(id, {
          hidden: true, textContent: '', focus() {},
          addEventListener(event, callback) { events.set(`${id}:${event}`, callback); },
        });
      }
      return elements.get(id);
    },
  };
  vm.runInNewContext(source, {
    URL, URLSearchParams, document,
    location: { href: url, pathname: '/', replace: (target) => urls.push(target) },
    history: { replaceState: (_state, _unused, target) => urls.push(target) },
    sessionStorage: {
      getItem: (name) => session.get(name) ?? null,
      setItem: (name, value) => session.set(name, value),
      removeItem: (name) => session.delete(name),
    },
    async fetch(target, options) {
      calls.push([target, options]);
      return {
        ok: true, json: async () => target.includes('/auth/v1/')
          ? { access_token: 'fixture-user-token' }
          : { redirect: 'https://chatgpt.com/connector_platform_oauth_redirect' },
      };
    },
  });
  return { document, elements, calls, urls, events };
}

test('a query handoff survives the preview redirect and reopening the same sign-in tab', async () => {
  const session = new Map();
  const first = loadPage(`${host}?ticket=${ticket}`, session);
  assert.equal(first.elements.get('#signin').hidden, false);
  assert.deepEqual(first.urls, ['/']);

  const reopened = loadPage(host, session);
  assert.equal(reopened.elements.get('#signin').hidden, false);
  reopened.document.querySelector('#email').value = 'merchant@example.invalid';
  reopened.elements.get('#password').value = 'fixture-only';
  await reopened.events.get('#signin:submit')({ preventDefault() {}, submitter: {} });
  assert.equal(reopened.elements.get('#consent').hidden, false);
  assert.equal(reopened.calls.length, 1, 'sign-in alone must not send consent');
  await reopened.events.get('#allow:click')();
  assert.deepEqual(JSON.parse(reopened.calls[1][1].body), { ticket });
  assert.equal(session.size, 0);
  assert.equal(reopened.urls.at(-1), 'https://chatgpt.com/connector_platform_oauth_redirect');
});

test('missing, expired and invalid handoffs hide the password form', () => {
  const session = new Map();
  const empty = loadPage(host, session);
  assert.equal(empty.elements.get('#signin').hidden, true);
  assert.match(empty.elements.get('#status').textContent, /select Connect/);
  loadPage(`${host}#ticket=${ticket}`, session);
  assert.equal(session.size, 1, 'an earlier fragment handoff is accepted');
  const [name, value] = [...session][0];
  session.set(name, JSON.stringify({ ...JSON.parse(value), until: 0 }));
  assert.equal(loadPage(host, session).elements.get('#signin').hidden, true);
  assert.equal(loadPage(`${host}?ticket=wrong`, session).elements.get('#signin').hidden, true);
  assert.equal(loadPage(`${host}?ticket=${ticket}`, new Map(), '').elements.get('#signin').hidden, true);
});
