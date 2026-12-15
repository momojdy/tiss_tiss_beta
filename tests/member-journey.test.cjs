const assert = require('node:assert/strict');
const { test } = require('node:test');
const { readMemberTenure } = require('../src/screens/Main/profilePreview/memberJourney.ts');

test('Days with us uses complete elapsed days from the registered instant', () => {
  const createdAt = '2026-12-13T21:00:00-05:00';
  const now = Date.parse('2026-12-15T02:00:00Z');
  assert.equal(readMemberTenure(createdAt, now - 1).days, 0);
  assert.equal(readMemberTenure(createdAt, now).days, 1);
  assert.equal(readMemberTenure(createdAt, now).joinedAt.toISOString(), '2026-12-14T02:00:00.000Z');
});

test('missing, invalid and future account dates remain unavailable', () => {
  const now = Date.parse('2026-12-15T02:00:00Z');
  assert.equal(readMemberTenure(null, now), null);
  assert.equal(readMemberTenure('not a date', now), null);
  assert.equal(readMemberTenure('2026-12-16T02:00:00Z', now), null);
});
