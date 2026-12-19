import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { accountText, hasAccountText } from '../src/lib/accountText.ts';
import { translateMain } from '../src/lib/mainLanguageCopy.ts';
const registry = JSON.parse(readFileSync('src/content/accountSurfaceCopy.json','utf8'));
test('Me settings, security and addresses have local copy without CMS entries',()=>{
 const screens = registry.filter(s=>hasAccountText(s.key));
 assert.ok(screens.length>=16);
 for (const screen of screens) for (const {fallback} of screen.fields) {
  if (fallback === 'Wantiss') continue;
  const values = ['fr','es','ht','zh-Hans'].map(locale=>{
   const local = accountText(locale,fallback);
   return local === fallback ? translateMain(fallback,locale) : local;
  });
  values.forEach((value,i)=>{
   assert.ok(value.trim());
   if(i===0 && ['Message','Version 1.10','Application','Version'].includes(fallback))return;
   assert.notEqual(value,fallback,fallback);
  });
 }
});
test('Security alerts distinguish deactivation from deletion',()=>{
 for (const locale of ['fr','es','ht','zh-Hans']) {
  assert.notEqual(accountText(locale,'Deactivate Wantiss account?'),accountText(locale,'Request account deletion?'));
  assert.notEqual(accountText(locale,'Verification failed'),'Verification failed');
  assert.equal(accountText(locale,'Google'),'Google');
 }
});

import { vendorAccountText } from '../src/lib/vendorAccountText.ts';
test('Business Space home and account copy covers all registered Chinese labels and action semantics',()=>{
 const screens=registry.filter(s=>s.key.startsWith('dictionary.account.vendor.businessspace'));
 assert.equal(screens.length,2);
 for(const screen of screens) for(const {fallback} of screen.fields){
  const value=vendorAccountText('zh-Hans',fallback);
  assert.notEqual(value===fallback?translateMain(fallback,'zh-Hans'):value,fallback,fallback);
 }
 assert.equal(vendorAccountText('ht','Closed'),'Fèmen');
 assert.equal(vendorAccountText('fr','Resume'),'Reprendre');
 assert.equal(vendorAccountText('es','Highshop'),'Highshop');
});
