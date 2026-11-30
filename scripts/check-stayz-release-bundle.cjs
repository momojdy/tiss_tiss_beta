const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),stages=path.join(root,'tests/fixtures/stayz-release-stages');
const names=['20261113004216_stayz_canonical_property_management.sql','20261113011548_stayz_property_conversations.sql','20261113012507_stayz_quoted_booking_adjustments.sql','20261113092522_stayz_admin_operations_and_support.sql','20261113092918_stayz_promotions.sql','20261113094313_stayz_review_photo_retention.sql','20261128173312_stayz_room_type_inventory.sql'];
const expected='-- Atomic Stayz release: canonical properties, shared chat, adjustments, operations, promotions, media retention and room inventory.\n'+names.map(name=>'\n-- Validated release stage: '+name+'\n'+fs.readFileSync(path.join(stages,name),'utf8')+'\n').join('');
assert.equal(fs.readFileSync(path.join(root,'supabase/migrations/20261129024348_stayz_core_release_room_inventory.sql'),'utf8'),expected.trimEnd()+'\n','Deployed release bundle differs from the tested SQL stages');
console.log('Stayz release bundle matches all seven validated stages.');
