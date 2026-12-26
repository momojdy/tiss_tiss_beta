do $test$ declare a uuid;j jsonb;n bigint; begin
 select customer_id into a from public.konsoliss_booking_quotes limit 1;
 if a is null then raise exception 'Missing test principal';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 select count(*) into n from public.konsoliss_booking_orders;
 j:=public.konsoliss_checkout_preview('HT-PAP-LCL-PICKUP',.5,250,null,'general',null,null,null,null,'[]',1,44222);
 if (j->>'total_cents')::int is distinct from 44222 or (j->>'base_cents')::int is distinct from 37900 or (j->>'weight_cents')::int is distinct from 6322 or (j->>'included_kg')::numeric is distinct from 206::numeric or j->>'mode'<>'preview' or (j->>'checkout_ready')::boolean is distinct from false or (j->>'payment_taken')::boolean is distinct from false or (j->>'capacity_reserved')::boolean is distinct from false then raise exception 'Preview mismatch %',j;end if;
 begin perform public.konsoliss_checkout_preview('HT-PAP-LCL-PICKUP',.5,250,null,'general',null,null,null,null,'[]',1,1);raise exception 'Manipulated amount accepted';exception when serialization_failure then null;end;
 begin perform public.konsoliss_checkout_preview('HT-PAP-LCL-PICKUP',.5,250,null,'general',null,null,null,null,'[]',999,44222);raise exception 'Stale tariff accepted';exception when serialization_failure then null;end;
 begin perform public.konsoliss_checkout_preview('HT-PAP-LCL-PICKUP',.5,250,null,'battery','installed',null,null,null,'[]',1,44222);raise exception 'Specialist shipment accepted';exception when invalid_parameter_value then null;end;
 if (select count(*) from public.konsoliss_booking_orders)<>n then raise exception 'Preview created order';end if;
 if has_function_privilege('anon','public.konsoliss_checkout_preview(text,numeric,numeric,integer,text,text,numeric,text,text,jsonb,integer,integer)','EXECUTE') then raise exception 'Anonymous access';end if;
end $test$;