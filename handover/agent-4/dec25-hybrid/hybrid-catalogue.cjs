const assert = require('node:assert/strict');

const features = {
  glowz: {
    namespace: '45',
    screenId: 'WTX-GLOWZ-C-c3caefc547d3',
    names: ['Natural hair consultation', 'Studio manicure consultation', 'Event makeup fitting'],
    resourceKind: 'calendar',
  },
  gatherz: {
    namespace: '46',
    screenId: 'WTX-GATHERZ-C-7d133be21bb2',
    names: ['Community printmaking session', 'Neighbourhood poetry reading', 'Weekend heritage walk'],
    resourceKind: 'capacity-pool',
  },
};

const variantNames = [
  'business-owner', 'authorized-employee', 'restricted-employee', 'approved-independent',
  'dual-role', 'unrelated', 'revoked-workspace-member', 'revoked-independent',
  'pending-independent', 'rejected-independent', 'pending-business', 'rejected-business',
  'authorized-staff', 'restricted-staff',
];

function catalogue(feature) {
  assert.ok(Object.hasOwn(features, feature), 'Choose glowz or gatherz');
  const { namespace, screenId, names, resourceKind } = features[feature];
  const id = (example, type, record) => `${namespace}${type}00000-0000-4000-8000-${String(example * 100 + record).padStart(12, '0')}`;
  const examples = names.map((title, index) => {
    const ordinal = index + 1;
    const actors = Object.fromEntries(variantNames.map((variant, actorIndex) => [variant, id(ordinal, 1, actorIndex + 1)]));
    const operator = (kind, state, record, grants = []) => {
      const operatorId = id(ordinal, 2, record);
      return {
        operatorId, kind, state, grants: grants.map(variant => actors[variant]),
        recordId: id(ordinal, 3, record), draftId: id(ordinal, 4, record),
        resources: [id(ordinal, 5, record * 2), id(ordinal, 5, record * 2 + 1)],
        workspaceId: kind === 'business' ? id(ordinal, 6, record) : null,
        reviewId: id(ordinal, 7, record),
        title: `${title} / ${record}`,
      };
    };
    const contexts = {
      business: operator('business', 'approved', 1, ['business-owner', 'authorized-employee', 'dual-role']),
      independent: operator('independent', 'approved', 2, ['approved-independent']),
      dualIndependent: operator('independent', 'approved', 3, ['dual-role']),
      revokedIndependent: operator('independent', 'revoked', 4),
      pendingIndependent: operator('independent', 'pending', 5),
      rejectedIndependent: operator('independent', 'rejected', 6),
      pendingBusiness: operator('business', 'pending', 7),
      rejectedBusiness: operator('business', 'rejected', 8),
    };
    return { ordinal, actors, contexts };
  });
  return { feature, screenId, resourceKind, examples };
}

// Check an observation returned by a mounted or HTTP adapter. Private draft IDs
// stay scoped to an authorized operator context. Staff review and public reads
// have distinct observations and never need the local draft or authority payload.
function assertObservation(observation, { operatorId, recordId, draftId, resources }, audience) {
  assert.equal(observation.operatorId, operatorId);
  assert.equal(observation.recordId, recordId);
  if (audience === 'operator') {
    assert.equal(observation.draftId, draftId);
    assert.deepEqual(observation.resources, resources);
    return;
  }
  for (const field of ['draftId', 'resources', 'grants', 'permissions']) {
    assert.equal(Object.hasOwn(observation, field), false, `${audience}: unexpected private field ${field}`);
  }
}

module.exports = { assertObservation, catalogue, variantNames };

if (require.main === module) console.log(JSON.stringify(catalogue(process.argv[2]), null, 2));
