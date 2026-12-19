import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {conversationText,presenceText} from '../src/lib/conversationText.ts';
import {translateMain} from '../src/lib/mainLanguageCopy.ts';

test('Conversation controls, prompts and alerts cover each literal in the messaging surface',()=>{
 const source=readFileSync('src/screens/Main/mainMessagesScreen.tsx','utf8');
 const literals=[...source.matchAll(/\bmsg\((['"])(.*?)\1\)/g)].map(m=>m[2]);
 assert.ok(literals.length>130);
 for(const text of literals) {
  const local=conversationText('zh-Hans',text);
  assert.notEqual(local===text?translateMain(text,'zh-Hans'):local,text,text);
 }
 assert.equal(conversationText('fr','Highshop'),'Highshop');
 assert.equal(conversationText('es','PRODUCT INQUIRY'),'CONSULTA SOBRE EL PRODUCTO');
});
test('Contact and store last activity supports clock offset, missing timestamps and singular units',()=>{
 const now=Date.UTC(2026,10,5,20);
 const seen=minutes=>new Date(now-minutes*60000).toISOString();
 assert.equal(presenceText('fr',true,null,now),'En ligne');
 assert.equal(presenceText('zh-Hans',false,null,now),'上次在线：—');
 assert.equal(presenceText('en',false,seen(1),now),'Last seen 1 minute ago');
 assert.equal(presenceText('ht',false,seen(20),now),'Dènye aktivite : sa gen 20 minit');
 assert.equal(presenceText('es',false,seen(60),now),'Última conexión: hace 1 hora');
 assert.equal(presenceText('fr',false,seen(120),now),'Dernière activité : il y a 2 heures');
 assert.equal(presenceText('en',false,seen(-1),now),'Last seen just now');
});
