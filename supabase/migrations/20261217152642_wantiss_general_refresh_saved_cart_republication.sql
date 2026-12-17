-- Supplier refresh is a separate quota-controlled operation; never overwrite merchant edits.
alter table wantiss_import_private.jobs add column refresh_draft_id uuid references wantiss_import_private.general_drafts(id);
create index general_refresh_job_draft on wantiss_import_private.jobs(refresh_draft_id) where refresh_draft_id is not null;
create table wantiss_import_private.general_refresh_results(
 job_id uuid primary key references wantiss_import_private.jobs(id),
 draft_id uuid not null references wantiss_import_private.general_drafts(id),
 source_facts jsonb not null, fetched_at timestamptz not null
);
create index general_refresh_draft_latest on wantiss_import_private.general_refresh_results(draft_id,fetched_at desc);
alter table wantiss_import_private.general_refresh_results enable row level security;
revoke all on wantiss_import_private.general_refresh_results from public,anon,authenticated,service_role;
create function public.wantiss_import_start_refresh(p_business_id uuid,p_draft_id uuid,p_operation_key uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare j wantiss_import_private.jobs%rowtype;d wantiss_import_private.general_drafts%rowtype;r uuid;
begin
 if p_operation_key is null or not wantiss_import_private.member_allowed(p_business_id,auth.uid(),false) then raise exception 'IMPORT_NOT_AUTHORIZED' using errcode='42501';end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_drafts where id=p_draft_id and business_id=p_business_id;
 if not found or d.platform is null then raise exception 'IMPORT_INVALID_SOURCE' using errcode='22023';end if;
 select * into j from wantiss_import_private.jobs where business_id=p_business_id and operation_key=p_operation_key;
 if found then
  if j.requested_by is distinct from auth.uid() or j.refresh_draft_id is distinct from p_draft_id then raise exception 'IMPORT_IDEMPOTENCY_CONFLICT' using errcode='22023';end if;
  return wantiss_import_private.job_view(j);
 end if;
 if not wantiss_import_private.pilot_permitted(p_business_id) then raise exception 'IMPORT_PILOT_DISABLED' using errcode='55000';end if;
 if exists(select 1 from wantiss_import_private.jobs where platform=d.platform and source_product_id=d.source_product_id and state in ('queued','dispatching','running','reconcile')) then raise exception 'IMPORT_SOURCE_BUSY' using errcode='55000';end if;
 r:=wantiss_import_private.reserve(p_business_id,auth.uid(),p_operation_key,d.platform,d.source_product_id,'refresh',1,0,case when d.platform='taobao' then 10000 else 25000 end);
 insert into wantiss_import_private.jobs(business_id,requested_by,operation_key,platform,source_product_id,reservation_id,refresh_draft_id)
 values(p_business_id,auth.uid(),p_operation_key,d.platform,d.source_product_id,r,d.id) returning * into j;
 return wantiss_import_private.job_view(j);
end $$;
-- Current active variants are separate from immutable historical order references.
alter table wantiss_import_private.general_catalogue_skus add column active boolean not null default true;
create table wantiss_import_private.general_cart_items(
 user_id uuid not null references auth.users(id) on delete cascade,
 market_id uuid not null references public.wantiss_shopping_markets(market_id),
 sku_id uuid not null references wantiss_import_private.general_catalogue_skus(id),
 quantity integer not null check(quantity between 1 and 10000), selected boolean not null default true,
 updated_at timestamptz not null default now(), primary key(user_id,market_id,sku_id)
);
create index general_cart_market on wantiss_import_private.general_cart_items(market_id);
create index general_cart_sku on wantiss_import_private.general_cart_items(sku_id);
alter table wantiss_import_private.general_cart_items enable row level security;
revoke all on wantiss_import_private.general_cart_items from public,anon,authenticated,service_role;
create function public.wantiss_general_catalogue_state(p_market_id uuid) returns jsonb
language plpgsql security definer stable set search_path='' as $$
begin
 if not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 return (select jsonb_build_object('catalogue_enabled',s.catalogue_enabled and exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed),'checkout_enabled',s.catalogue_enabled and s.checkout_enabled and exists(select 1 from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready),'wallet_enabled',s.general_wallet_enabled,'card_enabled',s.general_card_enabled) from wantiss_import_private.settings s where singleton);
