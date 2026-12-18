-- USD Wallet-only group checkout. Independent release gate and expiry-worker orchestration.
-- Existing normal checkout, orders, settlement and refund functions are reused, not rewritten.
create table wantiss_import_private.general_group_campaigns(
 id uuid primary key default gen_random_uuid(),
 product_id uuid not null,
 sku_id uuid not null,
 market_id uuid not null references public.wantiss_shopping_markets(market_id),
 group_price_minor bigint not null check(group_price_minor>0),
 minimum_buyers integer not null check(minimum_buyers between 2 and 10000),
 group_duration_minutes integer not null check(group_duration_minutes between 1 and 10080),
 campaign_ends_at timestamptz not null check(isfinite(campaign_ends_at)),
 planned_units integer not null check(planned_units between minimum_buyers and 1000000),
 created_by uuid not null references auth.users(id),
 active boolean not null default false,
 created_at timestamptz not null default now(),
 foreign key(product_id,sku_id) references wantiss_import_private.general_catalogue_skus(product_id,id)
);
create unique index general_group_one_active_campaign on wantiss_import_private.general_group_campaigns(product_id,sku_id,market_id) where active;
create table wantiss_import_private.general_group_sessions(
 id uuid primary key default gen_random_uuid(),
 campaign_id uuid not null references wantiss_import_private.general_group_campaigns(id),
 deadline timestamptz not null,
 state text not null default 'forming' check(state in ('forming','completed','expired','cancelled')),
 created_at timestamptz not null default now(),
 completed_at timestamptz,
 check((state='forming')=(completed_at is null))
);
create index general_group_expiry on wantiss_import_private.general_group_sessions(deadline,id) where state='forming';
create index general_group_sessions_campaign on wantiss_import_private.general_group_sessions(campaign_id,state,deadline);
create table wantiss_import_private.general_group_members(
 id uuid primary key default gen_random_uuid(),
 session_id uuid not null references wantiss_import_private.general_group_sessions(id),
 buyer_id uuid not null references auth.users(id),
 operation_key uuid not null,
 quote jsonb not null check(jsonb_typeof(quote)='object'),
 address_snapshot jsonb not null check(jsonb_typeof(address_snapshot)='object'),
 total_minor bigint not null check(total_minor>0),
 payment_ref uuid not null references public.wallet_transactions(id),
 refund_ref uuid references public.wallet_transactions(id),
 order_id uuid unique references wantiss_import_private.general_orders(id),
 state text not null default 'held' check(state in ('held','ordered','refunded')),
 created_at timestamptz not null default now(),
 unique(session_id,buyer_id),
 unique(buyer_id,operation_key),
 unique(payment_ref),
 unique(refund_ref),
 check((state='ordered')=(order_id is not null)),
 check((state='refunded')=(refund_ref is not null))
);
create index general_group_members_session on wantiss_import_private.general_group_members(session_id,state);
alter table wantiss_import_private.general_group_campaigns enable row level security;
alter table wantiss_import_private.general_group_sessions enable row level security;
alter table wantiss_import_private.general_group_members enable row level security;
revoke all on wantiss_import_private.general_group_campaigns,wantiss_import_private.general_group_sessions,wantiss_import_private.general_group_members from public,anon,authenticated,service_role;
-- Explicit independent release gate. Never activate merely by saving a campaign.
alter table wantiss_import_private.settings add column general_group_checkout_enabled boolean not null default false;
create unique index wallet_general_group_effect_once on public.wallet_transactions(activity_type,reference_id)
 where activity_type in ('general_group_hold','general_group_release') and reference_id is not null;
