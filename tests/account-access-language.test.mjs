import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {guestLanguage,accountAccessText,regionLabel,accessError} from '../src/lib/accountAccessText.ts';
import {COUNTRIES} from '../src/data/countries.ts';

test('Signed out language selection handles regional variations and unsupported devices',()=>{
 assert.deepEqual(['fr-CA','ht_HT','es-DO','zh-CN','en-US','de-DE'].map(guestLanguage),['fr','ht','es','zh-Hans','en','en']);
});
test('Country labels leave ISO codes and English source names intact',()=>{
 for(const country of COUNTRIES){
  assert.equal(regionLabel('en',country),country.name);
  for(const locale of ['es','fr','ht','zh-Hans'])assert.ok(regionLabel(locale,country).trim());
  assert.notEqual(regionLabel('zh-Hans',country),country.name);
 }
 assert.equal(regionLabel('ht',{code:'HT',name:'Haiti'}),'Ayiti');
 assert.equal(regionLabel('ht',{code:'DO',name:'Dominican Republic'}),'Repiblik Dominikèn');
});
test('Saved navigation compares original route IDs and translates presentation only',()=>{
 const saved=readFileSync('src/screens/Main/mainSavedScreen.tsx','utf8');
 assert.ok(saved.includes("item.title==='Favorite stores' ? 'favs:stores'"));
 assert.ok(saved.includes('onOpenFeature(item.title.toLowerCase())'));
 assert.ok(saved.includes('>{label(item.title)}<'));
 assert.equal(accountAccessText('ht','Favorite stores'),'Boutik prefere m yo');
 assert.equal(accountAccessText('fr','Highshop'),'Highshop');
});
test('Recovery errors and interpolation remain localized',()=>{
 for(const locale of ['fr','ht','zh-Hans','es']){
  for(const token of ['Enter the six-digit SMS code sent to {phone}.','{count} saved','Open {feature}','{provider} sign in could not complete. Please try again.']){
   const value=accountAccessText(locale,token);
   assert.notEqual(value,token);
   assert.deepEqual(value.match(/\{\w+\}/g),token.match(/\{\w+\}/g));
  }
  assert.notEqual(accessError(locale,'Invalid login credentials','Sign in'),'Invalid login credentials');
  const fallback='Unable to send reset link. Please try again.';
  assert.equal(accessError(locale,'unknown error',fallback),accountAccessText(locale,fallback));
 }
});

test('Social sign-in errors preserve the provider and reason',()=>{
 assert.equal(accessError('ht','Google sign in was not authorized. Please try again.','Sign in'),'Koneksyon ak Google pa otorize. Eseye ankò.');
 assert.match(accessError('fr','Apple sign in is not available yet. Use email and password.','Sign in'),/Apple est indisponible/);
});

test('Stayz zero state preserves the saved count contract and localized ordering',()=>{
 const count=locale=>accountAccessText(locale,'{count} saved').replace('{count}','0');
 assert.equal(count('en'),'0 saved');
 assert.equal(count('zh-Hans'),'已收藏 0 项');
 assert.equal(count('ht'),'Kantite ou anrejistre : 0');
});