end $$;
create function public.wantiss_general_cart(p_market_id uuid) returns jsonb
language plpgsql security definer stable set search_path='' as $$
begin
 if not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('sku_id',k.id,'product_id',c.id,'business_id',c.business_id,'merchant_name',b.name,'title',c.title,'sku_name',k.name,'quantity',i.quantity,'selected',i.selected,'currency',c.currency,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'available',k.active and k.inventory-k.reserved>=i.quantity and wantiss_import_private.catalogue_visible(c.id,p_market_id)) order by i.updated_at desc,k.id) from wantiss_import_private.general_cart_items i join wantiss_import_private.general_catalogue_skus k on k.id=i.sku_id join wantiss_import_private.general_catalogue c on c.id=k.product_id join public.businesses b on b.id=c.business_id join wantiss_import_private.settings s on s.singleton where i.user_id=auth.uid() and i.market_id=p_market_id),'[]');
end $$;
create function public.wantiss_general_cart_set(p_market_id uuid,p_sku_id uuid,p_quantity integer,p_selected boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 if p_quantity is null or p_quantity not between 0 and 10000 or p_selected is null then raise exception 'GENERAL_INVALID_CART' using errcode='22023';end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 if p_quantity=0 then
  delete from wantiss_import_private.general_cart_items where user_id=auth.uid() and market_id=p_market_id and sku_id=p_sku_id;
 else
  if not exists(select 1 from wantiss_import_private.general_catalogue_skus k join wantiss_import_private.general_catalogue c on c.id=k.product_id where k.id=p_sku_id and k.active and wantiss_import_private.catalogue_visible(c.id,p_market_id) and not exists(select 1 from public.business_members m where m.business_id=c.business_id and m.user_id=auth.uid())) then raise exception 'GENERAL_ITEM_UNAVAILABLE' using errcode='22023';end if;
  if not exists(select 1 from wantiss_import_private.general_cart_items where user_id=auth.uid() and market_id=p_market_id and sku_id=p_sku_id) and (select count(*) from wantiss_import_private.general_cart_items where user_id=auth.uid() and market_id=p_market_id)>=100 then raise exception 'GENERAL_CART_LIMIT' using errcode='22023';end if;
  insert into wantiss_import_private.general_cart_items(user_id,market_id,sku_id,quantity,selected) values(auth.uid(),p_market_id,p_sku_id,p_quantity,p_selected)
  on conflict(user_id,market_id,sku_id) do update set quantity=excluded.quantity,selected=excluded.selected,updated_at=now();
 end if;
 return public.wantiss_general_cart(p_market_id);
end $$;
-- Reopening a published listing withdraws it and forces a new moderation decision.
create function public.wantiss_general_reopen_published(p_business_id uuid,p_draft_id uuid,p_revision bigint) returns bigint
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;c wantiss_import_private.general_catalogue%rowtype;rev bigint;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) or not wantiss_import_private.member_allowed(p_business_id,auth.uid(),false) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_drafts where id=p_draft_id and business_id=p_business_id for update;
 select * into c from wantiss_import_private.general_catalogue where draft_id=d.id for update;
 if d.id is null or c.id is null or c.status not in ('published','withdrawn') or d.status not in ('published','withdrawn') or d.revision is distinct from p_revision then raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';end if;
 if exists(select 1 from wantiss_import_private.general_catalogue_skus where product_id=c.id and reserved>0) or exists(select 1 from wantiss_import_private.general_order_lines l join wantiss_import_private.general_orders o on o.id=l.order_id join wantiss_import_private.general_catalogue_skus k on k.id=l.sku_id where k.product_id=c.id and (o.state in ('payment_pending','awaiting_acceptance','accepted','shipped','return_requested') or o.payment_state in ('refund_pending','disputed') or (o.state='delivered' and o.settle_after>now()))) then raise exception 'GENERAL_ACTIVE_ORDERS' using errcode='55000';end if;
 update wantiss_import_private.general_catalogue set status='withdrawn',updated_at=now() where id=c.id;
 update wantiss_import_private.general_drafts set status='draft',revision=revision+1,stock=null,sku_rows=coalesce((select jsonb_agg(x||'{"stock":null}'::jsonb) from jsonb_array_elements(d.sku_rows)x),'[]'),updated_at=now() where id=d.id returning revision into rev;
 return rev;
