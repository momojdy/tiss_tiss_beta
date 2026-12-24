const assert = require('node:assert/strict');
const { createHash } = require('node:crypto');
const { readFileSync } = require('node:fs');
const path = require('node:path');

const statuses = ['passed', 'failed', 'blocked', 'skipped'];
const pillars = ['buyer', 'business-space', 'admin', 'supabase', 'courier', 'cms'];
const sha = /^[0-9a-f]{40}$/;
const hexDigest = /^[0-9a-f]{64}$/;
const unique = values => [...new Set(values)].sort();

function index(entries, name, key = 'id') {
  const result = new Map();
  for (const entry of entries) {
    assert.ok(entry[key] && !result.has(entry[key]), `Duplicate or missing ${name}: ${entry[key]}`);
    result.set(entry[key], entry);
  }
  return result;
}

function report(manifest, registries, verifyEvidence, selectedId) {
  const { cases, targets = {}, states = [], fixtures = [] } = manifest;
  assert.ok(Array.isArray(cases), 'Missing cases array');
  for (const [pillar, revision] of Object.entries(targets)) assert.match(revision, sha, pillar);
  const stateIndex = index(states, 'state');
  const fixtureIndex = index(fixtures, 'fixture group');
  for (const state of states) {
    assert.ok(registries.screens.has(state.screenId) && state.label, `Unregistered state reference: ${state.id}`);
  }
  for (const group of fixtures) {
    assert.ok(group.variant && Array.isArray(group.recordIds), `Invalid fixture group: ${group.id}`);
    assert.equal(unique(group.recordIds).length, group.recordIds.length, `Repeated fixture record: ${group.id}`);
  }

  const rows = cases.map(entry => {
    for (const field of ['scenario', 'layer', 'evidence']) assert.ok(entry[field], `Missing ${field}`);
    assert.ok(statuses.includes(entry.status), `Unknown status: ${entry.status}`);
    const { screenIds = [], interactionIds = [], stateIds = [], instances = [], records = [], testedPillars = [] } = entry;
    assert.ok(screenIds.length || interactionIds.length || stateIds.length, `Missing inventory references: ${entry.scenario}`);
    for (const id of screenIds) assert.ok(registries.screens.has(id), `Unknown screen: ${id}`);
    for (const id of interactionIds) assert.ok(registries.interactions.has(id), `Unknown interaction: ${id}`);
    for (const id of stateIds) assert.ok(screenIds.includes(stateIndex.get(id)?.screenId), `Unlinked state: ${id}`);
    for (const { interactionId, instanceId, stateId } of instances) {
      assert.ok(interactionIds.includes(interactionId) && registries.controls.has(interactionId) && instanceId,
        `Unlinked control instance: ${instanceId}`);
      assert.ok(!stateId || stateIds.includes(stateId), `Unlinked instance state: ${stateId}`);
    }
    for (const { fixtureId, recordId } of records) {
      assert.ok(fixtureIndex.get(fixtureId)?.recordIds.includes(recordId), `Unregistered fixture record: ${recordId}`);
    }
    for (const pillar of testedPillars) assert.ok(pillars.includes(pillar), `Unknown evidence pillar: ${pillar}`);
    if (entry.evidenceSha256) assert.match(entry.evidenceSha256, hexDigest);
    const revisions = entry.revisions ?? (entry.revision ? { consumer: entry.revision } : {});
    assert.ok(Object.keys(revisions).length, `Missing tested revisions: ${entry.scenario}`);
    for (const revision of Object.values(revisions)) assert.match(revision, sha);
    const platforms = Object.entries(revisions);
    const comparison = platforms.some(([repo, rev]) => targets[repo] && targets[repo] !== rev)
      ? 'different-revision' : platforms.every(([repo, rev]) => targets[repo] === rev) ? 'current' : 'unpaired';
    const candidateInputs = entry.candidateInputs ?? [];
    assert.ok(Array.isArray(candidateInputs), 'Candidate inputs must be an array');
    for (const input of candidateInputs) {
      assert.ok(input.evidence && typeof input.evidence === 'string', 'Missing candidate input path');
      assert.match(input.evidenceSha256, hexDigest);
    }
    const integrity = verifyEvidence(entry);
    const candidateVerified = candidateInputs.length > 0
      && candidateInputs.every(input => verifyEvidence(input) === 'verified');
    return {
      ...entry, revisions, comparison, integrity, candidateVerified,
      screenIds, interactionIds, stateIds, instances, records, testedPillars,
    };
  });

  if (selectedId) assert.ok(registries.screens.has(selectedId) || registries.interactions.has(selectedId)
    || stateIndex.has(selectedId), `Unknown inventory ID: ${selectedId}`);
  const selected = rows.filter(item => !selectedId || [item.screenIds, item.interactionIds, item.stateIds]
    .some(ids => ids.includes(selectedId)));
  const layers = unique(selected.map(row => row.layer)).map(layer => {
    const runs = selected.filter(row => row.layer === layer);
    const current = runs.filter(row => row.status === 'passed' && row.comparison === 'current'
      && row.integrity === 'verified' && !row.candidateInputs?.length);
    const controls = unique(current.flatMap(row => row.interactionIds));
    const instanceKeys = unique(current.flatMap(row => row.instances.map(value =>
      JSON.stringify([value.interactionId, value.instanceId, value.stateId ?? null]))));
    const coveredPillars = Object.fromEntries(pillars.map(pillar =>
      [pillar, current.filter(value => value.testedPillars.includes(pillar)).length]));
    return {
      layer,
      outcomes: Object.fromEntries(statuses.map(status => [status, runs.filter(row => row.status === status).length])),
      evidence: {
        currentVerifiedPasses: current.length,
        differentRevisionPasses: runs.filter(row => row.status === 'passed' && row.comparison === 'different-revision').length,
        unverifiedPasses: runs.filter(row => row.status === 'passed' && row.integrity !== 'verified').length,
        unpairedPasses: runs.filter(row => row.status === 'passed' && row.comparison === 'unpaired').length,
        candidateVerifiedPasses: runs.filter(row => row.status === 'passed' && row.candidateVerified && row.integrity === 'verified').length,
      },
      screensWithCurrentEvidence: unique(current.flatMap(row => row.screenIds)),
      statesWithCurrentEvidence: unique(current.flatMap(row => row.stateIds)),
      interactionTemplatesWithCurrentEvidence: controls,
      controlTemplatesWithCurrentEvidence: controls.filter(id => registries.controls.has(id)),
      exercisedInstances: instanceKeys.map(key => JSON.parse(key)),
      testedPillars: coveredPillars,
      fixtures: fixtures.map(group => {
        const recordIds = unique(current.flatMap(row => row.records
          .filter(record => record.fixtureId === group.id).map(record => record.recordId)));
        return {
          fixtureId: group.id, variant: group.variant, catalogued: group.recordIds.length, readBack: recordIds.length,
          recordIds, threeRecordsVerified: recordIds.length >= 3,
        };
      }),
    };
  });
  return { targets, selectedId: selectedId ?? null, layers, cases: selected };
}

