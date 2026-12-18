-- A browse-only pilot may offer selectable SKUs with a single merchant-confirmed stock count.
-- The ordinary checkout and inventory reservation paths continue to reject pilot products.
alter table wantiss_import_private.general_catalogue_skus
  add column inventory_pool_id uuid,
  add column option_values jsonb,
  add constraint general_catalogue_sku_inventory_pool
    foreign key (product_id,inventory_pool_id) references wantiss_import_private.general_catalogue_skus(product_id,id),
  add constraint general_catalogue_sku_shared_inventory
    check (inventory_pool_id is null or (id<>inventory_pool_id and inventory=0 and reserved=0 and option_values is not null)),
  add constraint general_catalogue_sku_option_object
    check (option_values is null or jsonb_typeof(option_values)='object');

create table wantiss_import_private.general_draft_shared_variants (
  draft_id uuid not null references wantiss_import_private.general_drafts(id) on delete cascade,
  supplier_sku_id text not null check (supplier_sku_id ~ '^[0-9]{1,32}$'),
  name text not null check (char_length(name) between 1 and 120),
  option_values jsonb not null check (jsonb_typeof(option_values)='object'),
  primary key (draft_id,supplier_sku_id),
  unique (draft_id,option_values)
);
alter table wantiss_import_private.general_draft_shared_variants enable row level security;
revoke all on wantiss_import_private.general_draft_shared_variants from public,anon,authenticated,service_role;

create view wantiss_import_private.general_buyer_skus with (security_invoker=true) as
select k.id,k.product_id,k.price_minor,k.name,k.option_values,k.inventory_pool_id,k.active,
  case when k.inventory_pool_id is null then k.inventory-k.reserved
    when c.pilot_only and not pool.active and pool.inventory_pool_id is null then pool.inventory-pool.reserved
    else 0 end as stock
from wantiss_import_private.general_catalogue_skus k
join wantiss_import_private.general_catalogue c on c.id=k.product_id
left join wantiss_import_private.general_catalogue_skus pool on pool.product_id=k.product_id and pool.id=k.inventory_pool_id;
revoke all on wantiss_import_private.general_buyer_skus from public,anon,authenticated,service_role;

create function wantiss_import_private.populate_general_shared_variants(p_pool uuid)
returns void language plpgsql set search_path='' as $$
declare
  source record;
begin
  select k.product_id,k.price_minor,c.draft_id into source
  from wantiss_import_private.general_catalogue_skus k
  join wantiss_import_private.general_catalogue c on c.id=k.product_id
  join wantiss_import_private.general_drafts d on d.id=c.draft_id
  where k.id=p_pool and k.active and k.inventory_pool_id is null and k.option_values is null
    and k.name='Standard' and c.pilot_only and c.status='published' and d.stock is not null
    and jsonb_array_length(d.sku_rows)=0
    and exists (select 1 from wantiss_import_private.general_draft_shared_variants v where v.draft_id=d.id)
    and not exists (select 1 from wantiss_import_private.general_catalogue_skus other
                    where other.product_id=c.id and other.id<>k.id and other.active)
  for update of k;
  if not found then return; end if;

  update wantiss_import_private.general_catalogue_skus set active=false where id=p_pool;
  insert into wantiss_import_private.general_catalogue_skus
    (id, product_id, name, price_minor, inventory, inventory_pool_id, option_values)
  select gen_random_uuid(),source.product_id,v.name,source.price_minor,0,p_pool,v.option_values
  from wantiss_import_private.general_draft_shared_variants v where v.draft_id=source.draft_id;
end
$$;

create function wantiss_import_private.populate_general_shared_variants_on_publish()
returns trigger language plpgsql set search_path='' as $$
begin
  perform wantiss_import_private.populate_general_shared_variants(new.id);
  return null;
end
$$;

create trigger general_choose_shared_stock_on_publish
after insert on wantiss_import_private.general_catalogue_skus
for each row when (new.inventory_pool_id is null and new.name='Standard')
execute function wantiss_import_private.populate_general_shared_variants_on_publish();

revoke all on function wantiss_import_private.populate_general_shared_variants(uuid),
  wantiss_import_private.populate_general_shared_variants_on_publish() from public,anon,authenticated,service_role;