create function wantiss_import_private.general_group_wallet_effect(p_user uuid,p_amount_minor bigint,p_kind text,p_reference uuid) returns uuid
language plpgsql set search_path='' as $$
declare result uuid; existing public.wallet_transactions%rowtype; amount_units numeric:=p_amount_minor::numeric/100; direction text;
begin
 if p_user is null or p_reference is null or p_amount_minor is null or p_amount_minor not between 1 and 10000000000 or p_kind is null or p_kind not in ('general_group_hold','general_group_release') then raise exception 'GENERAL_INVALID_GROUP_WALLET_EFFECT';end if;
 direction:=case when p_kind='general_group_hold' then 'debit' else 'credit' end;
 perform pg_advisory_xact_lock(hashtextextended(p_kind||':'||p_reference::text,0));
 select * into existing from public.wallet_transactions where activity_type=p_kind and reference_id=p_reference::text;
 if found then
  if (existing.user_id,existing.wallet_amount,existing.direction) is distinct from (p_user,amount_units,direction) then raise exception 'GENERAL_GROUP_WALLET_REPLAY_CONFLICT';end if;
  return existing.id;
 end if;
 if direction='debit' then
  perform private.lock_wallet_account_access(p_user);
  if private.wallet_account_access(p_user)<>'active' then raise exception 'GENERAL_WALLET_NOT_ACTIVE' using errcode='42501';end if;
  update public.wallets set balance=balance-amount_units,updated_at=now() where user_id=p_user and balance::text not in ('NaN','Infinity','-Infinity') and balance>=amount_units;
  if not found then raise exception 'GENERAL_INSUFFICIENT_WALLET';end if;
 else
  update public.wallets set balance=balance+amount_units,updated_at=now() where user_id=p_user and balance::text not in ('NaN','Infinity','-Infinity');
  if not found then raise exception 'GENERAL_WALLET_NOT_FOUND';end if;
 end if;
 insert into public.wallet_transactions(user_id,amount,wallet_amount,wallet_currency,status,description,feature_name,activity_type,direction,reference_id,metadata)
 values(p_user,amount_units,amount_units,'USD','completed',case when direction='debit' then 'General group purchase commitment' else 'General group commitment released' end,'General',p_kind,direction,p_reference::text,jsonb_build_object('member_id',p_reference)) returning id into result;
 return result;
end $$;
revoke all on function wantiss_import_private.general_group_wallet_effect(uuid,bigint,text,uuid) from public,anon,authenticated,service_role;

-- The quote preserves the existing shipping/tax and self-purchase checks, and substitutes
-- the immutable merchant-funded group price for the ordinary automatic promotion.
create function wantiss_import_private.general_group_quote(p_campaign uuid,p_method text,p_address_id uuid) returns jsonb
language plpgsql stable set search_path='' as $$
declare c wantiss_import_private.general_group_campaigns%rowtype; p wantiss_import_private.general_market_order_policy%rowtype; q jsonb; k jsonb; b uuid; gross bigint; tax bigint; discount bigint; amount bigint;
begin
 select * into c from wantiss_import_private.general_group_campaigns where id=p_campaign and active and campaign_ends_at>now();
 if not found then raise exception 'GENERAL_GROUP_UNAVAILABLE';end if;
 select business_id into b from wantiss_import_private.general_catalogue where id=c.product_id and currency='USD';
 if b is null then raise exception 'GENERAL_GROUP_USD_REQUIRED';end if;
 q:=wantiss_import_private.general_child_quote(c.market_id,b,jsonb_build_array(jsonb_build_object('sku_id',c.sku_id,'quantity',1)),p_method,p_address_id);
 if q->>'currency'<>'USD' or (q->>'subtotal_minor')::bigint<=c.group_price_minor then raise exception 'GENERAL_GROUP_PRICE_UNAVAILABLE';end if;
 select * into p from wantiss_import_private.general_market_order_policy where market_id=c.market_id and checkout_ready;
 if not found then raise exception 'GENERAL_CHECKOUT_DISABLED';end if;
 k:=q->'items'->0;
 discount:=(k->>'regular_unit_price_minor')::bigint-c.group_price_minor;
 if discount<=0 then raise exception 'GENERAL_GROUP_PRICE_UNAVAILABLE';end if;
 gross:=round(c.group_price_minor::numeric*(q->>'commission_bps')::integer/10000)::bigint;
 tax:=round((c.group_price_minor+case when p.tax_base='products_and_shipping' then (q->>'shipping_minor')::bigint else 0 end)::numeric*p.tax_bps/10000)::bigint;
 amount:=c.group_price_minor+tax+(q->>'shipping_minor')::bigint;
 return q||jsonb_build_object('subtotal_minor',c.group_price_minor,'tax_minor',tax,'total_minor',amount,'commission_minor',gross,'commission_gross_minor',gross,'merchant_net_minor',c.group_price_minor-gross+(q->>'shipping_minor')::bigint,'merchant_discount_minor',discount,'wantiss_discount_minor',0,'items',jsonb_build_array(k||jsonb_build_object('unit_price_minor',c.group_price_minor,'merchant_discount_minor',discount,'wantiss_discount_minor',0,'promotion_id',null)),'return_window_days',p.return_window_days,'acceptance_window_minutes',p.acceptance_window_minutes);