function cli([manifestFile, selected]) {
  assert.ok(manifestFile, 'Usage: node report-feature-acceptance.cjs MANIFEST [SCREEN_OR_INTERACTION_OR_STATE]');
  const root = path.resolve(__dirname, '../../..');
  const inventory = relative => JSON.parse(readFileSync(path.join(root, 'docs/production-readiness', relative)));
  const interactions = inventory('INTERACTION_INVENTORY.json').records;
  const registries = {
    screens: new Set(inventory('MASTER_SCREEN_INVENTORY.json').records.map(([id]) => id)),
    interactions: new Set(interactions.map(([id]) => id)),
    controls: new Set(interactions.filter(row => row[4] === 'control').map(([id]) => id)),
  };
  const manifestPath = path.resolve(manifestFile);
  const manifest = JSON.parse(readFileSync(manifestPath));
  const result = report(manifest, registries, entry => {
    let content;
    try {
      content = readFileSync(path.resolve(path.dirname(manifestPath), entry.evidence));
    } catch (error) {
      if (error.code === 'ENOENT') return 'missing';
      throw error;
    }
    if (!entry.evidenceSha256) return 'present-unpinned';
    return createHash('sha256').update(content).digest('hex') === entry.evidenceSha256 ? 'verified' : 'digest-mismatch';
  }, selected);
  console.log(JSON.stringify(result, null, 2));
}

if (require.main === module) cli(process.argv.slice(2));
module.exports = { report };
