do $test$ declare a uuid;j jsonb;k uuid:=gen_random_uuid(); before_count bigint; begin
 select customer_id into a from public.konsoliss_booking_quotes limit 1;
 if a is null then raise exception 'Missing test principal';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 select count(*) into before_count from public.konsoliss_booking_quotes;
 foreach j in array array['{"route":"HT-PAP-LCL-PICKUP","category":"general"}'::jsonb,'{"route":"HT-PAP-LCL-PICKUP","category":"unknown"}'::jsonb,'{"route":"HT-PAP-LCL-PICKUP","category":"electronics"}'::jsonb,'{"route":"US-REQUEST-LCL-PICKUP","category":"general"}'::jsonb] loop
  begin perform public.konsoliss_booking_request_v2(gen_random_uuid(),j->>'route',.5,250,null,j->>'category','test',null,null,'[]',null);raise exception 'Routine LCL entered staff queue';exception when invalid_parameter_value then null;end;
 end loop;
 begin perform public.konsoliss_booking_request(gen_random_uuid(),'HT-PAP-LCL-PICKUP',.5,250,null,'general','test',null,null,'[]');raise exception 'Legacy bypass';exception when invalid_parameter_value then null;end;
 if (select count(*) from public.konsoliss_booking_quotes)<>before_count then raise exception 'Unexpected queue writes';end if;
 j:=public.konsoliss_booking_preflight('HT-PAP-LCL-PICKUP',.5,250,null,'general',null,null,null,null,'[]');
 if j->>'decision'<>'standard_priced' or (j->'estimate'->>'total_cents')::int is distinct from 44222 then raise exception 'Standard estimate regression';end if;
 j:=public.konsoliss_booking_preflight('US-REQUEST-LCL-PICKUP',.5,250,null,'general',null,null,null,null,'[]');
 if j->>'decision'<>'unavailable' then raise exception 'Unpriced routine LCL escalated';end if;
 j:=public.konsoliss_booking_request_v2(k,'HT-PAP-FCL-PICKUP',null,null,1,'general','test',null,null,'[]',null);
 if j->>'status'<>'submitted' then raise exception 'FCL exception lost';end if;
 j:=public.konsoliss_booking_request_v2(k,'HT-PAP-FCL-PICKUP',null,null,1,'general','test',null,null,'[]',null);
 if (j->>'reused')::boolean is distinct from true then raise exception 'FCL replay failed';end if;
 j:=public.konsoliss_booking_request_v2(gen_random_uuid(),'HT-PAP-LCL-PICKUP',.5,250,null,'battery','test',null,null,'[]','installed');
 if j->>'status'<>'submitted' then raise exception 'Specialist exception lost';end if;
end $test$;