end $$;
revoke all on function wantiss_import_private.general_group_quote(uuid,text,uuid) from public,anon,authenticated,service_role;

-- Merchant snapshots a saved draft. Consumer joins remain disabled by the release gate.
create function public.wantiss_general_publish_group_campaign(p_product_id uuid,p_sku_id uuid,p_market_id uuid) returns uuid
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_group_buy_drafts%rowtype; b uuid; cid uuid; regular bigint;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select c.business_id,k.price_minor into b,regular from wantiss_import_private.general_catalogue c join wantiss_import_private.general_catalogue_skus k on k.product_id=c.id where c.id=p_product_id and k.id=p_sku_id and k.active and c.currency='USD' and c.status='published';
 if b is null or not coalesce(wantiss_import_private.general_member(b,auth.uid()),false) or not wantiss_import_private.catalogue_visible(p_product_id,p_market_id,auth.uid()) then raise exception 'GENERAL_GROUP_NOT_AUTHORIZED' using errcode='42501';end if;
 select * into d from wantiss_import_private.general_group_buy_drafts where product_id=p_product_id and sku_id=p_sku_id for share;
 if not found or d.group_price_minor>=regular or d.campaign_ends_at<=now()+make_interval(mins=>d.group_duration_minutes) then raise exception 'GENERAL_GROUP_DRAFT_INVALID';end if;
 -- Expired campaigns must not permanently prevent a merchant from publishing another.
 update wantiss_import_private.general_group_campaigns set active=false where product_id=p_product_id and sku_id=p_sku_id and market_id=p_market_id and active and campaign_ends_at<=now();
 insert into wantiss_import_private.general_group_campaigns(product_id,sku_id,market_id,group_price_minor,minimum_buyers,group_duration_minutes,campaign_ends_at,planned_units,created_by,active)
 values(d.product_id,d.sku_id,p_market_id,d.group_price_minor,d.minimum_buyers,d.group_duration_minutes,d.campaign_ends_at,d.planned_units,auth.uid(),true) returning id into cid;
 return cid;
end $$;

create function public.wantiss_general_group_sessions(p_market_id uuid,p_product_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor();
begin
 perform wantiss_import_private.general_engagement_visible(u,p_market_id,p_product_id);
 if not exists(select 1 from wantiss_import_private.settings where singleton and catalogue_enabled and checkout_enabled and general_wallet_enabled and general_group_checkout_enabled) or not wantiss_import_private.catalogue_visible(p_product_id,p_market_id) or not exists(select 1 from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready) then return '[]'::jsonb;end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (
 select c.id campaign_id,c.sku_id,c.group_price_minor,c.minimum_buyers,c.campaign_ends_at,s.id session_id,s.deadline,
 (select count(*) from wantiss_import_private.general_group_members m where m.session_id=s.id and m.state='held') members,
 exists(select 1 from wantiss_import_private.general_group_members m where m.session_id=s.id and m.buyer_id=u and m.state='held') joined
 from wantiss_import_private.general_group_campaigns c left join wantiss_import_private.general_group_sessions s on s.campaign_id=c.id and s.state='forming' and s.deadline>now()
 where c.product_id=p_product_id and c.market_id=p_market_id and c.active and c.campaign_ends_at>now() order by s.deadline nulls last,c.id limit 50)x),'[]'::jsonb);