end $$;
-- Service jobs: only expired card reservations, never a client release.
create function public.wantiss_general_card_expiry_queue(p_limit integer default 20) returns jsonb
language plpgsql security definer stable set search_path='' as $$
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023';end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (select id,customer_id,total_minor,currency,payment_attempt_ref attempt_ref,created_at from wantiss_import_private.general_checkout_parents where payment_rail='card' and payment_state='unpaid' and cancelled_at is null and payment_expires_at<=now() order by payment_expires_at,id limit p_limit)x),'[]');
end $$;
revoke all on function public.wantiss_import_start_refresh(uuid,uuid,uuid),public.wantiss_general_catalogue_state(uuid),public.wantiss_general_cart(uuid),public.wantiss_general_cart_set(uuid,uuid,integer,boolean),public.wantiss_general_reopen_published(uuid,uuid,bigint),public.wantiss_general_card_expiry_queue(integer) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_import_start_refresh(uuid,uuid,uuid),public.wantiss_general_catalogue_state(uuid),public.wantiss_general_cart(uuid),public.wantiss_general_cart_set(uuid,uuid,integer,boolean),public.wantiss_general_reopen_published(uuid,uuid,bigint) to authenticated;
grant execute on function public.wantiss_general_card_expiry_queue(integer) to service_role;

create or replace function wantiss_import_private.job_view(j wantiss_import_private.jobs) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',j.id,'platform',j.platform,'source_product_id',j.source_product_id,'destination_feature',j.destination_feature,
 'refresh_draft_id',j.refresh_draft_id,'state',j.state,'cache_hit',j.cache_hit,'cancellation_requested',j.cancellation_requested,'error_code',j.error_code,
 'created_at',j.created_at,'updated_at',j.updated_at)
$$;
create or replace function wantiss_import_private.job_create_draft() returns trigger language plpgsql set search_path='' as $$
declare f jsonb; lim integer:=10000; rows jsonb;
begin
 if new.state<>'ready' then return new; end if;
 select wantiss_import_private.normalize_source(payload) into strict f from wantiss_import_private.source_snapshots where id=new.snapshot_id;
 if new.refresh_draft_id is not null then
  insert into wantiss_import_private.general_refresh_results(job_id,draft_id,source_facts,fetched_at)
  select new.id,new.refresh_draft_id,f,fetched_at from wantiss_import_private.source_snapshots where id=new.snapshot_id on conflict(job_id) do nothing;
  return new;
 end if;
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
create or replace function public.wantiss_general_get_draft(p_business_id uuid,p_draft_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 return wantiss_import_private.draft_view(d)||jsonb_build_object(
 'latest_refresh',(select jsonb_build_object('source_facts',source_facts,'fetched_at',fetched_at) from wantiss_import_private.general_refresh_results where draft_id=d.id order by fetched_at desc,job_id desc limit 1),'publication_enabled',(select catalogue_enabled from wantiss_import_private.settings where singleton),
 'product_id',(select id from wantiss_import_private.general_catalogue where draft_id=d.id),'published_skus',coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'stock',k.inventory,'active',k.active)) from wantiss_import_private.general_catalogue_skus k join wantiss_import_private.general_catalogue c on c.id=k.product_id where c.draft_id=d.id and k.active),'[]'),
 'review_reason',(select reason from wantiss_import_private.general_reviews where draft_id=d.id order by created_at desc,id desc limit 1));
