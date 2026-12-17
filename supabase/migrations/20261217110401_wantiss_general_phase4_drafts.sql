-- Phase 4: source facts and versioned merchant General drafts. No publish or extraction enablement.
create table wantiss_import_private.general_drafts (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id),
 created_by uuid references auth.users(id) on delete set null,
 operation_key uuid not null,
 job_id uuid unique references wantiss_import_private.jobs(id),
 snapshot_id uuid references wantiss_import_private.source_snapshots(id),
 platform text check(platform in ('taobao','1688')),
 source_product_id text,
 source_facts jsonb not null default '{}' check(jsonb_typeof(source_facts)='object'),
 title text not null default '' check(length(title)<=4096),
 description text not null default '' check(length(description)<=30000),
 currency text check(currency in ('USD','HTG','DOP','PHP','CAD')),
 price_minor bigint check(price_minor between 1 and 100000000000),
 compare_at_minor bigint check(compare_at_minor>=price_minor and compare_at_minor<=100000000000),
 stock integer check(stock between 0 and 100000000),
 sku_rows jsonb not null default '[]' check(jsonb_typeof(sku_rows)='array' and jsonb_array_length(sku_rows)<=10000),
 category text check(length(category)<=160),
 market_id uuid references public.wantiss_shopping_markets(market_id),
 weight_grams integer check(weight_grams between 1 and 100000000),
 rights_confirmed boolean not null default false,
 revision bigint not null default 1 check(revision>0),
 status text not null default 'draft' check(status in ('draft','submitted','approved','rejected','published','withdrawn')),
 created_at timestamptz not null default now(),updated_at timestamptz not null default now(),
 -- Manual keys have their own namespace.
 unique(business_id,id),
 check((job_id is null)=(snapshot_id is null) and (job_id is null)=(platform is null) and (job_id is null)=(source_product_id is null)),
 check(compare_at_minor is null or price_minor is not null)
);
create unique index general_manual_operation on wantiss_import_private.general_drafts(business_id,operation_key) where job_id is null;
create unique index general_one_source_draft on wantiss_import_private.general_drafts(business_id,platform,source_product_id) where platform is not null;
create index general_draft_tenant on wantiss_import_private.general_drafts(business_id,updated_at desc,id);
create index general_draft_snapshot on wantiss_import_private.general_drafts(snapshot_id);
create index general_draft_market on wantiss_import_private.general_drafts(market_id);
create index general_draft_creator on wantiss_import_private.general_drafts(created_by);
alter table wantiss_import_private.general_drafts enable row level security;
revoke all on wantiss_import_private.general_drafts from public,anon,authenticated,service_role;

create function wantiss_import_private.general_member(p_b uuid,p_u uuid) returns boolean
language sql stable set search_path='' as $$
 select wantiss_import_private.account_allowed(p_u) and exists(
  select 1 from public.businesses b join public.business_members m on m.business_id=b.id
  join public.business_features f on f.business_id=b.id and f.feature='general' and f.status='active'
  where b.id=p_b and b.verification<>'restricted' and m.user_id=p_u and m.role in ('owner','admin'))
 and exists(select 1 from public.business_members where business_id=p_b and role='owner')
 and not exists(select 1 from public.business_members where business_id=p_b and role='owner' and not wantiss_import_private.account_allowed(user_id))
$$;
create function wantiss_import_private.array_or_empty(p jsonb) returns jsonb language sql immutable set search_path='' as $$
 select case when jsonb_typeof(p)='array' then p else '[]'::jsonb end
