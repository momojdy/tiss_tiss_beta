const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { existsSync, readFileSync } = require('node:fs');
const path = require('node:path');
const { test } = require('node:test');
const catalogue = require('./fixtures/goodies-fulfillment.json');

const root = path.resolve(__dirname, '../..');

function fixtureId(namespace, name) {
  const bytes = createHash('sha1').update(Buffer.from(namespace.replaceAll('-', ''), 'hex'))
    .update(name).digest().subarray(0, 16);
  bytes[6] = (bytes[6] & 15) | 80;
  bytes[8] = (bytes[8] & 63) | 128;
  return bytes.toString('hex').replace(/^(........)(....)(....)(....)/, '$1-$2-$3-$4-');
}

test('each documented fulfillment variant has three distinct deterministic local cases', () => {
  assert.deepEqual(catalogue.variants, ['pickup', 'platform-courier', 'own-driver']);
  assert.equal(catalogue.lifecycle, 'disposable-local-runner');
  assert.match(catalogue.environment, /^disposable local /);
  const keys = new Set();
  const ids = new Set();
  for (const fixture of catalogue.cases) {
    assert.ok(catalogue.variants.includes(fixture.variant));
    assert.ok(fixture.key.startsWith(fixture.variant + '/'));
    assert.ok(fixture.description && fixture.product);
    assert.equal(fixture.id, fixtureId(catalogue.namespace, catalogue.scope + ':' + fixture.key));
    assert.ok(!keys.has(fixture.key) && !ids.has(fixture.id), 'Duplicate fixture ' + fixture.key);
    keys.add(fixture.key);
    ids.add(fixture.id);
  }
  for (const variant of catalogue.variants) {
    assert.ok(catalogue.cases.filter(item => item.variant === variant).length >= 3, variant);
  }
});

test('all pillars reference one order key and real inventory and runner entries', () => {
  const inventoryPath = path.join(root, 'docs/production-readiness/MASTER_SCREEN_INVENTORY.json');
  const records = JSON.parse(readFileSync(inventoryPath, 'utf8')).records;
  for (const [role, id] of Object.entries(catalogue.surfaceIds)) {
    assert.ok(records.some(row => row[0] === id && row[2] === role), role + ' ' + id);
  }
  for (const fixture of catalogue.cases) {
    assert.deepEqual(fixture.recordReference, {
      consumer: 'orderId', business: 'orderId', admin: 'orderId', supabase: 'goodies_orders.id',
    });
  }
  for (const file of [catalogue.source, catalogue.existingRunner]) {
    assert.ok(existsSync(path.join(root, file)), file);
  }
});