-- Individual variants require an active SKU. Shared variants also respect the combined cart quantity.
create function wantiss_import_private.general_shared_cart_can_add(p_actor uuid,p_market uuid,p_sku uuid,p_quantity integer)
returns boolean language sql stable set search_path='' as $$
  select coalesce((
    select k.inventory_pool_id is null or (
      p_quantity + coalesce((
        select sum(i.quantity) from wantiss_import_private.general_cart_items i
        join wantiss_import_private.general_catalogue_skus other on other.id=i.sku_id
        where i.user_id=p_actor and i.market_id=p_market and i.sku_id<>p_sku
          and other.active and other.inventory_pool_id=k.inventory_pool_id
      ),0)<=k.stock
    )
    from wantiss_import_private.general_buyer_skus k where k.id=p_sku and k.active
  ),false)
$$;
revoke all on function wantiss_import_private.general_shared_cart_can_add(uuid,uuid,uuid,integer)
from public,anon,authenticated,service_role;


create or replace function wantiss_import_private.catalogue_discover(
 p_market_id uuid,p_business_id uuid,p_offset integer,p_limit integer,p_query text,p_recent boolean,p_start timestamptz,p_end timestamptz
) returns jsonb
language plpgsql stable set search_path='' as $$
begin
 if auth.uid() is null or not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023'; end if;
 if p_query is not null and length(btrim(p_query)) not between 1 and 200 then raise exception 'GENERAL_INVALID_SEARCH' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(z)-'sort_at' order by z.sort_at desc,z.id) from (
 select c.id,c.business_id,b.name merchant_name,c.title,c.description,c.category,c.currency,(select min(k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0)) from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active) price_minor,c.compare_at_minor,c.published_at,
 c.first_published_at>=now()-interval '30 days' is_new,
 case when p_recent then c.first_published_at else c.published_at end sort_at,
 (select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'regular_price_minor',k.price_minor,'option_values',k.option_values,'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id) from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active) skus
 from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id join wantiss_import_private.settings s on s.singleton where (p_business_id is null or c.business_id=p_business_id)
 and (c.market_id=p_market_id or exists (select 1 from wantiss_import_private.general_listing_markets lm
   where lm.draft_id=c.draft_id and lm.market_id=p_market_id))
 and (p_start is null or c.first_published_at>=p_start)
 and (p_end is null or c.first_published_at<p_end)
 and (not p_recent or c.first_published_at>=now()-interval '30 days')
 and (p_query is null or position(lower(btrim(p_query)) in lower(c.title||' '||c.category||' '||b.name))>0)
 and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())
 order by sort_at desc,c.id offset p_offset limit p_limit) z),'[]');
end $$;

create or replace function public.wantiss_general_shop_discover(
 p_market_id uuid,p_business_id uuid,p_query text default null,p_sort text default 'recommended',
 p_filter text default 'all',p_day date default null,p_offset integer default 0
) returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 market_zone text;
 today date;
 result jsonb;
 calendar jsonb;
 listing_count bigint;
