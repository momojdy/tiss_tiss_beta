-- Execute in a transaction and roll back.
do $test$
declare a uuid; j jsonb; pk jsonb:='[{"kind":"dims","q":2,"l":100,"w":50,"h":20,"dimension_unit":"cm","weight":10,"weight_unit":"lb"}]';
begin
 select customer_id into a from public.konsoliss_booking_quotes limit 1;
 if a is null then raise exception 'Missing test principal';end if;
 perform set_config('request.jwt.claim.sub',a::text,true);perform set_config('request.jwt.claims',jsonb_build_object('sub',a,'role','authenticated')::text,true);
 j:=public.konsoliss_booking_preflight('HT-PAP-LCL-PICKUP',.5,250,null,'general',null,100,'Clothes',null,'[]');
 if j->>'decision'<>'standard_priced' or (j->'estimate'->>'total_cents')::int is distinct from 44222 or (j->>'checkout_ready')::boolean is distinct from false then raise exception 'Standard preflight failed %',j;end if;
 j:=public.konsoliss_booking_preflight('HT-PAP-LCL-PICKUP',.2,9.0718,null,'unknown',null,null,null,null,pk);
 if j->>'decision'<>'standard_priced' then raise exception 'Future package preflight failed %',j;end if;
 j:=public.konsoliss_booking_preflight('HT-PAP-LCL-PICKUP',.3,9.0718,null,'general',null,null,null,null,pk);
 if j->>'decision'<>'needs_information' then raise exception 'Forged volume accepted %',j;end if;
 j:=public.konsoliss_booking_preflight('HT-PAP-LCL-PICKUP',.5,250,null,'battery','damaged',null,null,null,'[]');
 if j->>'decision'<>'unavailable' then raise exception 'Unsafe cargo accepted';end if;
 j:=public.konsoliss_booking_preflight('HT-PAP-LCL-PICKUP',.5,250,null,'battery','installed',null,null,null,'[]');
 if j->>'decision'<>'specialist_review' then raise exception 'Battery review bypass';end if;
 j:=public.konsoliss_booking_preflight('HT-PAP-FCL-PICKUP',null,null,1,'general',null,null,null,null,'[]');
 if j->>'decision'<>'specialist_review' then raise exception 'FCL review bypass';end if;
 j:=public.konsoliss_booking_preflight('US-REQUEST-LCL-PICKUP',.5,250,null,'general',null,null,null,null,'[]');
 if j->>'decision'<>'specialist_review' then raise exception 'Unsupported tariff accepted';end if;
 j:=public.konsoliss_booking_preflight('NO-SUCH-ROUTE',.5,250,null,'general',null,null,null,null,'[]');
 if j->>'decision'<>'unavailable' then raise exception 'Unknown route accepted';end if;
 if has_function_privilege('anon','public.konsoliss_booking_preflight(text,numeric,numeric,integer,text,text,numeric,text,text,jsonb)','EXECUTE') then raise exception 'Anonymous access';end if;
end $test$;