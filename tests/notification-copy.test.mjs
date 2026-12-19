import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {stripTypeScriptTypes} from 'node:module';
const source=fs.readFileSync('src/lib/notificationCopy.ts','utf8');
const {noticeDisplay,noticeText}=await import('data:text/javascript;base64,'+Buffer.from(stripTypeScriptTypes(source)).toString('base64'));
test('all Goodies inbox templates have translations',()=>{
 const catalog=JSON.parse(fs.readFileSync('src/features/Goodies/i18n/notificationCatalog.json','utf8'));
 for(const {text} of catalog)for(const language of ['fr','ht','es','zh-Hans']){
   assert.notEqual(noticeDisplay(language,'goodies_order',text),text,language+' '+text);
 }
});
test('dynamic values do not become translation keys and user messages remain intact',()=>{
 assert.equal(noticeDisplay('ht','store_message','New message from Price dropped'),'Nouvo mesaj nan men Price dropped');
 assert.equal(noticeDisplay('fr','store_message','Goodies order accepted',true),'Goodies order accepted');
 assert.equal(noticeDisplay('fr','friend_request','Ana $& sent you a friend request.',true),'Ana $& vous a envoyé une demande d’amitié.');
 assert.equal(noticeDisplay('ht','general_restock','New promotion',true),'New promotion');
 assert.match(noticeDisplay('es','order','The offer for order G-278 expired because it was not accepted in time.',true),/pedido G-278 venció/);
 assert.equal(noticeText('zh-Hans','{n}m ago',{n:'18'}),'18分钟前');
});