begin
 if actor is null or not wantiss_import_private.account_allowed(actor) then
  raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
 end if;
 if p_business_id is null or p_offset is null or p_offset not between 0 and 100000
  or p_sort is null or p_sort not in ('recommended','newest','priceLow','priceHigh')
  or p_filter is null or p_filter not in ('all','deals','new') or length(p_query)>120 then
  raise exception 'GENERAL_INVALID_SHOP_REQUEST' using errcode='22023';
 end if;
 select case m.country_code when 'HT' then 'America/Port-au-Prince' when 'DO' then 'America/Santo_Domingo'
   when 'US' then 'America/New_York' when 'CA' then 'America/Toronto' when 'PH' then 'Asia/Manila' else 'UTC' end
 into market_zone from public.wantiss_shopping_markets m where m.market_id=p_market_id and m.is_listed;
 if not found then raise exception 'GENERAL_MARKET_UNAVAILABLE' using errcode='22023'; end if;
 today:=(now() at time zone market_zone)::date;
 if p_day is not null and p_day not between today-30 and today then
  raise exception 'GENERAL_INVALID_DAY' using errcode='22023';
 end if;

 with visible as materialized (
  select c.*,b.name as merchant_name,s.general_commission_bps
  from wantiss_import_private.general_catalogue c
  join public.businesses b on b.id=c.business_id
  cross join wantiss_import_private.settings s
  where s.singleton and c.business_id=p_business_id and c.status='published'
  and (c.market_id=p_market_id or exists(select 1 from wantiss_import_private.general_listing_markets lm
    where lm.draft_id=c.draft_id and lm.market_id=p_market_id))
  and wantiss_import_private.catalogue_visible(c.id,p_market_id,actor)
 ), day_counts as (
  select (v.first_published_at at time zone market_zone)::date as arrival_date,count(*) as total
  from visible v where p_offset=0 and v.first_published_at>=now()-interval '30 days'
  group by 1
 ), candidates as (
  select v.*,p.price_minor as effective_price_minor,p.skus
  from visible v cross join lateral (
   select min(k.price_minor-d.discount) price_minor,
    jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-d.discount,
      'regular_price_minor',k.price_minor,'option_values',k.option_values,'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id) skus
   from wantiss_import_private.general_buyer_skus k cross join lateral (
    select coalesce((wantiss_import_private.general_price(v.id,k.price_minor,v.general_commission_bps)->>'discount')::bigint,0) discount
   ) d where k.product_id=v.id and k.active
  ) p
  where (nullif(btrim(p_query),'') is null or position(lower(btrim(p_query)) in lower(concat_ws(' ',v.title,v.category,v.merchant_name)))>0)
   and (p_filter<>'deals' or v.compare_at_minor>p.price_minor)
   and (p_filter<>'new' or v.first_published_at>=now()-interval '30 days')
   and (p_day is null or (v.first_published_at at time zone market_zone)::date=p_day
     and v.first_published_at>=now()-interval '30 days')
 ), paginated as (
  select id,business_id,merchant_name,title,description,category,currency,effective_price_minor as price_minor,compare_at_minor,published_at,first_published_at,weight_grams,
   first_published_at>=now()-interval '30 days' is_new,skus
  from candidates
  order by case when p_sort in ('priceLow','priceHigh') then currency end,
   case when p_sort='priceLow' then effective_price_minor end,
   case when p_sort='priceHigh' then effective_price_minor end desc,
   case when p_sort='newest' or p_day is not null then first_published_at else published_at end desc,id
  offset p_offset limit 30
 )
 select coalesce((select jsonb_agg(to_jsonb(p) order by case when p_sort in ('priceLow','priceHigh') then p.currency end,
     case when p_sort='priceLow' then p.price_minor end, case when p_sort='priceHigh' then p.price_minor end desc,
     case when p_sort='newest' or p_day is not null then p.first_published_at else p.published_at end desc,p.id) from paginated p),'[]'::jsonb),
  (select jsonb_agg(jsonb_build_object('day',today-d.n,'count',coalesce(dc.total,0)) order by d.n)
   from generate_series(0,30) d(n) left join day_counts dc on dc.arrival_date=today-d.n where p_offset=0),
  (select count(*) from visible)
 into result,calendar,listing_count;
 return jsonb_build_object('products',result,'days',calendar,'shop_count',listing_count);
end $$;

create or replace function public.wantiss_general_product_cards(p_market_id uuid,p_product_ids uuid[]) returns jsonb
language sql stable security definer set search_path='' as $$
select coalesce(jsonb_agg(to_jsonb(cards) order by array_position(p_product_ids,cards.id)),'[]'::jsonb)
from (
 select c.id,c.business_id,b.name as merchant_name,c.title,c.description,c.category,c.currency,
  c.compare_at_minor,c.published_at,c.first_published_at,c.weight_grams,
  c.first_published_at>=now()-interval '30 days' as is_new,
  (select min((k->>'price_minor')::bigint) from jsonb_array_elements(skus.rows) k) as price_minor,
  skus.rows as skus
 from wantiss_import_private.general_catalogue c
 join public.businesses b on b.id=c.business_id
 join wantiss_import_private.settings s on s.singleton
 cross join lateral (
  select coalesce(jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,
   'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),
   'regular_price_minor',k.price_minor,'option_values',k.option_values,'shared_stock',k.inventory_pool_id is not null,'stock',k.stock,'available',k.stock>0) order by k.id),'[]'::jsonb) rows
  from wantiss_import_private.general_buyer_skus k where k.product_id=c.id and k.active
 ) skus
 where auth.uid() is not null and wantiss_import_private.account_allowed(auth.uid())
  and cardinality(p_product_ids) between 1 and 100 and c.id=any(p_product_ids)
  and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())
) cards;
$$;

