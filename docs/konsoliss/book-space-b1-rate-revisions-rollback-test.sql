-- Run in a transaction after B1, then roll back.
do $test$
declare a uuid; c uuid; e jsonb; v int; points jsonb;
begin
 select user_id into a from public.wantiss_admin_staff where role='super_admin' and status='active' limit 1;
 select customer_id into c from public.konsoliss_booking_quotes where customer_id is distinct from a limit 1;
 if a is null or c is null then raise exception 'Missing rollback test principals'; end if;
 for e in select jsonb_build_object('cbm',cbm,'cents',cents) from (values (0.02,2700),(0.1,9900),(0.2,17400),(0.3,24900),(0.5,37900),(0.7,49740),(0.9,61580),(0.98,66316),(1.0,67500),(1.3,87750)) t(cbm,cents) loop
 if (public.konsoliss_booking_estimate('HT-PAP-LCL-PICKUP',(e->>'cbm')::numeric,null)->>'total_cents')::int is distinct from (e->>'cents')::int then raise exception 'Tariff regression %',e;end if;
 end loop;
 if (public.konsoliss_booking_estimate('HT-PAP-LCL-PICKUP',0.5,250)->>'total_cents')::int is distinct from 44222 then raise exception 'Weight regression';end if;
 if public.konsoliss_booking_estimate('US-REQUEST-LCL-PICKUP',1,null)->>'status'<>'manual' or public.konsoliss_booking_estimate('HT-PAP-LCL-PICKUP',0.019,null)->>'status'<>'invalid' then raise exception 'Invalid pricing state';end if;
 select rate_version,rate_points into v,points from public.konsoliss_booking_routes where code='HT-PAP-LCL-PICKUP';
 perform set_config('request.jwt.claim.sub',c::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',c,'role','authenticated')::text,true);
 begin perform public.konsoliss_admin_publish_lcl_rate('HT-PAP-LCL-PICKUP',v,points,700,412,68,'rollback test');raise exception 'Unauthorized publishing';exception when insufficient_privilege then null;end;
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 begin perform public.konsoliss_admin_publish_lcl_rate('HT-PAP-LCL-PICKUP',v,'[]',700,412,68,'rollback test');raise exception 'Invalid points accepted';exception when invalid_parameter_value then null;end;
 e:=public.konsoliss_admin_publish_lcl_rate('HT-PAP-LCL-PICKUP',v,points,700,412,68,'rollback test only');
 if (e->>'version')::int<>v+1 or (e->>'checkout_enabled')::boolean is distinct from false then raise exception 'Publication receipt mismatch';end if;
 if (public.konsoliss_booking_estimate('HT-PAP-LCL-PICKUP',1.3,null)->>'total_cents')::int is distinct from 88500 then raise exception 'Configured slope ignored';end if;
 if (select above_one_usd from public.konsoliss_lcl_rate_revisions where route_code='HT-PAP-LCL-PICKUP' and version=v) is distinct from 675::numeric then raise exception 'Old rate mutated';end if;
 begin perform public.konsoliss_admin_publish_lcl_rate('HT-PAP-LCL-PICKUP',v,points,800,412,68,'stale rollback test');raise exception 'Stale rate accepted';exception when serialization_failure then null;end;
 begin update public.konsoliss_lcl_rate_revisions set above_one_usd=999 where route_code='HT-PAP-LCL-PICKUP' and version=v;raise exception 'Rate mutation accepted';exception when object_not_in_prerequisite_state then null;end;
 if has_table_privilege('authenticated','public.konsoliss_lcl_rate_revisions','INSERT') or has_function_privilege('anon','public.konsoliss_admin_publish_lcl_rate(text,integer,jsonb,numeric,numeric,numeric,text)','EXECUTE') then raise exception 'Rate grants unsafe';end if;
end $test$;