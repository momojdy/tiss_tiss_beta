-- Run together as a single transaction with authorized SQL tooling. No push claim or payment calls.
begin;
do $test$
declare c uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); t uuid:=gen_random_uuid(); key_name text;
 item jsonb; lng text; setting text; msg jsonb; offer_id uuid; denied boolean; r uuid; spelling text; version_now integer;
begin
 insert into auth.users(id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 select u,'authenticated','authenticated','ks-rollback-'||u||'@example.invalid',now(),'{}','{}' from unnest(array[c,s]) u;
 insert into public.wantiss_admin_staff(user_id,display_name,role,status) values(s,'Rollback test','super_admin','active');
 insert into public.settings_support_requests(id,user_id,subject,message) values(t,c,'[Konsoliss] Language test','Rollback only');
 for setting,lng in select * from (values ('English','en'),('Français','fr'),('Kreyòl Ayisyen','ht'),('Español','es'),('简体中文','zh-Hans'),('en','en'),('fr','fr'),('ht','ht'),('es','es'),('zh-Hans','zh-Hans')) as l(setting,lng)
 loop
  insert into public.user_settings(user_id,language) values(c,setting) on conflict(user_id) do update set language=excluded.language;
  if private.konsoliss_notice_locale(c) is distinct from lng then raise exception 'Locale mismatch %',setting; end if;
  foreach key_name in array array['admin_registered','admin_service_requested','admin_service_paid','admin_return_requested','admin_return_paid','admin_storage_paid','carrier_accepted','carrier_rejected','incoming_cancelled','received','photo','service_quote','service_paid','verified','repacked','service_cancelled','service_refunded','return_quote','return_paid','return_ready','return_released','return_cancelled','staged','loaded','storage_warning','storage_due','storage_paid','storage_waived','support','document','generic','konsoliss_sourcing_message','konsoliss_sourcing_updated','konsoliss_quote_status','konsoliss_booking_status'] loop
   msg:=private.konsoliss_notice_text(key_name,lng);
   if coalesce(jsonb_array_length(msg),0)<>2 or coalesce(trim(msg->>0),'')='' or coalesce(trim(msg->>1),'')='' or
     (lng<>'en' and msg=private.konsoliss_notice_text(key_name,'en')) then raise exception 'Missing template % %',key_name,lng;end if;
  end loop;
  msg:=private.konsoliss_push_text(c,'konsoliss_warehouse_status','carrier_accepted');
  if (msg->>0) is distinct from (private.konsoliss_notice_text('carrier_accepted',lng)->>0)
    or (msg->>1) is distinct from (private.konsoliss_notice_text('generic',lng)->>1) then raise exception 'Unsafe warehouse payload';end if;
  if private.konsoliss_push_text(c,'konsoliss_hub_support_reply','private body') is distinct from private.konsoliss_notice_text('support',lng) then raise exception 'support push';end if;
 end loop;
 update public.user_settings set language='Kreyòl Ayisyen' where user_id=c;
 perform set_config('request.jwt.claim.sub',c::text,true);
 set local role authenticated;
 denied:=false;
 begin
  perform public.konsoliss_save_booking_wording('ht','bookspace.check'||replace(t::text,'-',''),'Draft',false,0);
 exception when insufficient_privilege then denied:=true;end;
 if not denied then raise exception 'Unapproved author';end if;
 r:=(public.konsoliss_sourcing_submit_v2(gen_random_uuid(),'smart','[{"service_code":"find_supplier","title":"Rollback test","quantity":null,"specifications":"Fixture for notification localization"}]','','','konsoliss',null)->>'id')::uuid;
 perform set_config('request.jwt.claim.sub',s::text,true);
 insert into public.konsoliss_hub_support_messages(id,ticket_id,sender_id,body) values(gen_random_uuid(),t,s,'Do not include this in any push.');
 perform public.konsoliss_sourcing_message(r,gen_random_uuid(),'Private staff text');
 reset role;
 if (select count(*) from public.notifications where user_id=c and notification_type='konsoliss_hub_support_reply' and metadata->>'konsoliss_ticket_id'=t::text and body='Ou resevwa yon repons nan men Konsoliss.')<>1 then raise exception 'Support notification';end if;
 if (select count(*) from public.notifications where user_id=c and notification_type='konsoliss_sourcing_message' and metadata->>'request_id'=r::text and body=private.konsoliss_notice_text('konsoliss_sourcing_message','ht')->>1)<>1 then raise exception 'Sourcing notification';end if;
 key_name:='bookspace.check'||replace(t::text,'-','');
 set local role authenticated;
 item:=public.konsoliss_save_booking_wording('ht',key_name,'Premye vèsyon',false,0);
 if (item->>'version')::int is distinct from 1 or public.konsoliss_public_booking_copy('ht') ? key_name then raise exception 'Draft was public';end if;
 denied:=false;
 begin perform public.konsoliss_save_booking_wording('ht',key_name,'Late write',false,0);
 exception when sqlstate '40001' then denied:=true;end;
 if not denied then raise exception 'Stale draft';end if;
 item:=public.konsoliss_save_booking_wording('ht',key_name,'Dezyèm vèsyon',true,1);
 if (public.konsoliss_public_booking_copy('ht')->>key_name) is distinct from 'Dezyèm vèsyon' or public.konsoliss_public_booking_copy('fr') ? key_name then raise exception 'Locale readback';end if;
 item:=public.konsoliss_save_booking_wording('ht',key_name,'Twazyèm vèsyon',false,2);
 if (public.konsoliss_public_booking_copy('ht')->>key_name) is distinct from 'Dezyèm vèsyon' then raise exception 'Draft overwrote publication';end if;
 reset role;
end $test$;
rollback;