create or replace function public.wantiss_general_cart(p_market_id uuid) returns jsonb
language plpgsql security definer stable set search_path='' as $$
begin
 if not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('sku_id',k.id,'product_id',c.id,'business_id',c.business_id,'merchant_name',b.name,'title',c.title,'sku_name',k.name,'quantity',i.quantity,'selected',i.selected,'currency',c.currency,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'checkout_eligible',not c.pilot_only and c.market_id=p_market_id,'available',k.active and k.stock>=i.quantity and wantiss_import_private.general_shared_cart_can_add(auth.uid(),p_market_id,k.id,i.quantity) and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())) order by i.updated_at desc,k.id) from wantiss_import_private.general_cart_items i join wantiss_import_private.general_buyer_skus k on k.id=i.sku_id join wantiss_import_private.general_catalogue c on c.id=k.product_id join public.businesses b on b.id=c.business_id join wantiss_import_private.settings s on s.singleton where i.user_id=auth.uid() and i.market_id=p_market_id
  and ((not c.pilot_only and c.market_id=p_market_id) or wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid()))),'[]');
end $$;

create or replace function public.wantiss_general_cart_set(p_market_id uuid,p_sku_id uuid,p_quantity integer,p_selected boolean) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 if not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 if p_quantity is null or p_quantity not between 0 and 10000 or p_selected is null then raise exception 'GENERAL_INVALID_CART' using errcode='22023';end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 if p_quantity=0 then
  delete from wantiss_import_private.general_cart_items where user_id=auth.uid() and market_id=p_market_id and sku_id=p_sku_id;
 else
  if p_quantity>coalesce((select i.quantity from wantiss_import_private.general_cart_items i
     where i.user_id=auth.uid() and i.market_id=p_market_id and i.sku_id=p_sku_id),0)
     and not wantiss_import_private.general_shared_cart_can_add(auth.uid(),p_market_id,p_sku_id,p_quantity)
     then raise exception 'GENERAL_ITEM_UNAVAILABLE' using errcode='22023';
  end if;
  if not exists(select 1 from wantiss_import_private.general_catalogue_skus k join wantiss_import_private.general_catalogue c on c.id=k.product_id where k.id=p_sku_id and k.active and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid()) and not exists(select 1 from public.business_members m where m.business_id=c.business_id and m.user_id=auth.uid())) then raise exception 'GENERAL_ITEM_UNAVAILABLE' using errcode='22023';end if;
  if not exists(select 1 from wantiss_import_private.general_cart_items where user_id=auth.uid() and market_id=p_market_id and sku_id=p_sku_id) and (select count(*) from wantiss_import_private.general_cart_items where user_id=auth.uid() and market_id=p_market_id)>=100 then raise exception 'GENERAL_CART_LIMIT' using errcode='22023';end if;
  insert into wantiss_import_private.general_cart_items(user_id,market_id,sku_id,quantity,selected) values(auth.uid(),p_market_id,p_sku_id,p_quantity,p_selected)
  on conflict(user_id,market_id,sku_id) do update set quantity=excluded.quantity,selected=excluded.selected,updated_at=now();
 end if;
 return public.wantiss_general_cart(p_market_id);
end $$;

