const test=require('node:test');
const assert=require('node:assert/strict');
const {bookingNumber,bookingTerm,validBookingText}=require('../src/screens/Konsoliss/bookingCopy.ts');

test('localized quantities do not turn empty or malformed measurements into zero',()=>{
 for(const raw of ['0.15',' 0,15 ','.15',',15']) assert.equal(bookingNumber(raw),.15);
 for(const raw of ['', '  ', '1,2.4','1 250','0x10','2e3','-1','Infinity','1,,0',',','.']) assert.ok(Number.isNaN(bookingNumber(raw)));
 assert.equal(bookingNumber('0'),0);
});
test('translated booking statuses and template slots survive locale selection',()=>{
 for(const locale of ['fr','ht','es','zh-Hans']){
  assert.notEqual(bookingTerm(locale,'in_transit'),'In transit');
  assert.notEqual(bookingTerm(locale,'electronics'),'Electronics');
  assert.equal(bookingTerm(locale,null),'—');
 }
 assert.equal(validBookingText('{date} at {time}','{time} le {date}'),true);
 for(const bad of [null,42,'',' ', '{date}','{date} {time} {time}', '{time} {date} }']) assert.equal(validBookingText('{date} at {time}',bad),false);
});