end $$;
create or replace function public.wantiss_general_publish(p_business_id uuid,p_draft_id uuid,p_revision bigint) returns uuid
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; r uuid; pid uuid;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) or not wantiss_import_private.member_allowed(p_business_id,auth.uid(),false) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 perform 1 from wantiss_import_private.settings where singleton and catalogue_enabled for update;
 if not found then raise exception 'GENERAL_PUBLICATION_DISABLED' using errcode='55000'; end if;
 select * into d from wantiss_import_private.general_drafts where id=p_draft_id and business_id=p_business_id for update;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 if d.status='published' then select id into pid from wantiss_import_private.general_catalogue where draft_id=d.id; return pid; end if;
 if d.revision is distinct from p_revision or d.status<>'approved' or not d.rights_confirmed or not exists(select 1 from public.wantiss_shopping_markets where market_id=d.market_id and is_listed) then raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501'; end if;
 select id into r from wantiss_import_private.general_reviews where draft_id=d.id and review_revision=d.revision-1 and status='approved';
 if not found then raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501'; end if;
 select id into pid from wantiss_import_private.general_catalogue where draft_id=d.id and status='withdrawn' for update;
 if found then
  update wantiss_import_private.general_catalogue_skus set active=false where product_id=pid;
  delete from wantiss_import_private.general_catalogue_media where product_id=pid;
  update wantiss_import_private.general_catalogue set approved_review_id=r,market_id=d.market_id,title=d.title,description=d.description,category=d.category,currency=d.currency,price_minor=d.price_minor,compare_at_minor=d.compare_at_minor,weight_grams=d.weight_grams,status='published',published_at=now(),updated_at=now() where id=pid;
 else
 insert into wantiss_import_private.general_catalogue(business_id,draft_id,approved_review_id,market_id,title,description,category,currency,price_minor,compare_at_minor,weight_grams)
 values(d.business_id,d.id,r,d.market_id,d.title,d.description,d.category,d.currency,d.price_minor,d.compare_at_minor,d.weight_grams) returning id into pid;
 end if;
 if jsonb_array_length(d.sku_rows)=0 then
  insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory) values(gen_random_uuid(),pid,'Standard',d.price_minor,d.stock);
 else
  insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory)
  select gen_random_uuid(),pid,x->>'name',(x->>'price_minor')::bigint,(x->>'stock')::integer from jsonb_array_elements(d.sku_rows) x;
 end if;
 insert into wantiss_import_private.general_catalogue_media(product_id,media_id,position) select pid,id,row_number() over(order by created_at,id) from wantiss_import_private.general_media where draft_id=d.id and state='ready';
 if not found then raise exception 'GENERAL_PRODUCT_INCOMPLETE' using errcode='22023'; end if;
 update wantiss_import_private.general_drafts set status='published',revision=revision+1,updated_at=now() where id=d.id;
 return pid;