create or replace function public.wantiss_general_cart_change(p_market_id uuid,p_changes jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 change record;
 item wantiss_import_private.general_cart_items%rowtype;
 next_quantity integer;
 next_selected boolean;
begin
 if actor is null or not wantiss_import_private.account_allowed(actor) then
  raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
 end if;
 if p_market_id is null or p_changes is null or jsonb_typeof(p_changes)<>'array' then
  raise exception 'GENERAL_INVALID_CART' using errcode='22023';
 end if;
 if jsonb_array_length(p_changes) not between 1 and 100
  or (select count(distinct x.sku_id) from jsonb_to_recordset(p_changes) x(sku_id uuid))<>jsonb_array_length(p_changes) then
  raise exception 'GENERAL_INVALID_CART' using errcode='22023';
 end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 for change in select * from jsonb_to_recordset(p_changes) x(sku_id uuid,quantity integer,delta integer,selected boolean,expected_quantity integer)
   order by (coalesce(x.quantity,-1)=0) desc,x.sku_id
 loop
  if (change.quantity is not null and change.delta is not null)
   or (change.quantity is null and change.delta is null and change.selected is null)
   or (change.delta is not null and change.delta not between 1 and 10000) then
    raise exception 'GENERAL_INVALID_CART' using errcode='22023';
  end if;
  select * into item from wantiss_import_private.general_cart_items r
   where r.user_id=actor and r.market_id=p_market_id and r.sku_id=change.sku_id;
  if change.expected_quantity is not null and item.quantity is distinct from change.expected_quantity then
   raise exception 'GENERAL_CART_CHANGED' using errcode='40001';
  end if;
  if item.sku_id is null and change.quantity is null and change.delta is null then
   raise exception 'GENERAL_CART_CHANGED' using errcode='40001';
  end if;
  next_quantity:=coalesce(change.quantity,coalesce(item.quantity,0)+coalesce(change.delta,0));
  next_selected:=coalesce(change.selected,item.selected,true);
  if next_quantity>coalesce(item.quantity,0) and not exists (
   select 1 from wantiss_import_private.general_buyer_skus k where k.id=change.sku_id and k.active and k.stock>=next_quantity
  ) then
   raise exception 'GENERAL_ITEM_UNAVAILABLE' using errcode='22023';
  end if;
  perform public.wantiss_general_cart_set(p_market_id,change.sku_id,next_quantity,next_selected);
 end loop;
 return public.wantiss_general_cart(p_market_id);
end $$;

create or replace function public.wantiss_general_get_draft(p_business_id uuid,p_draft_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 return wantiss_import_private.draft_view(d)||jsonb_build_object(
 'latest_refresh',(select jsonb_build_object('source_facts',source_facts,'fetched_at',fetched_at) from wantiss_import_private.general_refresh_results where draft_id=d.id order by fetched_at desc,job_id desc limit 1),'publication_enabled',wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,auth.uid()),
 'merchant_direct_publication',wantiss_import_private.catalogue_pilot_can_publish_directly(p_business_id,d.market_id,auth.uid()),
 'photo_upload_enabled',wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,auth.uid())
   or (d.platform is null and d.market_id is not null and wantiss_import_private.merchant_manager_allowed(auth.uid(),p_business_id)),
 'product_id',(select id from wantiss_import_private.general_catalogue where draft_id=d.id),'published_skus',coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'stock',coalesce(pool.inventory,k.inventory),'active',k.active,'inventory_pool_id',k.inventory_pool_id)) from wantiss_import_private.general_catalogue_skus k left join wantiss_import_private.general_catalogue_skus pool on pool.product_id=k.product_id and pool.id=k.inventory_pool_id join wantiss_import_private.general_catalogue c on c.id=k.product_id where c.draft_id=d.id and k.active),'[]'),
 'review_reason',(select reason from wantiss_import_private.general_reviews where draft_id=d.id order by created_at desc,id desc limit 1));
end $$;

-- Update a shared quantity once, retaining the same total for a subsequent draft revision.
create or replace function public.wantiss_general_update_inventory(p_product uuid,p_sku uuid,p_inventory integer)
returns void language plpgsql security definer set search_path='' as $$
declare
  product wantiss_import_private.general_catalogue%rowtype;
  pool_id uuid;
begin
  perform 1 from wantiss_import_private.settings where singleton for update;
  select * into product from wantiss_import_private.general_catalogue where id=p_product for update;
  if not found or not wantiss_import_private.general_member(product.business_id,auth.uid()) then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
  select inventory_pool_id into pool_id from wantiss_import_private.general_catalogue_skus
  where id=p_sku and product_id=p_product and active;
  if not found or (pool_id is not null and not product.pilot_only) then
    raise exception 'GENERAL_INVALID_INVENTORY' using errcode='22023';
  end if;
  update wantiss_import_private.general_catalogue_skus
  set inventory=p_inventory
  where id=coalesce(pool_id,p_sku) and product_id=p_product and inventory_pool_id is null
    and p_inventory between reserved and 100000000;
  if not found then raise exception 'GENERAL_INVALID_INVENTORY' using errcode='22023'; end if;
  if pool_id is not null then
    update wantiss_import_private.general_drafts set stock=p_inventory,revision=revision+1,updated_at=now()
    where id=product.draft_id and stock is distinct from p_inventory;
  end if;
end
$$;
