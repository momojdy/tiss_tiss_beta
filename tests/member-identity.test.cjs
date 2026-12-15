const assert = require('node:assert/strict');
const { test } = require('node:test');
const { compactBioSpacing, formatBirthdayInput, genderSymbol, initialGenderChoice, validBirthday, validSignature } = require('../src/shared/member/memberIdentity.ts');

test('gender labels match the selected or self-described identity', () => {
  assert.equal(genderSymbol('Male', 'male'), 'gender-male');
  assert.equal(genderSymbol('Female', 'female'), 'gender-female');
  assert.equal(genderSymbol('Trans Man', 'other'), 'transMan');
  assert.equal(genderSymbol('trans girl', 'other'), 'transWoman');
  assert.equal(genderSymbol('non‑binary', 'other'), 'gender-non-binary');
  assert.equal(genderSymbol('a custom description', 'other'), 'account-outline');
  assert.equal(initialGenderChoice('Female', null), 'female');
  assert.equal(initialGenderChoice('Female', 'other'), 'other');
});

test('birthday adds separators while typing and supports pasting and deleting', () => {
  assert.equal(formatBirthdayInput('1996', '199'), '1996-');
  assert.equal(formatBirthdayInput('1996-02', '1996-0'), '1996-02-');
  assert.equal(formatBirthdayInput('1996-02', '1996-02-'), '1996-02');
  assert.equal(formatBirthdayInput('1996-0', '1996-02'), '1996-0');
  assert.equal(formatBirthdayInput('1996/02/29', ''), '1996-02-29');
  assert.equal(validBirthday('1996-02-29'), true);
  assert.equal(validBirthday('1997-02-29'), false);
  assert.equal(validBirthday('9999-01-01'), false);
});

test('self-introduction preserves text and limits blank gaps to one row', () => {
  assert.equal(compactBioSpacing(undefined), '');
  assert.equal(compactBioSpacing('First\nSecond\n\nThird'), 'First\nSecond\n\nThird');
  assert.equal(compactBioSpacing('First\r\n  \r\n\u2028\t\u2029Second 😊'), 'First\n\nSecond 😊');
  assert.equal(compactBioSpacing('First\n\n\n\n'), 'First\n\n');
});

test('signature renderer only accepts bounded move and line paths', () => {
  assert.equal(validSignature('M100 100 L101 101 M500 400 L999 1'), true);
  assert.equal(validSignature('M100 100'), false);
  assert.equal(validSignature('<svg onload="x">'), false);
  assert.equal(validSignature('M1 1' + ' L2 2'.repeat(1300)), false);
});

test('the signature orientation requests restore portrait in order during a quick exit and reopen', async () => {
  const fs = require('node:fs');
  const path = require('node:path');
  const ts = require('typescript');
  const file = path.join(__dirname, '../src/screens/Main/profilePreview/useSignatureOrientation.native.ts');
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS },
  }).outputText;
  const calls = [];
  let close;
  let completeLandscape;
  const modules = {
    react: { useEffect(effect) { close = effect(); } },
    'expo-screen-orientation': {
      OrientationLock: { LANDSCAPE: 'landscape', PORTRAIT_UP: 'portrait' },
      lockAsync(mode) {
        calls.push(mode);
        if (calls.length === 1) return new Promise(resolve => { completeLandscape = resolve; });
        return Promise.resolve();
      },
    },
  };
  const exported = {};
  new Function('exports', 'require', code)(exported, name => modules[name]);

  const flush = () => new Promise(resolve => setImmediate(resolve));
  exported.useSignatureOrientation(false);
  await flush();
  assert.deepEqual(calls, []);
  exported.useSignatureOrientation(true);
  await flush();
  close();
  exported.useSignatureOrientation(true);
  close();
  assert.deepEqual(calls, ['landscape']);
  completeLandscape();
  await flush();
  assert.deepEqual(calls, ['landscape', 'portrait', 'landscape', 'portrait']);
});
