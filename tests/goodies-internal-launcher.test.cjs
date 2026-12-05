const { test } = require('node:test');
const assert = require('node:assert/strict');
const { launchEnv } = require('../scripts/start-goodies-internal.cjs');
test('launcher sets both flags without mutating parent or disabling Metro inlining',()=>{
 const base={ EXPO_NO_CLIENT_ENV_VARS:'1', EXPO_PUBLIC_WANTISS_INTERNAL_GOODIES_PREVIEW:'0', OTHER:'preserved' };
 const code='11111111-1111-4111-8111-111111111111';
 const env=launchEnv(base,code);
 assert.equal(env.EXPO_PUBLIC_WANTISS_INTERNAL_GOODIES_PREVIEW,'1');
 assert.equal(env.EXPO_PUBLIC_WANTISS_INTERNAL_GOODIES_PROOF,code);
 assert.equal(env.EXPO_NO_CLIENT_ENV_VARS,undefined);
 assert.equal(env.OTHER,'preserved');
 assert.equal(base.EXPO_NO_CLIENT_ENV_VARS,'1');
 assert.equal(base.EXPO_PUBLIC_WANTISS_INTERNAL_GOODIES_PREVIEW,'0');
});
test('launcher rejects absent and malformed challenge',()=>{
 for(const value of ['', 'invalid', undefined]) assert.throws(()=>launchEnv({},value));
});
