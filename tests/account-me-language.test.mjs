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

import { walletAccountText } from '../src/lib/walletAccountText.ts';
import { profileExtraText } from '../src/lib/profileExtraText.ts';
test('Wallet and additional Me and social screens preserve variables in every language',()=>{
 const screens=registry.filter(s=>!hasAccountText(s.key) && !s.key.startsWith('dictionary.account.vendor.'));
 assert.equal(screens.length,36);
 const missing=new Set();
 const tokens=value=>(value.match(/\{[^}]+\}/g)??[]).sort();
 for(const {key,fields} of screens) for(const {fallback} of fields) for(const locale of ['fr','ht','es','zh-Hans']){
  const local=key.startsWith('dictionary.account.wallet.')?walletAccountText(locale,fallback):profileExtraText(key,locale,fallback);
  const value=local===fallback?translateMain(fallback,locale):local;
  assert.ok(value.trim());
  assert.deepEqual(tokens(value),tokens(fallback),fallback);
  if(locale==='zh-Hans' && value===fallback && !['Konsoliss','Wantiss','Gatherz','Goodies','Stayz','Woulib'].includes(value))missing.add(value);
 }
 assert.deepEqual([...missing],[]);
});
test('Face shapes, hair lengths and transaction status use the appropriate context',()=>{
 assert.equal(profileExtraText('dictionary.account.me.bodyavatareditor','zh-Hans','Long'),'长发');
 assert.equal(profileExtraText('dictionary.account.me.skinarchivepreview','zh-Hans','Long'),'长脸');
 assert.equal(profileExtraText('dictionary.account.me.sizearchivepreview','zh-Hans','Pear'),'梨形身材');
 assert.equal(walletAccountText('ht','Transfer already processed'),'Transfè a deja trete');
});
