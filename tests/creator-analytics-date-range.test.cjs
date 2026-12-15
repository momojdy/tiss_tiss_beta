const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const ts = require('typescript');

const source = fs.readFileSync(path.join(__dirname, '../src/screens/Main/profilePreview/creator-date-range.ts'), 'utf8');
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } });
const api = {};
new Function('exports', compiled.outputText)(api);

test('seven and 21 days include the current UTC day', () => {
  const now = new Date('2026-03-03T22:00:00Z');
  assert.deepEqual(api.presetRange('7days', now), { start: '2026-02-25', end: '2026-03-03' });
  assert.deepEqual(api.presetRange('21days', now), { start: '2026-02-11', end: '2026-03-03' });
});

test('month and year presets handle shorter months and leap days', () => {
  assert.deepEqual(api.presetRange('month', new Date('2026-03-31T12:00:00Z')),
    { start: '2026-03-01', end: '2026-03-31' });
  assert.deepEqual(api.presetRange('year', new Date('2024-02-29T12:00:00Z')),
    { start: '2023-03-01', end: '2024-02-29' });
});

test('custom periods reject invalid calendar days, inverted periods and future dates', () => {
  const today = '2026-03-03';
  assert.equal(api.isAnalyticsRange({ start: '2024-02-29', end: today }, today), true);
  assert.equal(api.isAnalyticsRange({ start: today, end: today }, today), true);
  assert.equal(api.isAnalyticsRange({ start: '2026-02-30', end: today }, today), false);
  assert.equal(api.isAnalyticsRange({ start: '2026-02-28', end: '2026-02-27' }, today), false);
  assert.equal(api.isAnalyticsRange({ start: today, end: '2026-03-04' }, today), false);
});
