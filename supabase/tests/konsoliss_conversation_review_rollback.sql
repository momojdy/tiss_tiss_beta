-- Run the entire file as a single transaction. No payment or checkout changes.
begin;
do $test$
declare
 c uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid(); other_id uuid:=gen_random_uuid(); t uuid:=gen_random_uuid(); m uuid:=gen_random_uuid(); r uuid; a uuid; q uuid:=gen_random_uuid(); draft jsonb; denied boolean;
begin
 insert into auth.users(id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 select id,'authenticated','authenticated','ks-rollback-'||id||'@example.invalid',now(),'{}','{}' from unnest(array[c,staff,other_id]) id;
 insert into public.wantiss_admin_staff(user_id,display_name,role,status) values(staff,'Rollback test','super_admin','active');
 insert into public.settings_support_requests(id,user_id,subject,message) values(t,c,'[Konsoliss] Test','Rollback only');
 insert into private.konsoliss_pending_reviews(customer_id,request) values(c,'{"p_route":"HT-PAP-LCL-PICKUP","p_expected_cents":37900,"p_cbm":0.5}');
 perform set_config('request.jwt.claim.sub',c::text,true);
 set local role authenticated;
 draft:=public.konsoliss_pending_checkout('list');
 if draft#>>'{rows,0,physical_cbm}' is null or (draft#>>'{rows,0,physical_cbm}')::numeric<>.5 then raise exception 'quantity';end if;
 insert into public.konsoliss_hub_support_messages(id,ticket_id,sender_id,body) values(m,t,c,'First response');
 if public.konsoliss_chat_action('support',t,'read',array[m])<>0 then raise exception 'self receipt';end if;
 r:=(public.konsoliss_sourcing_submit_v2(gen_random_uuid(),'smart','[{"service_code":"find_supplier","title":"Rollback test","quantity":null,"specifications":"Test fixture only"}]','','','konsoliss',null)->>'id')::uuid;
 a:=(public.konsoliss_sourcing_message(r,gen_random_uuid(),'One')->>'id')::uuid;
 perform set_config('request.jwt.claim.sub',other_id::text,true);
 if exists(select from public.konsoliss_hub_support_messages where id=m) or exists(select from public.konsoliss_sourcing_messages where id=a) or jsonb_array_length(public.konsoliss_pending_checkout('list')->'rows')<>0 then raise exception 'scope';end if;
 denied:=false;begin perform public.konsoliss_chat_action('support',t,'recall',array[m]);exception when insufficient_privilege then denied:=true;end;if not denied then raise exception 'cross user recall';end if;
 perform set_config('request.jwt.claim.sub',staff::text,true);
 if public.konsoliss_chat_action('support',t,'read',array[m])<>1 then raise exception 'read';end if;
 if public.konsoliss_chat_action('support',t,'read',array[m])<>0 then raise exception 'duplicate read';end if;
 insert into public.konsoliss_hub_support_messages(id,ticket_id,sender_id,body,reply_to_id) values(q,t,staff,'Answer',m);
 denied:=false;begin perform public.konsoliss_chat_action('support',t,'recall',array[m]);exception when insufficient_privilege then denied:=true;end;if not denied then raise exception 'peer recall';end if;
 perform public.konsoliss_quoted_message(r,gen_random_uuid(),'Two',a);
 if public.konsoliss_chat_action('sourcing',r,'read',array[a])<>1 then raise exception 'sourcing read';end if;
 perform set_config('request.jwt.claim.sub',c::text,true);
 perform public.konsoliss_chat_action('support',t,'recall',array[m]);
 perform public.konsoliss_chat_action('support',t,'recall',array[m]);
 perform public.konsoliss_chat_action('sourcing',r,'recall',array[a]);
 if not exists(select from public.konsoliss_hub_support_messages where id=m and body='Message recalled' and recalled_at is not null) or not exists(select from public.konsoliss_sourcing_messages where id=a and body='Message recalled' and recalled_at is not null) then raise exception 'recall';end if;
 reset role;
end $test$;
do $review$
declare
 c uuid:=gen_random_uuid(); quote jsonb; p jsonb; d jsonb; draft_id uuid; snap jsonb;
begin
 insert into auth.users(id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 values(c,'authenticated','authenticated','ks-rollback-'||c||'@example.invalid',now(),'{}','{}');
 perform set_config('request.jwt.claim.sub',c::text,true);
 set local role authenticated;
 quote:=public.konsoliss_booking_estimate('HT-PAP-LCL-PICKUP',0.5,null);
 p:=jsonb_build_object('p_route','HT-PAP-LCL-PICKUP','p_cbm',0.5,'p_category','general','p_description','Test only','p_packages','[]'::jsonb,'p_expected_version',quote->'version','p_expected_cents',quote->'total_cents');
 d:=public.konsoliss_pending_checkout('start',null,p);
 draft_id:=(d->>'id')::uuid;
 if draft_id is null or public.konsoliss_pending_checkout('start',null,p)->>'id' is distinct from draft_id::text then raise exception 'duplicate draft';end if;
 if (public.konsoliss_pending_checkout('list')#>>'{rows,0,physical_cbm}')::numeric is distinct from 0.5 then raise exception 'volume mismatch';end if;
 snap:=public.konsoliss_pending_checkout('resume',draft_id)->'snapshot';
 if snap->>'payment_taken' is distinct from 'false' or snap->>'capacity_reserved' is distinct from 'false' or snap->>'checkout_ready' is distinct from 'false' or snap->>'booking_created' is distinct from 'false' or snap->>'total_cents' is distinct from quote->>'total_cents' then raise exception 'invalid snapshot';end if;
 perform public.konsoliss_pending_checkout('cancel',draft_id);
 if public.konsoliss_pending_checkout('list')->'rows' is distinct from '[]'::jsonb then raise exception 'cancel';end if;
 if (public.konsoliss_booking_preflight('HT-PAP-LCL-PICKUP',0.5,null,null,'battery','damaged',null,null,null,'[]')->>'decision') is distinct from 'unavailable' then raise exception 'battery';end if;
 if (public.konsoliss_booking_preflight('HT-PAP-LCL-PICKUP',0.001,null,null,'general',null,null,null,null,'[]')->>'decision') is distinct from 'needs_information' then raise exception 'volume minimum';end if;
 reset role;
end $review$;
rollback;
