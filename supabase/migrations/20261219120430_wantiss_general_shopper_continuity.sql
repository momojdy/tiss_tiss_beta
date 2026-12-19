-- Shopper-only additive contracts. No publication, checkout, settlement, or payment settings changed.
create table wantiss_import_private.general_shopper_history (
 buyer_id uuid not null references public.profiles(id) on delete cascade,
 market_id uuid not null references public.wantiss_shopping_markets(market_id) on delete cascade,
 kind text not null check(kind in ('products','shops','channels','live','articles','videos')),
 entry_id text not null check(length(entry_id) between 1 and 100),
 viewed_at timestamptz, changed_at timestamptz not null, deleted boolean not null default false,
 primary key(buyer_id,market_id,kind,entry_id)
);
create table wantiss_import_private.general_shopper_history_clears (
 buyer_id uuid not null references public.profiles(id) on delete cascade,
 market_id uuid not null references public.wantiss_shopping_markets(market_id) on delete cascade,
 kind text not null check(kind in ('products','shops','channels','live','articles','videos')),
 cleared_at timestamptz not null, primary key(buyer_id,market_id,kind)
);
create table wantiss_import_private.general_hidden_products (
 buyer_id uuid not null references public.profiles(id) on delete cascade,
 market_id uuid not null references public.wantiss_shopping_markets(market_id) on delete cascade,
 product_id uuid not null references wantiss_import_private.general_catalogue(id) on delete cascade,
 created_at timestamptz not null default now(), primary key(buyer_id,market_id,product_id)
);
create table wantiss_import_private.general_product_watches (
 buyer_id uuid not null references public.profiles(id) on delete cascade,
 market_id uuid not null references public.wantiss_shopping_markets(market_id) on delete cascade,
 sku_id uuid not null references wantiss_import_private.general_catalogue_skus(id) on delete cascade,
 price_drop boolean not null default false, restock boolean not null default false, promotion boolean not null default false,
 last_price bigint not null, last_currency text not null, last_available boolean not null,
 last_promotion uuid, next_check timestamptz not null default now(),
 primary key(buyer_id,market_id,sku_id), check(price_drop or restock or promotion)
);
create index general_product_watches_due on wantiss_import_private.general_product_watches(next_check);
create table wantiss_import_private.general_price_observations (
 sku_id uuid not null references wantiss_import_private.general_catalogue_skus(id) on delete cascade,
 observed_at timestamptz not null default now(), currency text not null, price_minor bigint not null check(price_minor>=0),
 primary key(sku_id,observed_at)
);
alter table wantiss_import_private.general_shopper_history enable row level security;
alter table wantiss_import_private.general_shopper_history_clears enable row level security;
alter table wantiss_import_private.general_hidden_products enable row level security;
alter table wantiss_import_private.general_product_watches enable row level security;
alter table wantiss_import_private.general_price_observations enable row level security;
revoke all on wantiss_import_private.general_shopper_history,wantiss_import_private.general_shopper_history_clears,wantiss_import_private.general_hidden_products,wantiss_import_private.general_product_watches,wantiss_import_private.general_price_observations from public,anon,authenticated,service_role;

create function wantiss_import_private.shopper_market(p_market uuid) returns uuid
language plpgsql stable set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor();
begin
 if not exists(select 1 from public.wantiss_shopping_markets m where m.market_id=p_market and m.is_listed) then raise exception 'GENERAL_MARKET_UNAVAILABLE' using errcode='42501'; end if;
 return u;
end $$;
revoke all on function wantiss_import_private.shopper_market(uuid) from public,anon,authenticated,service_role;

