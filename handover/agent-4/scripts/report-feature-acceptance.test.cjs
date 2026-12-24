const assert = require('node:assert/strict');
const { test } = require('node:test');
const { report } = require('./report-feature-acceptance.cjs');

const current = 'c'.repeat(40);
const previous = 'b'.repeat(40);
const registries = {
  screens: new Set(['screen']),
  interactions: new Set(['control', 'navigation']),
  controls: new Set(['control']),
};
const common = {
  layer: 'browser', screenIds: ['screen'], interactionIds: ['control', 'navigation'],
  stateIds: ['loaded'], testedPillars: ['buyer'], evidence: 'fixture.log', revisions: { consumer: current },
};
const manifest = {
  targets: { consumer: current },
  states: [{ id: 'loaded', screenId: 'screen', label: 'Loaded' }],
  fixtures: [{ id: 'fixture', variant: 'available', recordIds: ['a', 'b', 'c'] }],
  cases: [
    ...['a', 'b', 'c'].map(recordId => ({
      ...common, scenario: 'Current record ' + recordId, status: 'passed',
      records: [{ fixtureId: 'fixture', recordId }],
      instances: [{ interactionId: 'control', instanceId: recordId, stateId: 'loaded' }],
    })),
    { ...common, scenario: 'Historical', status: 'passed', revisions: { consumer: previous } },
    { ...common, scenario: 'Digest mismatch', status: 'passed' },
    { ...common, scenario: 'Blocked', status: 'blocked', layer: 'native' },
    { ...common, scenario: 'Failed', status: 'failed', layer: 'native' },
    { ...common, scenario: 'Skipped', status: 'skipped', layer: 'native' },
  ],
};

test('counts exact verified controls and distinct records per evidence layer', () => {
  const result = report(manifest, registries, row => row.scenario === 'Digest mismatch' ? 'digest-mismatch' : 'verified', 'loaded');
  const [browser, native] = result.layers;
  assert.deepEqual(browser.outcomes, { passed: 5, failed: 0, blocked: 0, skipped: 0 });
  assert.deepEqual(browser.evidence, { currentVerifiedPasses: 3, differentRevisionPasses: 1, unverifiedPasses: 1, unpairedPasses: 0, candidateVerifiedPasses: 0 });
  assert.equal(browser.exercisedInstances.length, 3);
  assert.deepEqual(browser.controlTemplatesWithCurrentEvidence, ['control']);
  assert.deepEqual(browser.interactionTemplatesWithCurrentEvidence, ['control', 'navigation']);
  assert.deepEqual(browser.statesWithCurrentEvidence, ['loaded']);
  assert.deepEqual(browser.fixtures[0].recordIds, ['a', 'b', 'c']);
  assert.equal(browser.fixtures[0].threeRecordsVerified, true);
  assert.equal(browser.testedPillars.buyer, 3);
  assert.deepEqual(native.outcomes, { passed: 0, failed: 1, blocked: 1, skipped: 1 });
  assert.equal(native.fixtures[0].threeRecordsVerified, false);
});

test('rejects an instance inferred from navigation and an unlinked state', () => {
  const [case1] = manifest.cases;
  assert.throws(() => report({ ...manifest, cases: [{
    ...case1, instances: [{ interactionId: 'navigation', instanceId: 'a' }],
  }] }, registries, () => 'verified'), /Unlinked control instance/);
  assert.throws(() => report({ ...manifest, cases: [{ ...case1, stateIds: ['missing'] }] },
    registries, () => 'verified'), /Unlinked state/);
});

test('a pinned candidate never contributes to main coverage', () => {
  const candidate = {
    ...manifest.cases[0],
    candidateInputs: [{ evidence: 'change.patch', evidenceSha256: 'a'.repeat(64) }],
  };
  const candidateRun = { ...manifest, cases: [candidate] };
  const [pinned] = report(candidateRun, registries, () => 'verified').layers;
  assert.equal(pinned.evidence.candidateVerifiedPasses, 1);
  assert.equal(pinned.evidence.currentVerifiedPasses, 0);
  assert.equal(pinned.fixtures[0].readBack, 0);
  const [changed] = report(candidateRun, registries, item =>
    item.evidence === 'change.patch' ? 'digest-mismatch' : 'verified').layers;
  assert.equal(changed.evidence.candidateVerifiedPasses, 0);
  assert.equal(changed.evidence.currentVerifiedPasses, 0);
});
