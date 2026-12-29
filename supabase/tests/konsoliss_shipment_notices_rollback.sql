-- Run in one transaction only. No paid booking, balance change or actual device.
begin;
do $qa$
declare
 c uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid(); inactive_id uuid:=gen_random_uuid();
 box uuid:=gen_random_uuid(); second_box uuid:=gen_random_uuid(); stage text; n public.notifications%rowtype;
 observed jsonb; allowed boolean; slot text; lang text; expected integer:=0;
begin
 insert into auth.users(id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 select u,'authenticated','authenticated','ks-rollback-'||u||'@example.invalid',now(),'{}','{}' from unnest(array[c,other_id,inactive_id]) u;
 insert into public.user_settings(user_id,language,notification_preferences)
 values(c,'Français','{"konsoliss_push":true}'),(other_id,'Kreyòl Ayisyen','{"konsoliss_push":false}')
 on conflict(user_id) do update set language=excluded.language,notification_preferences=excluded.notification_preferences;
 insert into public.konsoliss_containers(id,container_number,status) values(box,'QA-'||box,'filling'),(second_box,'QA-'||second_box,'filling');
 insert into public.konsoliss_container_assignments(container_id,user_id,is_current,allocated_cbm,loaded_cbm)
 values(box,c,true,67.500001,67.500001),(box,other_id,true,0.499999,0.499999),(box,inactive_id,false,1,1),(second_box,c,true,0.1,0);
 if (select loaded_cbm from public.konsoliss_container_assignments where user_id=c and container_id=box) is distinct from 67.500001 then raise exception 'Assignment rounded';end if;
 begin update public.konsoliss_container_assignments set allocated_cbm=0.500000 where user_id=other_id and container_id=box;
  raise exception 'Capacity excess accepted';
 exception when check_violation then null;end;
 begin update public.konsoliss_containers set status='filled' where id=second_box;raise exception 'Unloaded assignment sealed';
 exception when sqlstate '55000' then null;end;
 begin update public.konsoliss_containers set status='arrived' where id=box;raise exception 'Invalid transition accepted';
 exception when sqlstate '55000' then null;end;
 select konsoliss_enabled into allowed from private.goodies_push_config where id;
 foreach stage in array array['filled','departed','arrived'] loop
  update public.konsoliss_containers set status=stage where id=box;
  update public.konsoliss_containers set status=stage where id=box;
  expected:=expected+2;
  if (select count(*) from public.notifications where metadata->>'container_id'=box::text and notification_type='konsoliss_shipment_status')<>expected then raise exception 'Missing or duplicate shipment notice for %',stage;end if;
  foreach lang in array array['en','fr','ht','es','zh-Hans'] loop
   slot:=private.konsoliss_shipment_text(stage,lang)->>1;
   if nullif(slot,'') is null or (lang<>'en' and slot=private.konsoliss_shipment_text(stage,'en')->>1) then raise exception 'Translation mismatch';end if;
  end loop;
  select * into strict n from public.notifications where metadata->>'container_id'=box::text and metadata->>'event'=stage and user_id=c;
  if n.body is distinct from private.konsoliss_shipment_text(stage,'fr')->>1 or n.body is distinct from private.konsoliss_push_text(c,n.notification_type,stage)->>1 or private.goodies_push_allowed(n) is distinct from allowed then raise exception 'Eligible recipient mismatch';end if;
  n.user_id:=inactive_id;
  if private.goodies_push_allowed(n) is not false then raise exception 'Inactive assignment';end if;
  select * into strict n from public.notifications where metadata->>'container_id'=box::text and metadata->>'event'=stage and user_id=other_id;
  if n.body is distinct from private.konsoliss_shipment_text(stage,'ht')->>1 or private.goodies_push_allowed(n) is not false then raise exception 'Push preference mismatch';end if;
 end loop;
 begin update public.konsoliss_container_assignments set loaded_cbm=0 where container_id=box and user_id=c;raise exception 'Sealed assignment changed';
 exception when sqlstate '55000' then null;end;
 perform set_config('request.jwt.claim.sub',c::text,true);
 set local role authenticated;
 observed:=public.konsoliss_konso_snapshot();
 if not exists(select 1 from jsonb_array_elements(observed->'containers') r where r->>'id'=box::text and r->>'status'='arrived') then raise exception 'Shipment is not visible to recipient';end if;
 if exists(select from public.notifications where id=n.id) then raise exception 'Other recipient visible';end if;
 select * into strict n from public.notifications where user_id=c and metadata->>'container_id'=box::text and metadata->>'event'='arrived';
 update public.notifications set read=true,updated_at=now() where id=n.id;
 if not found then raise exception 'Unable to mark as read';end if;
 begin update public.notifications set metadata=jsonb_build_object('container_id',second_box) where id=n.id;raise exception 'Target rewrite allowed';
 exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',inactive_id::text,true);
 observed:=public.konsoliss_konso_snapshot();
 if exists(select 1 from jsonb_array_elements(observed->'containers') r where r->>'id'=box::text) then raise exception 'Shipment visible after inactive assignment';end if;
 reset role;
end $qa$;
rollback;
