const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const read=p=>fs.readFileSync(p,'utf8');
const sheet=read('src/screens/Main/home/GeneralShopManagementSheet.tsx');
const directory=read('src/screens/Main/home/GeneralFollowedShopsWorkspace.tsx');
const api=read('src/lib/generalFavs.ts');
const sql=read('supabase/migrations/20261219041334_wantiss_general_favs_shop_organization.sql');
test('shop contextual sheet has five distinct actions and original Wantiss regular typography',()=>{
 for(const action of ['similar','group','special','unfollow','note'])assert.ok(sheet.includes("action('"+action+"'"));
 assert.match(sheet,/shop.followed_at\?/);
 assert.match(sheet,/FollowingPanel inline title=\{title\}/);
 assert.doesNotMatch(sheet,/fontWeight:\s*['"](?:600|700|800|900|bold)['"]/);
 assert.doesNotMatch(directory,/rowMenu===r.business_id\?<View/);
 assert.match(directory,/setRowMenu\(r\)/);
});
test('groups and notes persist through real RPCs, and are searchable only in current buyer market',()=>{
 assert.match(api,/rpc<ShopFollowGroup\[\]>\('wantiss_general_shop_groups'/);
 assert.match(api,/rpc<boolean>\('wantiss_general_shop_organize'/);
 assert.match(sql,/general_favs_actor\(\)/);
 assert.match(sql,/cardinality\(ids\)>100/);
 assert.match(sql,/pg_advisory_xact_lock/);
 assert.match(sql,/f.buyer_id=u and f.market_id=m and f.business_id=any\(ids\)/);
 assert.match(sql,/md.buyer_id=u and md.market_id=m and md.business_id=b.id/);
 assert.match(sql,/foreign key\(buyer_id,market_id,business_id\) references wantiss_import_private.general_followed_shops.*on delete cascade/);
 assert.match(sql,/foreign key\(buyer_id,market_id,group_id\)/);
 assert.match(sql,/do update set note=excluded.note/);
 assert.match(sql,/do update set group_id=excluded.group_id/);
 assert.match(sql,/revoke all on wantiss_import_private.general_favs_shop_groups,wantiss_import_private.general_favs_shop_metadata from public,anon,authenticated,service_role/);
 assert.match(sql,/grant execute on function public.wantiss_general_shop_groups\(uuid\),public.wantiss_general_shop_organize\(uuid,uuid\[\],text,uuid,text\) to authenticated/);
});
test('related shops preserve source directory or search state, and return to it',()=>{
 assert.match(directory,/similarHistory.current.push\(\{query:q,input,expanded,manage,selected,scroll:scrollY.current,page,assets,offset:offset.current,searchMode\}\)/);
 assert.match(directory,/setSearchMode\(false\);setExpanded\(true\);setManage\(false\);change\(\{tab:'recommended',related:r.business_id/);
 assert.match(directory,/similarHistory.current.pop\(\)/);
 assert.match(directory,/setSearchMode\(saved.searchMode\)/);
 assert.match(directory,/if\(q.related&&similarHistory.current.length\)\{exitSimilar\(\);return true;\}/);
});
