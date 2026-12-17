const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const [manifestPath, selectedId] = process.argv.slice(2);
assert.ok(manifestPath, 'Usage: node scripts/report-production-qa.cjs RUNS.json [SCREEN_OR_INTERACTION_ID]');

const register = path.join(__dirname, '../docs/production-readiness');
const readJson = filename => JSON.parse(readFileSync(filename, 'utf8'));
const registries = {
  screenIds: new Set(readJson(path.join(register, 'MASTER_SCREEN_INVENTORY.json')).records.map(([id]) => id)),
  interactionIds: new Set(readJson(path.join(register, 'INTERACTION_INVENTORY.json')).records.map(([id]) => id)),
};
const validStatuses = new Set(['passed', 'failed', 'skipped', 'blocked']);
const manifest = readJson(manifestPath);
assert.ok(Array.isArray(manifest.cases), 'The run manifest must have a cases array');
assert.ok(!selectedId || Object.values(registries).some(ids => ids.has(selectedId)), `Unknown inventory ID: ${selectedId}`);

for (const item of manifest.cases) {
  for (const field of ['scenario', 'layer', 'revision', 'evidence']) {
    assert.ok(typeof item[field] === 'string' && item[field].trim(), `Missing ${field} in run case`);
  }
  assert.ok(validStatuses.has(item.status), `Invalid status for ${item.scenario}: ${item.status}`);
  for (const [field, knownIds] of Object.entries(registries)) {
    assert.ok(Array.isArray(item[field]), `Missing ${field} array for ${item.scenario}`);
    for (const id of item[field]) assert.ok(knownIds.has(id), `Unknown ${field} entry: ${id}`);
  }
  assert.ok(item.screenIds.length || item.interactionIds.length, `No inventory IDs linked to ${item.scenario}`);
}

const cases = manifest.cases.filter(item => (
  !selectedId || item.screenIds.includes(selectedId) || item.interactionIds.includes(selectedId)
));
const layers = [...new Set(cases.map(item => item.layer))].map(layer => {
  const runs = cases.filter(item => item.layer === layer);
  const passed = runs.filter(item => item.status === 'passed');
  return {
    layer,
    cases: Object.fromEntries([...validStatuses].map(status => [status, runs.filter(item => item.status === status).length])),
    screenIdsWithPassingEvidence: new Set(passed.flatMap(item => item.screenIds)).size,
    interactionIdsWithPassingEvidence: new Set(passed.flatMap(item => item.interactionIds)).size,
  };
});

console.log(JSON.stringify({
  selectedId: selectedId ?? null,
  inventory: { screenCandidates: registries.screenIds.size, interactionEntries: registries.interactionIds.size },
  layers,
  cases,
}, null, 2));
