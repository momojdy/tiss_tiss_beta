begin;
set local lock_timeout='3s';
do $guard$
declare target regprocedure := 'public.wantiss_general_save_draft(uuid,uuid,bigint,text,text,text,bigint,bigint,integer,jsonb,text,uuid,integer,boolean)'::regprocedure;
begin
 if to_regprocedure('private.wantiss_lock_workspace_manager(uuid)') is null then raise exception 'Missing manager lock'; end if;
 if not exists(select from pg_proc where oid=target and prosecdef and provolatile='v'
  and pg_get_userbyid(proowner)='postgres' and has_function_privilege('authenticated',oid,'execute')
  and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('service_role',oid,'execute')
  and encode(sha256(convert_to(prosrc,'UTF8')),'hex')='b85bff6655ff86aa1e20c8d1e4cf81366a47226884817a903877eb5cca119496') then raise exception 'General body or role drift'; end if;
end $guard$;
create or replace function public.wantiss_general_save_draft(p_business_id uuid,p_draft_id uuid,p_revision bigint,p_title text,p_description text,p_currency text,p_price_minor bigint,p_compare_at_minor bigint,p_stock integer,p_skus jsonb,p_category text,p_market_id uuid,p_weight_grams integer,p_rights_confirmed boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; x jsonb; ids text[]:='{}'; src text; lim integer:=10000;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id for update;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
  perform 1 from public.wantiss_shopping_markets where market_id=p_market_id for share;
  perform private.wantiss_lock_workspace_manager(p_business_id);
  if wantiss_import_private.general_member(p_business_id,auth.uid()) is not true then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
 if d.revision is distinct from p_revision or d.status not in ('draft','rejected') then raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001'; end if;
 if p_title is null or length(btrim(p_title)) not between 1 and 4096 or p_description is null or length(p_description)>30000
 or p_rights_confirmed is null or p_skus is null or jsonb_typeof(p_skus)<>'array' or octet_length(p_skus::text)>2097152
 or (p_market_id is not null and not exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed)) then
 raise exception 'GENERAL_INVALID_INPUT' using errcode='22023'; end if;
 if d.job_id is not null then select coalesce(p.max_skus,10000) into lim from wantiss_import_private.jobs j join wantiss_import_private.reservations r on r.id=j.reservation_id
 join wantiss_import_private.quota_periods q on q.id=r.quota_period_id left join wantiss_import_private.subscriptions s on s.id=q.subscription_id left join wantiss_import_private.plan_versions p on p.id=s.plan_version_id where j.id=d.job_id; end if;
 if jsonb_array_length(p_skus)>coalesce(lim,10000) then raise exception 'GENERAL_SKU_LIMIT' using errcode='22023'; end if;
 for x in select value from jsonb_array_elements(p_skus) loop
  if jsonb_typeof(x)<>'object' or (x-'id'-'name'-'source_sku_id'-'price_minor'-'stock')<>'{}' or coalesce(x->>'id','') !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
  or x->>'id'=any(ids) or coalesce(length(btrim(x->>'name')),0) not between 1 and 500
  or (x->>'price_minor' is not null and (jsonb_typeof(x->'price_minor')<>'number' or x->>'price_minor' !~ '^[0-9]{1,12}$' or (x->>'price_minor')::numeric not between 1 and 100000000000))
  or (x->>'stock' is not null and (jsonb_typeof(x->'stock')<>'number' or x->>'stock' !~ '^[0-9]{1,9}$' or (x->>'stock')::numeric>100000000)) then raise exception 'GENERAL_INVALID_SKU' using errcode='22023'; end if;
  src:=x->>'source_sku_id';
  if src is not null and not exists(select 1 from jsonb_array_elements(d.source_facts->'skus') s where s->>'source_sku_id'=src) then raise exception 'GENERAL_INVALID_SOURCE_SKU' using errcode='22023'; end if;
  ids:=array_append(ids,x->>'id');
 end loop;
 if exists(select 1 from jsonb_array_elements(p_skus) s where s->>'source_sku_id' is not null group by s->>'source_sku_id' having count(*)>1) then raise exception 'GENERAL_DUPLICATE_SOURCE_SKU' using errcode='22023'; end if;
 update wantiss_import_private.general_drafts set title=btrim(p_title),description=p_description,currency=p_currency,price_minor=p_price_minor,compare_at_minor=p_compare_at_minor,stock=p_stock,sku_rows=p_skus,category=nullif(btrim(p_category),''),market_id=p_market_id,weight_grams=p_weight_grams,rights_confirmed=p_rights_confirmed,status='draft',revision=revision+1,updated_at=now() where id=d.id returning * into d;
 return wantiss_import_private.draft_view(d);
end $$;
commit;