-- Identities are personal history only; clients re-resolve visible content with existing catalogue/feature authorization.
-- Per-item tombstones and clear watermarks prevent old/offline devices from resurrecting deleted history.
create function public.wantiss_general_sync_footprints(p_market_id uuid,p_owner_id uuid,p_ops jsonb default '[]') returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.shopper_market(p_market_id); x record; stamp timestamptz; viewed timestamptz; cleared timestamptz;
begin
 if u is distinct from p_owner_id then raise exception 'GENERAL_ACCOUNT_CHANGED' using errcode='42501'; end if;
 if jsonb_typeof(p_ops) is distinct from 'array' or jsonb_array_length(p_ops)>100 then raise exception 'GENERAL_INVALID_HISTORY'; end if;
 perform pg_advisory_xact_lock(hashtextextended('general-history:'||u::text||':'||p_market_id::text,0));
 for x in select * from jsonb_to_recordset(p_ops) as z(op text,kind text,id text,at bigint,"viewedAt" bigint)
 loop
  if x.kind is null or x.kind not in ('products','shops','channels','live','articles','videos') or x.op is null or x.op not in ('record','delete','clear','import') or x.at is null or x.at<0 or x.at>4102444800000 then raise exception 'GENERAL_INVALID_HISTORY'; end if;
  stamp:=least(to_timestamp(x.at/1000.0),clock_timestamp());
  if x.op<>'clear' and (x.id is null or length(x.id) not between 1 and 100 or x.id ~ '[[:cntrl:]]') then raise exception 'GENERAL_INVALID_HISTORY'; end if;
  select c.cleared_at into cleared from wantiss_import_private.general_shopper_history_clears c where c.buyer_id=u and c.market_id=p_market_id and c.kind=x.kind;
  if x.op='clear' then
   insert into wantiss_import_private.general_shopper_history_clears(buyer_id,market_id,kind,cleared_at) values(u,p_market_id,x.kind,stamp)
   on conflict(buyer_id,market_id,kind) do update set cleared_at=greatest(general_shopper_history_clears.cleared_at,excluded.cleared_at);
   delete from wantiss_import_private.general_shopper_history h where h.buyer_id=u and h.market_id=p_market_id and h.kind=x.kind and h.changed_at<=stamp;
  elsif x.op='import' then
   if cleared is not null then continue; end if;
   viewed:=case when x."viewedAt" between 1 and 4102444800000 then least(to_timestamp(x."viewedAt"/1000.0),stamp) else null end;
   insert into wantiss_import_private.general_shopper_history(buyer_id,market_id,kind,entry_id,viewed_at,changed_at,deleted)
   values(u,p_market_id,x.kind,x.id,viewed,coalesce(viewed,'1970-01-01'::timestamptz),false) on conflict do nothing;
  elsif cleared is null or stamp>cleared then
   insert into wantiss_import_private.general_shopper_history(buyer_id,market_id,kind,entry_id,viewed_at,changed_at,deleted)
   values(u,p_market_id,x.kind,x.id,case when x.op='record' then stamp else null end,stamp,x.op='delete')
   on conflict(buyer_id,market_id,kind,entry_id) do update set viewed_at=excluded.viewed_at,changed_at=excluded.changed_at,deleted=excluded.deleted
   where general_shopper_history.changed_at<=excluded.changed_at;
  end if;
 end loop;
 -- Keep a bounded current history; tombstones suppress stale imports (until a kind is cleared).
 delete from wantiss_import_private.general_shopper_history h using (
   select kind,entry_id,row_number() over(partition by kind order by viewed_at desc nulls last,changed_at desc,entry_id) as rn
   from wantiss_import_private.general_shopper_history where buyer_id=u and market_id=p_market_id and not deleted
 ) q where h.buyer_id=u and h.market_id=p_market_id and h.kind=q.kind and h.entry_id=q.entry_id and q.rn>100;
 if (select count(*) from wantiss_import_private.general_shopper_history where buyer_id=u and market_id=p_market_id)>6000 then raise exception 'GENERAL_HISTORY_LIMIT'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('kind',h.kind,'id',h.entry_id,'viewedAt',case when h.viewed_at is null then null else floor(extract(epoch from h.viewed_at)*1000)::bigint end) order by h.viewed_at desc nulls last,h.changed_at desc,h.entry_id) from wantiss_import_private.general_shopper_history h where h.buyer_id=u and h.market_id=p_market_id and not h.deleted),'[]');