end $$;
create or replace function public.wantiss_general_withdraw(p_business_id uuid,p_product_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare d uuid;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 update wantiss_import_private.general_catalogue set status='withdrawn',updated_at=now() where id=p_product_id and business_id=p_business_id and status='published' returning draft_id into d;
 if not found then return false; end if;
 update wantiss_import_private.general_drafts set status='withdrawn',revision=revision+1,updated_at=now() where id=d;
 return true;
end $$;
create or replace function wantiss_import_private.general_child_quote(p_market_id uuid,p_business_id uuid,p_items jsonb,p_method text,p_address_id uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare p wantiss_import_private.general_market_order_policy%rowtype; setting wantiss_import_private.settings%rowtype; x jsonb; k record; item_ids uuid[]:='{}'; qty integer; subtotal bigint:=0; fee bigint; tax bigint; curr text; lines jsonb:='[]'; sku uuid; addr public.user_addresses%rowtype; market_code text; pickup jsonb; promo jsonb; discount bigint; merchant_discount bigint:=0; wantiss_discount bigint:=0; commission_gross bigint;
begin
 select * into setting from wantiss_import_private.settings where singleton;
 select * into p from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready;
 if not found or not setting.catalogue_enabled or not setting.checkout_enabled then raise exception 'GENERAL_CHECKOUT_DISABLED' using errcode='55000'; end if;
 select country_code into market_code from public.wantiss_shopping_markets where market_id=p_market_id and is_listed;
 if not found then raise exception 'GENERAL_MARKET_INVALID' using errcode='22023'; end if;
 if jsonb_typeof(p_items)<>'array' or p_items is null or jsonb_array_length(p_items) not between 1 and 50 or octet_length(p_items::text)>16000 then raise exception 'GENERAL_INVALID_ITEMS' using errcode='22023'; end if;
 for x in select value from jsonb_array_elements(p_items) loop
  if jsonb_typeof(x)<>'object' or x-'sku_id'-'quantity'<>'{}' or coalesce(x->>'sku_id','') !~ '^[0-9a-fA-F-]{36}$' or jsonb_typeof(x->'quantity')<>'number' or coalesce(x->>'quantity','') !~ '^[0-9]{1,5}$' then raise exception 'GENERAL_INVALID_ITEMS' using errcode='22023'; end if;
  sku:=(x->>'sku_id')::uuid;qty:=(x->>'quantity')::integer;
  if sku=any(item_ids) or qty not between 1 and 10000 then raise exception 'GENERAL_INVALID_ITEMS' using errcode='22023'; end if;
  item_ids:=array_append(item_ids,sku);
  select c.id product_id,c.title,c.currency,c.business_id,k0.id,k0.name,k0.price_minor,k0.inventory-k0.reserved stock into k
  from wantiss_import_private.general_catalogue_skus k0 join wantiss_import_private.general_catalogue c on c.id=k0.product_id where k0.id=sku and k0.active and wantiss_import_private.catalogue_visible(c.id,p_market_id);
  if not found or k.business_id<>p_business_id or k.stock<qty or (curr is not null and curr<>k.currency) then raise exception 'GENERAL_ITEM_UNAVAILABLE' using errcode='22023'; end if;
  curr:=k.currency;
  if exists(select 1 from public.business_members where business_id=p_business_id and user_id=auth.uid()) then raise exception 'GENERAL_SELF_PURCHASE' using errcode='42501';end if;
  promo:=wantiss_import_private.general_price(k.product_id,k.price_minor,setting.general_commission_bps);discount:=coalesce((promo->>'discount')::bigint,0);
  subtotal:=subtotal+(k.price_minor-discount)*qty;
  merchant_discount:=merchant_discount+case when promo->>'funding'='merchant' then discount*qty else 0 end;
  wantiss_discount:=wantiss_discount+case when promo->>'funding'='wantiss' then discount*qty else 0 end;
  lines:=lines||jsonb_build_array(jsonb_build_object('product_id',k.product_id,'title',k.title,'sku_id',k.id,'sku_name',k.name,'unit_price_minor',k.price_minor-discount,'regular_unit_price_minor',k.price_minor,'quantity',qty,'promotion_id',promo->>'id','merchant_discount_minor',case when promo->>'funding'='merchant' then discount*qty else 0 end,'wantiss_discount_minor',case when promo->>'funding'='wantiss' then discount*qty else 0 end));
 end loop;
 if p_method='delivery' then
  select * into addr from public.user_addresses where id=p_address_id and user_id=auth.uid();
  if not found or not coalesce(wantiss_import_private.country_matches(market_code,addr.country),false) then raise exception 'GENERAL_INVALID_ADDRESS' using errcode='42501'; end if;
  select fee_minor into fee from wantiss_import_private.general_delivery_areas where business_id=p_business_id and market_id=p_market_id and currency=curr and department=lower(btrim(addr.department)) and city=lower(btrim(addr.city)) and enabled;
 elsif p_method='store_pickup' then
  select jsonb_build_object('address',b.address,'city',b.city,'country',b.country) into pickup from public.businesses b join wantiss_import_private.general_store_pickup ps on ps.business_id=b.id where b.id=p_business_id and ps.market_id=p_market_id and ps.enabled and wantiss_import_private.country_matches(market_code,b.country) and length(btrim(b.address))>0;
  if found then fee:=0; end if;
 else raise exception 'GENERAL_FULFILLMENT_UNAVAILABLE' using errcode='55000'; end if;
 if fee is null then raise exception 'GENERAL_DELIVERY_AREA_UNAVAILABLE' using errcode='55000'; end if;
 tax:=round((subtotal+case when p.tax_base='products_and_shipping' then fee else 0 end)::numeric*p.tax_bps/10000)::bigint;
 commission_gross:=round((subtotal+wantiss_discount)::numeric*setting.general_commission_bps/10000)::bigint;
 return jsonb_build_object('subtotal_minor',subtotal,'shipping_minor',fee,'tax_minor',tax,'commission_minor',commission_gross-wantiss_discount,'commission_gross_minor',commission_gross,'merchant_net_minor',subtotal-commission_gross+wantiss_discount+fee,'total_minor',subtotal+fee+tax,'merchant_discount_minor',merchant_discount,'wantiss_discount_minor',wantiss_discount,'commission_bps',setting.general_commission_bps)||jsonb_build_object('currency',curr,'business_id',p_business_id,'market_id',p_market_id,'items',lines,'fulfillment_method',p_method,'pickup',pickup);
end $$;
create or replace function public.wantiss_general_update_inventory(p_product uuid,p_sku uuid,p_inventory integer) returns void
language plpgsql security definer set search_path='' as $$
declare bid uuid;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select business_id into bid from wantiss_import_private.general_catalogue where id=p_product for update;
 if not found or not wantiss_import_private.general_member(bid,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 update wantiss_import_private.general_catalogue_skus set inventory=p_inventory where id=p_sku and product_id=p_product and active and p_inventory between reserved and 100000000;
 if not found then raise exception 'GENERAL_INVALID_INVENTORY' using errcode='22023';end if;
end $$;
create or replace function public.wantiss_general_browse(p_market_id uuid,p_offset integer default 0,p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(z) order by z.published_at desc,z.id) from (
 select c.id,c.business_id,b.name merchant_name,c.title,c.description,c.category,c.currency,(select min(k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0)) from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active) price_minor,c.compare_at_minor,c.published_at,
 (select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'regular_price_minor',k.price_minor,'stock',k.inventory-k.reserved,'available',k.inventory-k.reserved>0) order by k.id) from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active) skus
 from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id join wantiss_import_private.settings s on s.singleton where c.market_id=p_market_id and wantiss_import_private.catalogue_visible(c.id,p_market_id)
 order by c.published_at desc,c.id offset p_offset limit p_limit) z),'[]');