end $$;
create function public.wantiss_general_quote_group(p_campaign_id uuid,p_method text,p_address_id uuid default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.general_engagement_actor();
 if not exists(select 1 from wantiss_import_private.settings where singleton and catalogue_enabled and checkout_enabled and general_wallet_enabled and general_group_checkout_enabled) then raise exception 'GENERAL_GROUP_CHECKOUT_DISABLED';end if;
 return wantiss_import_private.general_group_quote(p_campaign_id,p_method,p_address_id)-'merchant_net_minor'-'commission_minor'-'commission_gross_minor'-'commission_bps';
end $$;

-- Release exactly once, even after repeated worker runs or disabled checkout.
create function wantiss_import_private.general_release_group(p_session uuid,p_state text) returns boolean
language plpgsql set search_path='' as $$
declare s wantiss_import_private.general_group_sessions%rowtype;c wantiss_import_private.general_group_campaigns%rowtype;m wantiss_import_private.general_group_members%rowtype;ref uuid;
begin
 if p_state is null or p_state not in ('expired','cancelled') then raise exception 'GENERAL_GROUP_RELEASE_INVALID';end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into s from wantiss_import_private.general_group_sessions where id=p_session for update;
 if not found or s.state<>'forming' then return false;end if;
 if p_state='expired' and s.deadline>now() then return false;end if;
 select * into c from wantiss_import_private.general_group_campaigns where id=s.campaign_id;
 for m in select * from wantiss_import_private.general_group_members where session_id=s.id and state='held' order by buyer_id,id for update loop
  update wantiss_import_private.general_catalogue_skus set reserved=reserved-1 where id=c.sku_id and reserved>=1;
  if not found then raise exception 'GENERAL_GROUP_STOCK_CONFLICT';end if;
  ref:=wantiss_import_private.general_group_wallet_effect(m.buyer_id,m.total_minor,'general_group_release',m.id);
  update wantiss_import_private.general_group_members set state='refunded',refund_ref=ref where id=m.id;
 end loop;
 update wantiss_import_private.general_group_sessions set state=p_state,completed_at=now() where id=s.id;
 return true;
end $$;
revoke all on function wantiss_import_private.general_release_group(uuid,text) from public,anon,authenticated,service_role;

create function wantiss_import_private.general_complete_group(p_session uuid) returns boolean
language plpgsql set search_path='' as $$
declare s wantiss_import_private.general_group_sessions%rowtype;c wantiss_import_private.general_group_campaigns%rowtype;m wantiss_import_private.general_group_members%rowtype;q jsonb;k jsonb;oid uuid;bid uuid;parent uuid;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into s from wantiss_import_private.general_group_sessions where id=p_session for update;
 if not found or s.state<>'forming' then return false;end if;
 select * into c from wantiss_import_private.general_group_campaigns where id=s.campaign_id;
 if s.deadline<=now() then return wantiss_import_private.general_release_group(s.id,'expired');end if;
 if (select count(*) from wantiss_import_private.general_group_members where session_id=s.id and state='held')<>c.minimum_buyers then return false;end if;
 if not c.active or c.campaign_ends_at<=now() or not exists(select 1 from wantiss_import_private.settings where singleton and catalogue_enabled and checkout_enabled and general_wallet_enabled and general_group_checkout_enabled) or exists(select 1 from wantiss_import_private.general_group_members gm where gm.session_id=s.id and (not coalesce(wantiss_import_private.account_allowed(gm.buyer_id),false) or not wantiss_import_private.catalogue_visible(c.product_id,c.market_id,gm.buyer_id))) then return wantiss_import_private.general_release_group(s.id,'cancelled');end if;
 select business_id into bid from wantiss_import_private.general_catalogue where id=c.product_id;
 -- The paid snapshot was computed and locked at commitment; never debit again.
 for m in select * from wantiss_import_private.general_group_members where session_id=s.id and state='held' order by buyer_id,id for update loop
  q:=m.quote;k:=q->'items'->0;parent:=gen_random_uuid();
  insert into wantiss_import_private.general_checkout_parents(id,customer_id,market_id,operation_key,currency,payment_rail,total_minor,request_hash,payment_expires_at)
  values(parent,m.buyer_id,c.market_id,gen_random_uuid(),'USD','wallet',m.total_minor,'group:'||m.id::text,now()) ;
  insert into wantiss_import_private.general_orders(customer_id,business_id,market_id,parent_id,operation_key,currency,payment_rail,subtotal_minor,shipping_minor,tax_minor,commission_bps,commission_minor,commission_gross_minor,merchant_discount_minor,wantiss_discount_minor,address_snapshot,fulfillment_method,return_window_days,acceptance_window_minutes)
  values(m.buyer_id,bid,c.market_id,parent,gen_random_uuid(),'USD','wallet',(q->>'subtotal_minor')::bigint,(q->>'shipping_minor')::bigint,(q->>'tax_minor')::bigint,(q->>'commission_bps')::integer,(q->>'commission_minor')::bigint,(q->>'commission_gross_minor')::bigint,(q->>'merchant_discount_minor')::bigint,0,m.address_snapshot,q->>'fulfillment_method',(q->>'return_window_days')::integer,(q->>'acceptance_window_minutes')::integer) returning id into oid;
  insert into wantiss_import_private.general_order_lines(order_id,sku_id,product_title,sku_name,quantity,unit_price_minor,regular_unit_price_minor,merchant_discount_minor,wantiss_discount_minor,promotion_id)
  values(oid,c.sku_id,k->>'title',k->>'sku_name',1,(k->>'unit_price_minor')::bigint,(k->>'regular_unit_price_minor')::bigint,(k->>'merchant_discount_minor')::bigint,0,null);
  insert into wantiss_import_private.general_order_events(order_id,actor,action) values(oid,m.buyer_id,'group_reserved');
  perform wantiss_import_private.general_mark_parent_paid(parent,m.payment_ref::text);
  update wantiss_import_private.general_group_members set state='ordered',order_id=oid where id=m.id;
 end loop;
 update wantiss_import_private.general_group_sessions set state='completed',completed_at=now() where id=s.id;
 return true;
end $$;
revoke all on function wantiss_import_private.general_complete_group(uuid) from public,anon,authenticated,service_role;

create function public.wantiss_general_join_group(p_campaign_id uuid,p_session_id uuid,p_method text,p_address_id uuid,p_expected_total bigint,p_operation_key uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor();cfg wantiss_import_private.settings%rowtype;c wantiss_import_private.general_group_campaigns%rowtype;s wantiss_import_private.general_group_sessions%rowtype;m wantiss_import_private.general_group_members%rowtype;q jsonb;v_id uuid:=gen_random_uuid();ref uuid;addr public.user_addresses%rowtype;snap jsonb;forming_count bigint;held_count bigint;ordered_count bigint;available_units bigint;
begin
 if p_operation_key is null or p_expected_total is null or p_expected_total<=0 then raise exception 'GENERAL_GROUP_INVALID';end if;
 select * into cfg from wantiss_import_private.settings where singleton for update;
 select * into m from wantiss_import_private.general_group_members where buyer_id=u and operation_key=p_operation_key;
 if found then
  if m.total_minor<>p_expected_total or not exists(select 1 from wantiss_import_private.general_group_sessions z where z.id=m.session_id and z.campaign_id=p_campaign_id and (p_session_id is null or z.id=p_session_id)) or m.quote->>'fulfillment_method' is distinct from p_method or m.quote->>'address_id' is distinct from p_address_id::text then raise exception 'GENERAL_GROUP_REPLAY_CONFLICT';end if;
  return jsonb_build_object('session_id',m.session_id,'member_id',m.id,'state',m.state,'order_id',m.order_id);
 end if;
 if not cfg.catalogue_enabled or not cfg.checkout_enabled or not cfg.general_wallet_enabled or not cfg.general_group_checkout_enabled then raise exception 'GENERAL_GROUP_CHECKOUT_DISABLED';end if;
 select * into c from wantiss_import_private.general_group_campaigns where id=p_campaign_id and active and campaign_ends_at>now() for update;
 if not found then raise exception 'GENERAL_GROUP_UNAVAILABLE';end if;
 perform wantiss_import_private.general_engagement_visible(u,c.market_id,c.product_id);
 if (select count(*) from wantiss_import_private.general_group_members gm join wantiss_import_private.general_group_sessions gs on gs.id=gm.session_id where gs.campaign_id=c.id and gm.state in ('held','ordered'))>=c.planned_units then raise exception 'GENERAL_GROUP_CAPACITY';end if;
 if p_session_id is null then
  if c.campaign_ends_at<=now()+make_interval(mins=>c.group_duration_minutes) then raise exception 'GENERAL_GROUP_TOO_LATE';end if;
  -- Reserve enough campaign capacity for every open group to finish, rather than
  -- admitting new groups that can never reach the minimum even if all buyers join.
  select count(*) into forming_count from wantiss_import_private.general_group_sessions where campaign_id=c.id and state='forming' and deadline>now();
  select count(*) filter(where gm.state='held' and gs.state='forming' and gs.deadline>now()), count(*) filter(where gm.state='ordered') into held_count,ordered_count from wantiss_import_private.general_group_members gm join wantiss_import_private.general_group_sessions gs on gs.id=gm.session_id where gs.campaign_id=c.id;
  if ordered_count+(forming_count+1)*c.minimum_buyers>c.planned_units then raise exception 'GENERAL_GROUP_CAPACITY';end if;
  select inventory-reserved into available_units from wantiss_import_private.general_catalogue_skus where id=c.sku_id and active for update;
  if not found or available_units<(forming_count+1)*c.minimum_buyers-held_count then raise exception 'GENERAL_GROUP_STOCK_CHANGED';end if;
  insert into wantiss_import_private.general_group_sessions(campaign_id,deadline) values(c.id,now()+make_interval(mins=>c.group_duration_minutes)) returning * into s;
 else
  select * into s from wantiss_import_private.general_group_sessions where id=p_session_id and campaign_id=c.id and state='forming' and deadline>now() for update;
  if not found then raise exception 'GENERAL_GROUP_SESSION_UNAVAILABLE';end if;
 end if;
 if exists(select 1 from wantiss_import_private.general_group_members where session_id=s.id and buyer_id=u) or (select count(*) from wantiss_import_private.general_group_members where session_id=s.id and state='held')>=c.minimum_buyers then raise exception 'GENERAL_GROUP_ALREADY_JOINED_OR_FULL';end if;
 q:=wantiss_import_private.general_group_quote(c.id,p_method,p_address_id);
 if (q->>'total_minor')::bigint<>p_expected_total then raise exception 'GENERAL_GROUP_QUOTE_CHANGED';end if;
 if p_method='delivery' then
  select * into addr from public.user_addresses where id=p_address_id and user_id=u for share;
  if not found then raise exception 'GENERAL_INVALID_ADDRESS' using errcode='42501';end if;
  snap:=jsonb_build_object('recipient_name',addr.recipient_name,'phone_number',addr.phone_number,'country',addr.country,'department',addr.department,'city',addr.city,'street_address',addr.street_address);
 else snap:=q->'pickup';end if;
 q:=q||jsonb_build_object('address_id',p_address_id);
 update wantiss_import_private.general_catalogue_skus set reserved=reserved+1 where id=c.sku_id and product_id=c.product_id and active and inventory-reserved>=1;
 if not found then raise exception 'GENERAL_GROUP_STOCK_CHANGED';end if;
 ref:=wantiss_import_private.general_group_wallet_effect(u,p_expected_total,'general_group_hold',v_id);
 insert into wantiss_import_private.general_group_members(id,session_id,buyer_id,operation_key,quote,address_snapshot,total_minor,payment_ref) values(v_id,s.id,u,p_operation_key,q,snap,p_expected_total,ref);
 perform wantiss_import_private.general_complete_group(s.id);
 select * into m from wantiss_import_private.general_group_members where id=v_id;
 return jsonb_build_object('session_id',m.session_id,'member_id',m.id,'state',m.state,'order_id',m.order_id);
end $$;
create function public.wantiss_general_my_group_commitments(p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor();
begin
 if p_offset is null or p_offset not between 0 and 10000 then raise exception 'GENERAL_INVALID_PAGE';end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (select m.id,m.session_id,m.state,m.total_minor,m.order_id,s.deadline,c.product_id,c.sku_id,c.market_id from wantiss_import_private.general_group_members m join wantiss_import_private.general_group_sessions s on s.id=m.session_id join wantiss_import_private.general_group_campaigns c on c.id=s.campaign_id where m.buyer_id=u order by m.created_at desc,m.id offset p_offset limit 30)x),'[]'::jsonb);
end $$;
create function public.wantiss_general_expire_groups(p_limit integer default 20) returns integer
language plpgsql security definer set search_path='' as $$
declare r record;n integer:=0; enabled boolean;
begin
 if p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE';end if;
 select catalogue_enabled and checkout_enabled and general_wallet_enabled and general_group_checkout_enabled into enabled from wantiss_import_private.settings where singleton for update;
 for r in select s.id,case when s.deadline<=now() then 'expired' else 'cancelled' end final_state from wantiss_import_private.general_group_sessions s join wantiss_import_private.general_group_campaigns c on c.id=s.campaign_id where s.state='forming' and (s.deadline<=now() or not c.active or c.campaign_ends_at<=now() or not enabled) order by s.deadline,s.id limit p_limit for update of s skip locked loop
  if wantiss_import_private.general_release_group(r.id,r.final_state) then n:=n+1;end if;
 end loop;
 return n;
end $$;
create function public.wantiss_general_end_group_campaign(p_campaign_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare c wantiss_import_private.general_group_campaigns%rowtype; bid uuid;
begin
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into c from wantiss_import_private.general_group_campaigns where id=p_campaign_id for update;
 if not found then raise exception 'GENERAL_GROUP_UNAVAILABLE';end if;
 select business_id into bid from wantiss_import_private.general_catalogue where id=c.product_id;
 if not coalesce(wantiss_import_private.general_member(bid,auth.uid()),false) then raise exception 'GENERAL_GROUP_NOT_AUTHORIZED' using errcode='42501';end if;
 update wantiss_import_private.general_group_campaigns set active=false where id=c.id;
 -- The expiry worker refunds forming sessions, without touching completed orders.
 return true;
end $$;
create or replace function public.wantiss_general_group_buy_drafts(p_product_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('sku_id',s.id,'sku_name',s.name,'retail_price_minor',s.price_minor,
   'currency',c.currency,'market_id',c.market_id,'available_units',s.inventory-s.reserved,'group_price_minor',d.group_price_minor,
   'minimum_buyers',d.minimum_buyers,'group_duration_minutes',d.group_duration_minutes,
   'campaign_ends_at',d.campaign_ends_at,'planned_units',d.planned_units,'updated_at',d.updated_at,
   'active_campaign_id',(select a.id from wantiss_import_private.general_group_campaigns a where a.product_id=c.id and a.sku_id=s.id and a.market_id=c.market_id and a.active and a.campaign_ends_at>now())) order by s.name,s.id),'[]'::jsonb)
 from wantiss_import_private.general_catalogue c join wantiss_import_private.general_catalogue_skus s on s.product_id=c.id and s.active
 left join wantiss_import_private.general_group_buy_drafts d on d.product_id=c.id and d.sku_id=s.id
 where c.id=p_product_id and c.status='published' and auth.uid() is not null and wantiss_import_private.general_member(c.business_id,auth.uid());
$$;
revoke all on function public.wantiss_general_end_group_campaign(uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_end_group_campaign(uuid) to authenticated;
revoke all on function public.wantiss_general_publish_group_campaign(uuid,uuid,uuid),public.wantiss_general_group_sessions(uuid,uuid),public.wantiss_general_quote_group(uuid,text,uuid),public.wantiss_general_join_group(uuid,uuid,text,uuid,bigint,uuid),public.wantiss_general_my_group_commitments(integer),public.wantiss_general_expire_groups(integer) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_publish_group_campaign(uuid,uuid,uuid),public.wantiss_general_group_sessions(uuid,uuid),public.wantiss_general_quote_group(uuid,text,uuid),public.wantiss_general_join_group(uuid,uuid,text,uuid,bigint,uuid),public.wantiss_general_my_group_commitments(integer) to authenticated;
grant execute on function public.wantiss_general_expire_groups(integer) to service_role;

create function public.wantiss_general_finance_state(p_market_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); ready boolean;
begin
 select exists(select 1 from wantiss_import_private.general_market_order_policy where market_id=p_market_id and checkout_ready) into ready;
 return (select jsonb_build_object('voucher_checkout_enabled',ready and catalogue_enabled and checkout_enabled and general_voucher_checkout_enabled,'group_checkout_enabled',ready and catalogue_enabled and checkout_enabled and general_wallet_enabled and general_group_checkout_enabled) from wantiss_import_private.settings where singleton);
end $$;
revoke all on function public.wantiss_general_finance_state(uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_finance_state(uuid) to authenticated;
