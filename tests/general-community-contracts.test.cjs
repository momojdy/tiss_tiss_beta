const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const ts=require('typescript');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=name=>fs.readFileSync(path.join(root,name),'utf8');
const dir='supabase/migrations/';
const community=read(dir+'20261218063854_wantiss_general_community_and_preferences.sql');
const visual=read(dir+'20261218064134_wantiss_general_image_similarity.sql');
const details=read(dir+'20261218064229_wantiss_general_order_notes_invoice_requests.sql');
const vouchers=read(dir+'20261218064551_wantiss_general_voucher_campaign_drafts.sql');
test('General feedback is backed by paid delivered order lines, never publication review fixtures',()=>{
 assert.match(community,/foreign key\(order_id,sku_id\) references wantiss_import_private.general_order_lines/);
 assert.match(community,/customer_id=u and state='delivered' and payment_state='paid'/);
 assert.match(community,/unique\(order_id,sku_id\)/);
 assert.match(community,/state text not null default 'pending'/);
 assert.match(community,/general.customer_feedback.manage/);
 assert.match(community,/r.state='approved' or r.buyer_id=u/);
});
test('friend sharing requires accepted friendship, excludes blocks, and filters visible catalogue',()=>{
 assert.match(community,/shared_with_friends boolean not null default false/);
 assert.match(community,/f.status='accepted'/);
 assert.match(community,/f.status='blocked'/);
 assert.match(community,/s.shared_with_friends and wantiss_import_private.catalogue_visible/);
});
test('variant images have composite product ownership and cleared removed gallery links',()=>{
 assert.match(community,/foreign key\(product_id,media_id\) references wantiss_import_private.general_catalogue_media\(product_id,media_id\) on delete cascade/);
 assert.match(community,/GENERAL_VARIANT_MEDIA_NOT_IN_GALLERY/);
});
test('image fingerprints depend on pixels, not filenames or category text',()=>{
 const source=read('supabase/functions/wantiss-general-visual-search/fingerprint.ts');
 const output=ts.transpileModule(source,{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2020}}).outputText;
 const mod={exports:{}};
 new Function('exports','module',output)(mod.exports,mod);
 const {fingerprintPixels}=mod.exports;
 const image=(reverse,size)=>{const a=new Uint8Array(size*size*4);for(let y=0;y<size;y++)for(let x=0;x<size;x++){const i=(y*size+x)*4;a[i]=a[i+1]=a[i+2]=Math.round(255*(reverse?size-1-x:x)/(size-1));a[i+3]=255;}return fingerprintPixels(a,size,size);};
 const a=image(false,72),b=image(false,144),c=image(true,72);
 assert.equal(a.fingerprint.length,64);
 assert.equal(a.fingerprint,b.fingerprint);
 assert.notEqual(a.fingerprint,c.fingerprint);
 assert.match(visual,/bit_count\(f.fingerprint # source.fingerprint\)/);
 assert.match(visual,/a.product_id<>p_product_id/);
 assert.match(visual,/to service_role/);
});
test('invoice notes use buyer/merchant ownership, paid order state, and not payment mutation',()=>{
 assert.match(details,/customer_id=u for update/);
 assert.match(details,/o.state<>'awaiting_acceptance'/);
 assert.match(details,/general_member\(o.business_id,u\)/);
 assert.doesNotMatch(details,/general_wallet_effect|general_mark_parent_paid|UPDATE public.wallet/i);
});
test('merchant and platform voucher authoring cannot enable redemption',()=>{
 assert.match(vouchers,/state text not null default 'draft' check\(state in \('draft','archived'\)\)/);
 assert.match(vouchers,/general.promotions.manage/);
 assert.match(vouchers,/general_member\(p_business_id,u\)/);
 assert.match(vouchers,/per_buyer_limit between 1 and redemption_limit/);
 assert.doesNotMatch(vouchers,/create function .*redeem|general_wallet_effect/);
});