end $$;
create or replace function wantiss_import_private.general_mark_parent_paid(p_parent uuid,p_ref text) returns void
language plpgsql set search_path='' as $$
declare par wantiss_import_private.general_checkout_parents%rowtype; o wantiss_import_private.general_orders%rowtype; l record;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into par from wantiss_import_private.general_checkout_parents where id=p_parent for update;
 if not found or p_ref is null or length(p_ref) not between 1 and 255 then raise exception 'GENERAL_PAYMENT_INVALID' using errcode='22023';end if;
 if par.payment_state<>'unpaid' then
  if par.canonical_payment_ref=p_ref then return;end if;raise exception 'GENERAL_PAYMENT_REPLAY_CONFLICT' using errcode='23514';
 end if;
 if par.cancelled_at is not null then raise exception 'GENERAL_PAYMENT_CANCELLED' using errcode='55000';end if;
 if (select sum(total_minor) from wantiss_import_private.general_orders where parent_id=par.id) is distinct from par.total_minor then raise exception 'GENERAL_PAYMENT_TOTAL_MISMATCH' using errcode='23514';end if;
 for o in select * from wantiss_import_private.general_orders where parent_id=par.id order by id for update loop
  if o.state<>'payment_pending' or o.stock_state<>'reserved' then raise exception 'GENERAL_PAYMENT_STATE_CONFLICT' using errcode='23514';end if;
  for l in select * from wantiss_import_private.general_order_lines where order_id=o.id order by sku_id loop
   update wantiss_import_private.general_catalogue_skus set inventory=inventory-l.quantity,reserved=reserved-l.quantity where id=l.sku_id and reserved>=l.quantity and inventory>=l.quantity;
   if not found then raise exception 'GENERAL_STOCK_CONFLICT' using errcode='23514';end if;
   delete from wantiss_import_private.general_cart_items where user_id=par.customer_id and market_id=par.market_id and sku_id=l.sku_id and selected and quantity=l.quantity and updated_at<=par.created_at;
  end loop;
  update wantiss_import_private.general_orders set payment_state='paid',payment_reference=p_ref||':'||o.id,state='awaiting_acceptance',stock_state='sold',acceptance_deadline=now()+o.acceptance_window_minutes*interval '1 minute',updated_at=now() where id=o.id;
  insert into wantiss_import_private.general_order_events(order_id,action) values(o.id,'paid');
  perform wantiss_import_private.notify_general_business(o.business_id,'general_order_paid','New General order','A paid order is awaiting your acceptance.');
 end loop;
 update wantiss_import_private.general_checkout_parents set payment_state='paid',canonical_payment_ref=p_ref where id=par.id;