$$;
create function wantiss_import_private.source_num(p jsonb) returns numeric language sql immutable set search_path='' as $$
 select case when jsonb_typeof(p)='number' then case when (p#>>'{}')::numeric between 0 and 100000000000 then (p#>>'{}')::numeric end end
$$;
create function wantiss_import_private.normalize_source(p jsonb) returns jsonb
language plpgsql immutable set search_path='' as $$
declare d jsonb:=coalesce(p->'data','{}'); sk jsonb; v jsonb; skus jsonb:='[]'; ids text[]:='{}'; sid text; imgs jsonb; descimgs jsonb; warnings text[]:='{}'; title text; descr text; price numeric; minprice numeric; maxprice numeric;
begin
 title:=left(coalesce(d->>'title',''),4096);
 descr:=case when jsonb_typeof(d->'descriptionText')='string' then left(d->>'descriptionText',30000) end;
 price:=coalesce(wantiss_import_private.source_num(d->'price'),wantiss_import_private.source_num(d->'priceCny'));
 minprice:=coalesce(wantiss_import_private.source_num(d->'priceMin'),wantiss_import_private.source_num(d->'priceMinCny'),wantiss_import_private.source_num(d#>'{priceRange,min}'));
 maxprice:=coalesce(wantiss_import_private.source_num(d->'priceMax'),wantiss_import_private.source_num(d->'priceMaxCny'),wantiss_import_private.source_num(d#>'{priceRange,max}'));
 select coalesce(jsonb_agg(to_jsonb(x.url) order by x.first_pos),'[]') into imgs from (
  select value#>>'{}' as url,min(ord) first_pos from jsonb_array_elements(jsonb_build_array(coalesce(d->'imageUrl',d->'image'))||wantiss_import_private.array_or_empty(d->'images')) with ordinality a(value,ord)
  where jsonb_typeof(value)='string' and value#>>'{}' ~ '^https://[^[:space:]]+$' and length(value#>>'{}')<=4096 group by value#>>'{}' order by min(ord) limit 100
 ) x;
 select coalesce(jsonb_agg(value order by ord),'[]') into descimgs from (
  select value,ord from jsonb_array_elements(wantiss_import_private.array_or_empty(d->'descriptionImages')) with ordinality a(value,ord)
  where jsonb_typeof(value)='string' and value#>>'{}' ~ '^https://[^[:space:]]+$' and length(value#>>'{}')<=4096 limit 200
 ) a;
 sk:=wantiss_import_private.array_or_empty(case when p->>'adapter'='taobao_v1' then d->'variants' else d->'skus' end);
 for v in select value from jsonb_array_elements(sk) loop
  sid:=coalesce(v->>'skuId',v->>'specId');
  if jsonb_typeof(v)<>'object' or sid is null or length(sid)>160 or sid=any(ids) then
   if not 'sku_identity_incomplete'=any(warnings) then warnings:=array_append(warnings,'sku_identity_incomplete'); end if; continue;
  end if;
  if cardinality(ids)>=10000 then warnings:=array_append(warnings,'sku_limit'); exit; end if;
  ids:=array_append(ids,sid);
  skus:=skus||jsonb_build_array(jsonb_build_object('source_sku_id',sid,'spec_id',v->>'specId','name',left(coalesce(v->>'name',v->>'variant',''),500),
    'name_en',left(coalesce(v->>'nameEn',v->>'variantEn',''),500),'options',coalesce(v->'properties',v->'specs',v->'options'),
    'price_cny',coalesce(wantiss_import_private.source_num(v->'price'),wantiss_import_private.source_num(v->'priceCny')),
    'original_price_cny',wantiss_import_private.source_num(v->'originalPrice'),
    'promotional_price_cny',coalesce(wantiss_import_private.source_num(v->'promotionPrice'),wantiss_import_private.source_num(v->'discountPriceCny')),
    'stock',wantiss_import_private.source_num(v->'stock'),'stock_capped',v->'stockCapped','weight_kg',wantiss_import_private.source_num(v->'weightKg'),
    'image_url',coalesce(v->>'imageUrl',v->>'image')));
 end loop;
 if coalesce(btrim(descr),'')='' then warnings:=array_append(warnings,'description_missing'); end if;
 if jsonb_array_length(imgs)=0 then warnings:=array_append(warnings,'images_missing'); end if;
 if price is null and minprice is null then warnings:=array_append(warnings,'current_price_missing'); end if;
 if wantiss_import_private.source_num(d->'unitWeightKg') is null and wantiss_import_private.source_num(d->'weightKgMin') is null then warnings:=array_append(warnings,'weight_unverified'); end if;
 if p->>'platform'='taobao' then warnings:=array_append(warnings,'supplier_price_and_stock_conditional'); end if;
 warnings:=warnings||array['merchant_price_required','merchant_stock_required','supplier_content_rights_required'];
 return jsonb_build_object('title_original',title,'title_en',case when jsonb_typeof(d->'titleEn')='string' then left(d->>'titleEn',4096) end,
  'description_original',descr,'description_images',descimgs,'gallery',imgs,'currency','CNY','price_cny',price,'price_min_cny',minprice,'price_max_cny',maxprice,
  'original_price_cny',wantiss_import_private.source_num(d->'originalPrice'),'price_mode',coalesce(d->>'priceType',d->>'priceBy'),
  'tiers',wantiss_import_private.array_or_empty(coalesce(d->'quantityPrices',d->'priceTiers')),
  'minimum_order',coalesce(wantiss_import_private.source_num(d->'minOrderQuantity'),wantiss_import_private.source_num(d->'minOrder')),
  'stock',coalesce(wantiss_import_private.source_num(d->'stockTotal'),wantiss_import_private.source_num(d->'stock')),'stock_capped',d->'stockCapped',
  'options',coalesce(d->'variantOptions',d->'skuProps',d->'variantsEn'),'skus',skus,
  'attributes',d->'attributes','category',coalesce(d->'categoryName',d->'categoryPath',d->'categoryId'),
  'shipping_fee_cny',coalesce(wantiss_import_private.source_num(d->'shippingFeeCny'),wantiss_import_private.source_num(d->'shippingFee')),
  'weight_kg',wantiss_import_private.source_num(d->'unitWeightKg'),'weight_min_kg',wantiss_import_private.source_num(d->'weightKgMin'),'weight_max_kg',wantiss_import_private.source_num(d->'weightKgMax'),
  'warnings',to_jsonb(warnings));
end $$;
create function wantiss_import_private.job_create_draft() returns trigger language plpgsql set search_path='' as $$
declare f jsonb; lim integer:=10000; rows jsonb;
begin
 if new.state<>'ready' then return new; end if;
 select wantiss_import_private.normalize_source(payload) into strict f from wantiss_import_private.source_snapshots where id=new.snapshot_id;
 select coalesce(p.max_skus,10000) into lim from wantiss_import_private.reservations r join wantiss_import_private.quota_periods q on q.id=r.quota_period_id
 left join wantiss_import_private.subscriptions s on s.id=q.subscription_id left join wantiss_import_private.plan_versions p on p.id=s.plan_version_id where r.id=new.reservation_id;
 -- Do not invent inventory or retain provider SKU IDs as public identifiers.
 select coalesce(jsonb_agg(jsonb_build_object('id',gen_random_uuid(),'source_sku_id',x->>'source_sku_id','name',coalesce(nullif(x->>'name_en',''),x->>'name',''),'price_minor',null,'stock',null) order by ord),'[]')
 into rows from (select x,ord from jsonb_array_elements(f->'skus') with ordinality q(x,ord) limit coalesce(lim,10000)) s;
 if jsonb_array_length(f->'skus')>coalesce(lim,10000) then f:=jsonb_set(f,'{warnings}',(f->'warnings')||'["plan_sku_limit"]'::jsonb); end if;
 insert into wantiss_import_private.general_drafts(business_id,created_by,operation_key,job_id,snapshot_id,platform,source_product_id,source_facts,title,description,sku_rows)
 values(new.business_id,new.requested_by,new.operation_key,new.id,new.snapshot_id,new.platform,new.source_product_id,f,
 coalesce(nullif(f->>'title_en',''),f->>'title_original',''),coalesce(f->>'description_original',''),rows)
 on conflict(business_id,platform,source_product_id) where platform is not null do nothing;
 return new;
end $$;
create trigger general_draft_on_ready after insert or update of state on wantiss_import_private.jobs for each row when(new.state='ready') execute function wantiss_import_private.job_create_draft();
-- Backfill only legitimate successful jobs; no new consumption, source calls or customer-visible products.

create function wantiss_import_private.draft_view(d wantiss_import_private.general_drafts) returns jsonb
language sql stable set search_path='' as $$
 select to_jsonb(d)-'snapshot_id'-'created_by'-'operation_key'-'business_id'
$$;
create function public.wantiss_general_list_drafts(p_business_id uuid,p_offset integer default 0,p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'title',title,'status',status,'platform',platform,'revision',revision,'job_id',job_id,'updated_at',updated_at) order by updated_at desc,id)
 from (select * from wantiss_import_private.general_drafts where business_id=p_business_id order by updated_at desc,id offset p_offset limit p_limit) d),'[]');
end $$;
create function public.wantiss_general_get_draft(p_business_id uuid,p_draft_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 return wantiss_import_private.draft_view(d);
end $$;
create function public.wantiss_general_create_manual(p_business_id uuid,p_operation_key uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_operation_key is null then raise exception 'GENERAL_INVALID_INPUT' using errcode='22023'; end if;
 perform 1 from public.businesses where id=p_business_id for update;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and operation_key=p_operation_key and job_id is null;
 if found then
  if d.job_id is not null or d.created_by is distinct from auth.uid() then raise exception 'GENERAL_IDEMPOTENCY_CONFLICT' using errcode='22023'; end if;
 else
  insert into wantiss_import_private.general_drafts(business_id,created_by,operation_key) values(p_business_id,auth.uid(),p_operation_key) returning * into d;
 end if;
 return wantiss_import_private.draft_view(d);
end $$;
create function public.wantiss_general_save_draft(p_business_id uuid,p_draft_id uuid,p_revision bigint,p_title text,p_description text,p_currency text,p_price_minor bigint,p_compare_at_minor bigint,p_stock integer,p_skus jsonb,p_category text,p_market_id uuid,p_weight_grams integer,p_rights_confirmed boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; x jsonb; ids text[]:='{}'; src text; lim integer:=10000;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id for update;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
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
revoke all on function public.wantiss_general_list_drafts(uuid,integer,integer),public.wantiss_general_get_draft(uuid,uuid),public.wantiss_general_create_manual(uuid,uuid),public.wantiss_general_save_draft(uuid,uuid,bigint,text,text,text,bigint,bigint,integer,jsonb,text,uuid,integer,boolean) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_list_drafts(uuid,integer,integer),public.wantiss_general_get_draft(uuid,uuid),public.wantiss_general_create_manual(uuid,uuid),public.wantiss_general_save_draft(uuid,uuid,bigint,text,text,text,bigint,bigint,integer,jsonb,text,uuid,integer,boolean) to authenticated;
revoke all on function wantiss_import_private.general_member(uuid,uuid),wantiss_import_private.array_or_empty(jsonb),wantiss_import_private.source_num(jsonb),wantiss_import_private.normalize_source(jsonb),wantiss_import_private.job_create_draft(),wantiss_import_private.draft_view(wantiss_import_private.general_drafts) from public,anon,authenticated,service_role;

create or replace function public.wantiss_import_start_job(p_business_id uuid,p_operation_key uuid,p_platform text,p_source_product_id text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare j wantiss_import_private.jobs%rowtype; s wantiss_import_private.source_snapshots%rowtype; r uuid; cap bigint;
begin
 if not wantiss_import_private.member_allowed(p_business_id,auth.uid(),false) then raise exception 'IMPORT_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_operation_key is null or p_platform is null or p_platform not in ('taobao','1688') or p_source_product_id is null or p_source_product_id !~ '^[0-9]{1,32}$'
 then raise exception 'IMPORT_INVALID_SOURCE' using errcode='22023'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into j from wantiss_import_private.jobs where business_id=p_business_id and operation_key=p_operation_key;
 if found then
  if j.requested_by is distinct from auth.uid() or j.platform<>p_platform or j.source_product_id<>p_source_product_id then raise exception 'IMPORT_IDEMPOTENCY_CONFLICT' using errcode='22023'; end if;
  return wantiss_import_private.job_view(j);
 end if;
 -- A repeat paste resumes the same merchant draft rather than spending a second allowance.
 select * into j from wantiss_import_private.jobs where business_id=p_business_id and platform=p_platform and source_product_id=p_source_product_id and state in ('queued','dispatching','running','reconcile','ready') order by created_at desc limit 1;
 if found then return wantiss_import_private.job_view(j); end if;
 select * into s from wantiss_import_private.source_snapshots where platform=p_platform and source_product_id=p_source_product_id and contract_version=1 and expires_at>now() order by fetched_at desc,id desc limit 1;
 cap:=case when s.id is not null then 0 when p_platform='taobao' then 10000 else 25000 end;
 r:=wantiss_import_private.reserve(p_business_id,auth.uid(),p_operation_key,p_platform,p_source_product_id,'import',1,0,cap);
 if s.id is null and exists(select 1 from wantiss_import_private.jobs where platform=p_platform and source_product_id=p_source_product_id and state in ('queued','dispatching','running','reconcile')) then raise exception 'IMPORT_SOURCE_BUSY' using errcode='55000'; end if;
 if s.id is not null then
  perform wantiss_import_private.settle(r,1,0,0);
  insert into wantiss_import_private.jobs(business_id,requested_by,operation_key,platform,source_product_id,reservation_id,state,snapshot_id,cache_hit)
   values(p_business_id,auth.uid(),p_operation_key,p_platform,p_source_product_id,r,'ready',s.id,true) returning * into j;
 else
  insert into wantiss_import_private.jobs(business_id,requested_by,operation_key,platform,source_product_id,reservation_id)
   values(p_business_id,auth.uid(),p_operation_key,p_platform,p_source_product_id,r) returning * into j;
 end if;
 return wantiss_import_private.job_view(j);
end $$;
