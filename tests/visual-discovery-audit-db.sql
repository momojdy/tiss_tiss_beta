-- Rollback-only production audit: choose eligible fixture accounts, never publish or consume a scan.
begin;
do $$
declare v_actor uuid; other_actor uuid; market uuid; a uuid[]; b uuid[]; c uuid[]; seed uuid:=gen_random_uuid(); entry text:='around|gatherz|'||gen_random_uuid()::text||'|Rollback audit'; rows jsonb; retry text; checked boolean:=false; result jsonb; source_id uuid; fp record; counts int; allowed boolean;
begin
 select u.id into v_actor from auth.users u where wantiss_import_private.account_allowed(u.id) limit 1;
 select u.id into other_actor from auth.users u where u.id<>v_actor and wantiss_import_private.account_allowed(u.id) limit 1;
 select m.market_id into market from public.wantiss_shopping_markets m where m.is_listed and exists(select 1 from wantiss_import_private.general_visible_catalogue_ids(m.market_id,v_actor,null,null)) limit 1;
 if v_actor is null or market is null or other_actor is null then raise exception 'Audit fixture missing'; end if;
 insert into wantiss_import_private.general_visual_rate(actor,window_start,requests) values(v_actor,now()-interval '10 minutes',49) on conflict(actor) do update set requests=49,window_start=excluded.window_start;
 if not public.wantiss_general_visual_upload_permit(v_actor,market) then raise exception '50th request denied'; end if;
 begin perform public.wantiss_general_visual_upload_permit(v_actor,market); exception when others then get stacked diagnostics retry=pg_exception_detail; if sqlerrm<>'GENERAL_VISUAL_RATE_LIMIT' or retry::int not between 1 and 3600 then raise; end if; checked:=true;end;
 if not checked or (select requests from wantiss_import_private.general_visual_rate r where r.actor=v_actor)<>50 then raise exception 'Quota rejection did not preserve limit';end if;
 update wantiss_import_private.general_visual_rate r set window_start=now()-interval '61 minutes' where r.actor=v_actor;
 allowed:=public.wantiss_general_visual_upload_permit(v_actor,market); if not allowed or (select requests from wantiss_import_private.general_visual_rate r where r.actor=v_actor)<>1 then raise exception 'Quota reset failed';end if;
 select c.id,f.fingerprint,f.red,f.green,f.blue into fp from wantiss_import_private.general_visible_catalogue_ids(market,v_actor,null,null) v join wantiss_import_private.general_catalogue c on c.id=v.id join wantiss_import_private.general_catalogue_media cm on cm.product_id=c.id join wantiss_import_private.general_visual_fingerprints f on f.media_id=cm.media_id limit 1;
 if fp.id is null then raise exception 'No authorized indexed photo fixture';end if;
 if fp.id is not null then
 result:=public.wantiss_general_visual_query(v_actor,market,fp.fingerprint::text,fp.red,fp.green,fp.blue,fp.id);
 if jsonb_typeof(result->'product_ids')<>'array' or jsonb_typeof(result->'other_seller_product_ids')<>'array' then raise exception 'Visual result shape mismatch';end if;
 if exists(select 1 from jsonb_array_elements_text(result->'other_seller_product_ids') x join wantiss_import_private.general_catalogue t on t.id=x.value::uuid join wantiss_import_private.general_catalogue s on s.id=fp.id where t.business_id=s.business_id or not (t.taxonomy_category_id=s.taxonomy_category_id or t.category=s.category)) then raise exception 'Ineligible alternate seller';end if;
 raise notice 'Visual result count %, other sellers %',jsonb_array_length(result->'product_ids'),jsonb_array_length(result->'other_seller_product_ids');
 end if;
end $$;
select 'Quota 50/reset and visual result shape/seller scope passed' as result;
rollback;

begin;
do $$
declare v_actor uuid; other_actor uuid; market uuid; a uuid[]; b uuid[]; c uuid[]; seed uuid:=gen_random_uuid(); entry text:='around|gatherz|'||gen_random_uuid()::text||'|Rollback audit'; rows jsonb; retry text; checked boolean:=false; result jsonb; source_id uuid; fp record; counts int; allowed boolean;
begin
 select u.id into v_actor from auth.users u where wantiss_import_private.account_allowed(u.id) limit 1;
 select u.id into other_actor from auth.users u where u.id<>v_actor and wantiss_import_private.account_allowed(u.id) limit 1;
 select m.market_id into market from public.wantiss_shopping_markets m where m.is_listed and exists(select 1 from wantiss_import_private.general_visible_catalogue_ids(m.market_id,v_actor,null,null)) limit 1;
 if v_actor is null or market is null or other_actor is null then raise exception 'Audit fixture missing'; end if;
 perform set_config('request.jwt.claim.sub',v_actor::text,true);
 execute 'set local role authenticated';
 a:=public.wantiss_general_discovery_ids(market,seed,null); b:=public.wantiss_general_discovery_ids(market,seed,null); c:=public.wantiss_general_discovery_ids(market,gen_random_uuid(),null);
 if cardinality(a)<2 or a is distinct from b or a=c then raise exception 'Discovery seeding failed';end if;
 rows:=public.wantiss_general_sync_footprints(p_owner_id=>v_actor,p_market_id=>market,p_ops=>jsonb_build_array(jsonb_build_object('op','record','kind','articles','id',entry,'at',floor(extract(epoch from clock_timestamp())*1000)::bigint)));
 if not exists(select 1 from jsonb_array_elements(rows) x where x->>'id'=entry) then raise exception 'All around record missing';end if;
 rows:=public.wantiss_general_sync_footprints(p_owner_id=>v_actor,p_market_id=>market,p_ops=>'[]');if not exists(select 1 from jsonb_array_elements(rows) x where x->>'id'=entry) then raise exception 'All around persistence failed';end if;
 perform set_config('request.jwt.claim.sub',other_actor::text,true);
 checked:=false;begin perform public.wantiss_general_sync_footprints(p_owner_id=>v_actor,p_market_id=>market,p_ops=>'[]');exception when others then checked:=true;end;if not checked then raise exception 'Cross-account history exposed';end if;
 execute 'reset role';
 if has_function_privilege('anon','public.wantiss_general_discovery_ids(uuid,uuid,text)','execute') or has_function_privilege('authenticated','public.wantiss_general_visual_query(uuid,uuid,text,integer,integer,integer,uuid)','execute') then raise exception 'Unexpected public grants';end if;
end $$;
select 'seeded discovery and private All around roundtrip passed' as result;
rollback;
