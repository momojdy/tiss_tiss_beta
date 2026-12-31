// Generate a single rollback-only SQL test from the actual customer locale catalog.
const {konsolissLocaleDefaults,KONSOLISS_LOCALES}=require('../src/screens/Konsoliss/cms/catalog.ts');
const lang=process.argv[2];
if(!KONSOLISS_LOCALES.includes(lang))throw Error('Select a supported locale');
const json=JSON.stringify(konsolissLocaleDefaults(lang)).replaceAll("'","''");
if(json.includes('$check$'))throw Error('Unexpected SQL delimiter');
console.log(`begin;
set local lock_timeout='1s';
set local statement_timeout='12s';
set local standard_conforming_strings=on;
do $check$
declare
 actor uuid:=gen_random_uuid(); customer uuid:=gen_random_uuid(); draft uuid; first_id uuid;
 lang text:='${lang}'; labels jsonb:='${json}'; expected_payload jsonb; baseline integer; prior_revision bigint;
begin
 select coalesce(max(version),0) into baseline from public.wantiss_cms_content
 where content_key='konsoliss.content' and locale=lang;
 if baseline<>0 then raise exception 'Existing content - skip publication test';end if;
 expected_payload:=jsonb_build_object('v',2,'labels',labels,'images','{}'::jsonb,
  'reviewed',(select jsonb_agg(k) from jsonb_object_keys(labels) k));
 insert into auth.users(id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 select u,'authenticated','authenticated','ks-editor-'||u||'@example.invalid',now(),'{}','{}' from unnest(array[actor,customer]) u;
 insert into public.wantiss_admin_staff(user_id,display_name,role,status) values(actor,'Editor rollback','super_admin','active');
 perform set_config('request.jwt.claim.sub',customer::text,true);
 set local role authenticated;
 begin
  perform public.konsoliss_admin_save_homepage(lang,expected_payload,0);
  raise exception 'Customer saved a draft';
 exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',actor::text,true);
 select coalesce(max(revision),0) into prior_revision from public.konsoliss_public_copy_revisions where locale=lang;
 first_id:=public.konsoliss_admin_save_homepage(lang,expected_payload,0);
 begin
  perform public.konsoliss_admin_save_homepage(lang,expected_payload,0);
  raise exception 'Stale save succeeded';
 exception when serialization_failure then null;end;
 draft:=public.konsoliss_admin_save_homepage(lang,expected_payload,1);
 if not exists(select from public.wantiss_cms_content c where c.id=draft and c.payload=expected_payload and c.status='draft') then raise exception 'Draft readback failed';end if;
 begin
  perform public.konsoliss_admin_publish_homepage(first_id,1);
  raise exception 'Stale publication succeeded';
 exception when serialization_failure then null;end;
 perform set_config('request.jwt.claim.sub',customer::text,true);
 begin
  perform public.konsoliss_admin_publish_homepage(draft,2);
  raise exception 'Customer published a draft';
 exception when insufficient_privilege then null;end;
 reset role;
 if exists(select from public.wantiss_cms_published_content(lang) c where c.content_key='konsoliss.content') then raise exception 'Draft visible';end if;
 perform set_config('request.jwt.claim.sub',actor::text,true);
 set local role authenticated;
 if exists(select from public.konsoliss_public_copy_revisions where locale=lang and revision>prior_revision) then raise exception 'Draft signalled';end if;
 perform public.konsoliss_admin_publish_homepage(draft,2);
 perform set_config('request.jwt.claim.sub',customer::text,true);
 if not exists(select from public.konsoliss_public_copy_revisions where locale=lang and revision=prior_revision+1) then raise exception 'Missing publication signal';end if;
 begin
  update public.konsoliss_public_copy_revisions set revision=99 where locale=lang;
  raise exception 'Customer wrote signal';
 exception when insufficient_privilege then null;end;
 reset role;
 update public.wantiss_admin_staff set status='revoked' where user_id=actor and display_name='Editor rollback';
 set local role authenticated;
 begin
  perform public.konsoliss_admin_save_homepage(lang,expected_payload,2);
  raise exception 'Revoked staff saved a draft';
 exception when insufficient_privilege then null;end;
 reset role;
 if not exists(select from public.wantiss_cms_published_content(lang) c where c.content_key='konsoliss.content' and c.version=2 and c.payload=expected_payload and c.locale=lang) then raise exception 'Public readback failed';end if;
end $check$;
rollback;`);
