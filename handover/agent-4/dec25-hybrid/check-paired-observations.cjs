const assert = require('node:assert/strict');
const fs = require('node:fs');
const { catalogue } = require('./hybrid-catalogue.cjs');

const file = process.argv[2];
assert.ok(file, 'Pass the scoped-records.json receipt from the paired operator replay');
const { rows, audit } = JSON.parse(fs.readFileSync(file, 'utf8'));
assert.equal(rows.length, 4);
for (const feature of ['glowz', 'gatherz']) {
  const [fixture] = catalogue(feature).examples;
  for (const candidate of [fixture.contexts.business, fixture.contexts.dualIndependent]) {
    const matched = rows.filter(row => row.feature === feature && row.operator === candidate.operatorId);
    assert.equal(matched.length, 1);
    const [row] = matched;
    assert.equal(row.resource, candidate.draftId);
    assert.equal(row.status, 'draft');
    assert.match(String(row.revision), /^[1-9]\d*$/);
    assert.equal(row.context.operator, candidate.operatorId);
    assert.equal(row.context.feature, feature);
    assert.equal(row.context.actor, fixture.actors['authorized-staff']);
    assert.notEqual(row.context.actor, fixture.actors['dual-role']);
    assert.equal(row.context.owner, candidate.kind);
    assert.equal(row.context.workspace, candidate.workspaceId);
    assert.ok(audit.some(entry => entry.record_id === row.resource && entry.revision === row.revision));
  }
  console.log(`PASS ${feature} business and independent operator/draft identities match the mounted candidate evidence`);
}