end $$;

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
  if j.refresh_draft_id is not null or j.requested_by is distinct from auth.uid() or j.platform<>p_platform or j.source_product_id<>p_source_product_id then raise exception 'IMPORT_IDEMPOTENCY_CONFLICT' using errcode='22023'; end if;
  return wantiss_import_private.job_view(j);
 end if;
 -- A repeat paste resumes the same merchant draft rather than spending a second allowance.
 select * into j from wantiss_import_private.jobs where business_id=p_business_id and platform=p_platform and source_product_id=p_source_product_id and refresh_draft_id is null and state in ('queued','dispatching','running','reconcile','ready') order by created_at desc limit 1;
 if found then return wantiss_import_private.job_view(j); end if;
 if not wantiss_import_private.pilot_permitted(p_business_id) then raise exception 'IMPORT_PILOT_DISABLED' using errcode='55000'; end if;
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

-- Staff and merchant promotion history; only the corresponding funding scope.
create function public.wantiss_general_promotions(p_product_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if p_product_id is null then
  perform wantiss_import_private.require_admin('general.promotions.manage','view');
  return coalesce((select jsonb_agg(to_jsonb(x)) from (select p.*,c.title from wantiss_import_private.general_product_promotions p join wantiss_import_private.general_catalogue c on c.id=p.product_id where p.funding='wantiss' order by p.starts_at desc,p.id limit 100)x),'[]');
 end if;
 if not exists(select 1 from wantiss_import_private.general_catalogue c where id=p_product_id and wantiss_import_private.general_member(c.business_id,auth.uid())) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (select p.* from wantiss_import_private.general_product_promotions p where p.product_id=p_product_id and funding='merchant' order by starts_at desc,id limit 100)x),'[]');
end $$;
revoke all on function public.wantiss_general_promotions(uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_promotions(uuid) to authenticated;