end $$;
revoke all on function public.wantiss_general_sync_footprints(uuid,uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_sync_footprints(uuid,uuid,jsonb) to authenticated;

create function public.wantiss_general_hidden(p_market_id uuid,p_product_id uuid default null,p_hidden boolean default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.shopper_market(p_market_id);
begin
 if p_product_id is not null then
  if p_hidden is null then raise exception 'GENERAL_INVALID_PREFERENCE'; end if;
  perform pg_advisory_xact_lock(hashtextextended('general-hidden:'||u::text||':'||p_market_id::text,0));
  if p_hidden then
   perform wantiss_import_private.general_engagement_visible(u,p_market_id,p_product_id);
   if (select count(*) from wantiss_import_private.general_hidden_products where buyer_id=u and market_id=p_market_id)>=1000 then raise exception 'GENERAL_HIDDEN_LIMIT'; end if;
   insert into wantiss_import_private.general_hidden_products(buyer_id,market_id,product_id) values(u,p_market_id,p_product_id) on conflict do nothing;
  else delete from wantiss_import_private.general_hidden_products where buyer_id=u and market_id=p_market_id and product_id=p_product_id;
  end if;
 end if;
 return coalesce((select jsonb_agg(h.product_id order by h.created_at desc) from wantiss_import_private.general_hidden_products h where h.buyer_id=u and h.market_id=p_market_id),'[]');
end $$;
revoke all on function public.wantiss_general_hidden(uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_hidden(uuid,uuid,boolean) to authenticated;

create function public.wantiss_general_collection_manage(p_market_id uuid,p_name text,p_new_name text default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.shopper_market(p_market_id); old_name text:=btrim(p_name); new_name text:=btrim(p_new_name);
begin
 if old_name is null or length(old_name) not between 1 and 40 or (new_name is not null and length(new_name) not between 1 and 40) then raise exception 'GENERAL_INVALID_COLLECTION'; end if;
 perform pg_advisory_xact_lock(hashtextextended('general-prefs:'||u::text||':'||p_market_id::text,0));
 update wantiss_import_private.general_saved_products s set collections=case when new_name is null then
   array(select v from unnest(s.collections) v where lower(v)<>lower(old_name))
   else array_prepend(new_name,array(select v from unnest(s.collections) v where lower(v) not in (lower(old_name),lower(new_name)))) end
 where s.buyer_id=u and s.market_id=p_market_id and exists(select 1 from unnest(s.collections) v where lower(v)=lower(old_name));
 return public.wantiss_general_preferences(p_market_id);
end $$;
revoke all on function public.wantiss_general_collection_manage(uuid,text,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_collection_manage(uuid,text,text) to authenticated;

-- Strict matches only: same verified supplier snapshot, supplier item and exact unique source SKU.
-- Manual/unmapped products never become 'identical' based on title or photo similarity.
create function public.wantiss_general_compare_offers(p_market_id uuid,p_product_id uuid,p_sku_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.shopper_market(p_market_id);
begin
 perform wantiss_import_private.general_engagement_visible(u,p_market_id,p_product_id);
 return coalesce((
 with source as (
  select c.id,c.business_id,c.currency,s.platform,s.source_product_id,k.id sku_id,x.v->>'source_sku_id' source_sku
  from wantiss_import_private.general_catalogue c join wantiss_import_private.general_drafts d on d.id=c.draft_id
  join wantiss_import_private.source_snapshots s on s.id=d.snapshot_id and s.platform=d.platform and s.source_product_id=d.source_product_id
  join wantiss_import_private.general_buyer_skus k on k.product_id=c.id and k.id=p_sku_id and k.active
  cross join lateral (select v from jsonb_array_elements(d.sku_rows) v where v->>'name'=k.name and nullif(v->>'source_sku_id','') is not null and (select count(*) from jsonb_array_elements(d.sku_rows) w where w->>'name'=k.name)=1) x
  where c.id=p_product_id and exists(select 1 from jsonb_array_elements(coalesce(d.source_facts->'skus','[]')) v where v->>'source_sku_id'=x.v->>'source_sku_id')
 ), matches as (
  select c.id product_id,k.id sku_id,k.name sku_name,c.currency,b.name merchant_name,k.stock,
   k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,p.general_commission_bps)->>'discount')::bigint,0) price_minor
  from source a join wantiss_import_private.source_snapshots s on s.platform=a.platform and s.source_product_id=a.source_product_id
  join wantiss_import_private.general_drafts d on d.snapshot_id=s.id and d.platform=s.platform and d.source_product_id=s.source_product_id
  join wantiss_import_private.general_catalogue c on c.draft_id=d.id and c.currency=a.currency and c.business_id<>a.business_id
  join public.businesses b on b.id=c.business_id join wantiss_import_private.settings p on p.singleton
  join wantiss_import_private.general_buyer_skus k on k.product_id=c.id and k.active
  where wantiss_import_private.catalogue_visible(c.id,p_market_id,u)
  and (select count(*) from jsonb_array_elements(d.sku_rows) v where v->>'name'=k.name)=1
  and exists(select 1 from jsonb_array_elements(d.sku_rows) v where v->>'name'=k.name and v->>'source_sku_id'=a.source_sku)
  and exists(select 1 from jsonb_array_elements(coalesce(d.source_facts->'skus','[]')) v where v->>'source_sku_id'=a.source_sku)
  order by price_minor,c.id,k.id limit 50
 ) select jsonb_agg(to_jsonb(m) order by m.price_minor,m.product_id,m.sku_id) from matches m
 ),'[]');
end $$;
revoke all on function public.wantiss_general_compare_offers(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_compare_offers(uuid,uuid,uuid) to authenticated;

-- Canonical promotion engine and exact SKU availability, never a compare-at price masquerading as history.
create function wantiss_import_private.shopper_price(p_sku uuid) returns table(product_id uuid,title text,currency text,price_minor bigint,available boolean,promotion_id uuid)
language sql stable set search_path='' as $$
 select c.id,c.title,c.currency,k.price_minor-coalesce((discount.value->>'discount')::bigint,0),k.active and k.stock>0,(discount.value->>'id')::uuid
 from wantiss_import_private.general_buyer_skus k join wantiss_import_private.general_catalogue c on c.id=k.product_id
 join wantiss_import_private.settings cfg on cfg.singleton
 cross join lateral (select wantiss_import_private.general_price(c.id,k.price_minor,cfg.general_commission_bps) as value) discount
 where k.id=p_sku
$$;
revoke all on function wantiss_import_private.shopper_price(uuid) from public,anon,authenticated,service_role;

create function wantiss_import_private.shopper_observe_price(p_sku uuid,p_currency text,p_price bigint) returns void
language plpgsql set search_path='' as $$
begin
 perform pg_advisory_xact_lock(hashtextextended('general-price:'||p_sku::text,0));
 if not exists(select 1 from (select currency,price_minor from wantiss_import_private.general_price_observations where sku_id=p_sku order by observed_at desc limit 1) last where last.currency=p_currency and last.price_minor=p_price) then
  insert into wantiss_import_private.general_price_observations(sku_id,observed_at,currency,price_minor) values(p_sku,clock_timestamp(),p_currency,p_price) on conflict do nothing;
 end if;
end $$;
revoke all on function wantiss_import_private.shopper_observe_price(uuid,text,bigint) from public,anon,authenticated,service_role;

create function public.wantiss_general_watch(p_market_id uuid,p_sku_id uuid,p_price_drop boolean default null,p_restock boolean default null,p_promotion boolean default null) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.shopper_market(p_market_id); current_price record; watch record;
begin
 select * into current_price from wantiss_import_private.shopper_price(p_sku_id);
 if not found then raise exception 'GENERAL_ITEM_UNAVAILABLE'; end if;
 perform wantiss_import_private.general_engagement_visible(u,p_market_id,current_price.product_id);
 if p_price_drop is not null or p_restock is not null or p_promotion is not null then
  if p_price_drop is null or p_restock is null or p_promotion is null then raise exception 'GENERAL_INVALID_WATCH'; end if;
  perform pg_advisory_xact_lock(hashtextextended('general-watch:'||u::text||':'||p_market_id::text,0));
  if p_price_drop or p_restock or p_promotion then
   if not exists(select 1 from wantiss_import_private.general_product_watches w where w.buyer_id=u and w.market_id=p_market_id and w.sku_id=p_sku_id)
      and (select count(*) from wantiss_import_private.general_product_watches where buyer_id=u and market_id=p_market_id)>=100 then raise exception 'GENERAL_WATCH_LIMIT'; end if;
   insert into wantiss_import_private.general_product_watches(buyer_id,market_id,sku_id,price_drop,restock,promotion,last_price,last_currency,last_available,last_promotion,next_check)
   values(u,p_market_id,p_sku_id,p_price_drop,p_restock,p_promotion,current_price.price_minor,current_price.currency,current_price.available,current_price.promotion_id,now()+interval '5 minutes')
   on conflict(buyer_id,market_id,sku_id) do update set price_drop=excluded.price_drop,restock=excluded.restock,promotion=excluded.promotion,last_price=excluded.last_price,last_currency=excluded.last_currency,last_available=excluded.last_available,last_promotion=excluded.last_promotion,next_check=excluded.next_check;
   perform wantiss_import_private.shopper_observe_price(p_sku_id,current_price.currency,current_price.price_minor);
  else delete from wantiss_import_private.general_product_watches where buyer_id=u and market_id=p_market_id and sku_id=p_sku_id; end if;
 end if;
 select w.price_drop,w.restock,w.promotion into watch from wantiss_import_private.general_product_watches w where w.buyer_id=u and w.market_id=p_market_id and w.sku_id=p_sku_id;
 return jsonb_build_object('price_drop',coalesce(watch.price_drop,false),'restock',coalesce(watch.restock,false),'promotion',coalesce(watch.promotion,false),
  'history',coalesce((select jsonb_agg(to_jsonb(h) order by h.observed_at desc) from (select observed_at,currency,price_minor from wantiss_import_private.general_price_observations where sku_id=p_sku_id order by observed_at desc limit 60) h),'[]'));
end $$;
revoke all on function public.wantiss_general_watch(uuid,uuid,boolean,boolean,boolean) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_watch(uuid,uuid,boolean,boolean,boolean) to authenticated;

-- Shop-wide opt-in extends existing follow relationships instead of creating another follow system.
alter table wantiss_import_private.general_followed_shops add column promotion_alerts boolean not null default false,
 add column last_alert_promotion uuid, add column next_alert_check timestamptz;
create index general_followed_shops_alert_due on wantiss_import_private.general_followed_shops(next_alert_check) where promotion_alerts;
create function wantiss_import_private.shopper_shop_promotion(p_actor uuid,p_market uuid,p_shop uuid)
returns table(promotion_id uuid,product_id uuid,title text)
language sql stable set search_path='' as $$
 select pr.id,c.id,c.title from wantiss_import_private.general_product_promotions pr
 join wantiss_import_private.general_catalogue c on c.id=pr.product_id
 where c.business_id=p_shop and pr.enabled and pr.starts_at<=now() and pr.ends_at>now()
 and wantiss_import_private.catalogue_visible(c.id,p_market,p_actor)
 and exists(select 1 from wantiss_import_private.general_buyer_skus k cross join lateral wantiss_import_private.shopper_price(k.id) sp
   where k.product_id=c.id and k.active and k.stock>0 and sp.promotion_id=pr.id)
 order by pr.starts_at desc,pr.id limit 1
$$;
revoke all on function wantiss_import_private.shopper_shop_promotion(uuid,uuid,uuid) from public,anon,authenticated,service_role;
create function public.wantiss_general_shop_alert(p_market_id uuid,p_business_id uuid,p_enabled boolean default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.shopper_market(p_market_id); current_id uuid;
begin
 if p_enabled is not null then
  if not exists(select 1 from wantiss_import_private.general_followed_shops s where s.buyer_id=u and s.market_id=p_market_id and s.business_id=p_business_id) then raise exception 'GENERAL_FOLLOW_REQUIRED';end if;
  if p_enabled then
   if not exists(select 1 from wantiss_import_private.general_catalogue c where c.business_id=p_business_id and wantiss_import_private.catalogue_visible(c.id,p_market_id,u)) then raise exception 'GENERAL_SHOP_UNAVAILABLE';end if;
   select promotion_id into current_id from wantiss_import_private.shopper_shop_promotion(u,p_market_id,p_business_id);
  end if;
  update wantiss_import_private.general_followed_shops set promotion_alerts=p_enabled,last_alert_promotion=current_id,next_alert_check=case when p_enabled then now()+interval '10 minutes' end
    where buyer_id=u and market_id=p_market_id and business_id=p_business_id;
 end if;
 return coalesce((select promotion_alerts from wantiss_import_private.general_followed_shops where buyer_id=u and market_id=p_market_id and business_id=p_business_id),false);
end $$;
revoke all on function public.wantiss_general_shop_alert(uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_shop_alert(uuid,uuid,boolean) to authenticated;
create function wantiss_import_private.run_general_shop_alerts() returns integer
language plpgsql security definer set search_path='' as $$
declare f record; pr record; sent integer:=0;
begin
 for f in select * from wantiss_import_private.general_followed_shops where promotion_alerts and next_alert_check<=now() order by next_alert_check limit 50 for update skip locked loop
  if not wantiss_import_private.account_allowed(f.buyer_id) then
   update wantiss_import_private.general_followed_shops set next_alert_check=now()+interval '1 hour' where buyer_id=f.buyer_id and market_id=f.market_id and business_id=f.business_id;
   continue;
  end if;
  select * into pr from wantiss_import_private.shopper_shop_promotion(f.buyer_id,f.market_id,f.business_id);
  if pr.promotion_id is not null and pr.promotion_id is distinct from f.last_alert_promotion then
   insert into public.notifications(user_id,title,body,read,feature_name,notification_type,destination,metadata)
   values(f.buyer_id,'New promotion from a shop you follow',left(pr.title,180),false,'General','general_promotion','general/product',jsonb_build_object('product_id',pr.product_id,'market_id',f.market_id,'promotion_id',pr.promotion_id));
   sent:=sent+1;
  end if;
  update wantiss_import_private.general_followed_shops set last_alert_promotion=pr.promotion_id,next_alert_check=now()+interval '15 minutes'
   where buyer_id=f.buyer_id and market_id=f.market_id and business_id=f.business_id;
 end loop;
 return sent;
end $$;
revoke all on function wantiss_import_private.run_general_shop_alerts() from public,anon,authenticated,service_role;

-- Scheduled, bounded worker. Notification and transition baseline commit together.
-- No RPC execute grant to clients, no payment functions, no product mutations.
create function wantiss_import_private.run_general_shopper_watches() returns integer
language plpgsql security definer set search_path='' as $$
declare w record; p record; sent integer:=0; event text; permits boolean;
begin
 for w in select * from wantiss_import_private.general_product_watches where next_check<=now() order by next_check limit 200 for update skip locked loop
  select * into p from wantiss_import_private.shopper_price(w.sku_id);
  permits:=found and wantiss_import_private.account_allowed(w.buyer_id) and wantiss_import_private.catalogue_visible(p.product_id,w.market_id,w.buyer_id);
  if not coalesce(permits,false) then
   update wantiss_import_private.general_product_watches set next_check=now()+interval '1 hour' where buyer_id=w.buyer_id and market_id=w.market_id and sku_id=w.sku_id;
   continue;
  end if;
  perform wantiss_import_private.shopper_observe_price(w.sku_id,p.currency,p.price_minor);
  foreach event in array array[
   case when w.price_drop and w.last_currency=p.currency and p.price_minor<w.last_price then 'general_price_drop' end,
   case when w.restock and not w.last_available and p.available then 'general_restock' end,
   case when w.promotion and p.promotion_id is not null and p.promotion_id is distinct from w.last_promotion then 'general_promotion' end
  ] loop
   if event is null then continue; end if;
   insert into public.notifications(user_id,title,body,read,feature_name,notification_type,destination,metadata)
   values(w.buyer_id,case event when 'general_price_drop' then 'Price dropped' when 'general_restock' then 'Back in stock' else 'New promotion' end,
    left(p.title,180),false,'General',event,'general/product',
    jsonb_build_object('product_id',p.product_id,'sku_id',w.sku_id,'market_id',w.market_id,'currency',p.currency,'price_minor',p.price_minor));
   sent:=sent+1;
  end loop;
  update wantiss_import_private.general_product_watches set last_price=p.price_minor,last_currency=p.currency,last_available=p.available,last_promotion=p.promotion_id,next_check=now()+interval '10 minutes' where buyer_id=w.buyer_id and market_id=w.market_id and sku_id=w.sku_id;
 end loop;
 return sent+wantiss_import_private.run_general_shop_alerts();
end $$;
revoke all on function wantiss_import_private.run_general_shopper_watches() from public,anon,authenticated,service_role;
select cron.schedule('wantiss-general-shopper-watches','*/5 * * * *','select wantiss_import_private.run_general_shopper_watches()');

-- Atomic transfer of exact saved SKUs. The caller supplies the cart quantities it observed.
-- Identical retries return the canonical already-applied cart instead of doubling quantities.
create function public.wantiss_general_saved_cart_add(p_market_id uuid,p_items jsonb) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.shopper_market(p_market_id); r record; actual integer; changes jsonb:='[]'; all_expected boolean:=true; all_target boolean:=true;
begin
 if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(p_items) not between 1 and 100 then raise exception 'GENERAL_INVALID_CART'; end if;
 if (select count(distinct x.sku_id) from jsonb_to_recordset(p_items) x(sku_id uuid))<>jsonb_array_length(p_items) then raise exception 'GENERAL_INVALID_CART'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 for r in select * from jsonb_to_recordset(p_items) x(sku_id uuid,expected_quantity integer,quantity integer) order by sku_id loop
  if r.sku_id is null or r.expected_quantity is null or r.expected_quantity<0 or r.quantity is null or r.quantity<=r.expected_quantity or r.quantity>10000 then raise exception 'GENERAL_INVALID_CART'; end if;
  if not exists(select 1 from wantiss_import_private.general_catalogue_skus k join wantiss_import_private.general_saved_products s on s.product_id=k.product_id where k.id=r.sku_id and s.buyer_id=u and s.market_id=p_market_id) then raise exception 'GENERAL_SAVED_REQUIRED'; end if;
  select coalesce((select quantity from wantiss_import_private.general_cart_items where user_id=u and market_id=p_market_id and sku_id=r.sku_id),0) into actual;
  all_expected:=all_expected and actual=r.expected_quantity;all_target:=all_target and actual=r.quantity;
  changes:=changes||jsonb_build_array(jsonb_build_object('sku_id',r.sku_id,'quantity',r.quantity,'selected',true));
 end loop;
 if all_target then return public.wantiss_general_cart(p_market_id); end if;
 if not all_expected then raise exception 'GENERAL_CART_CHANGED' using errcode='40001'; end if;
 return public.wantiss_general_cart_change(p_market_id,changes);
end $$;
revoke all on function public.wantiss_general_saved_cart_add(uuid,jsonb) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_saved_cart_add(uuid,jsonb) to authenticated;
