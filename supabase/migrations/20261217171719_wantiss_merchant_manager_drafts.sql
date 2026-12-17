-- Connector permissions are separate from ordinary General activation and publication.
create table wantiss_import_private.merchant_manager_grants (
  user_id uuid not null references auth.users(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  reason text not null check (length(trim(reason)) between 3 and 500),
  primary key (user_id,business_id)
);
create index merchant_manager_grants_business on wantiss_import_private.merchant_manager_grants(business_id);

create table wantiss_import_private.merchant_manager_authorizations (
  ticket_hash text primary key,
  client_id text not null,
  redirect_uri text not null,
  resource text not null,
  state text not null,
  pkce text not null,
  expires_at timestamptz not null,
  user_id uuid references auth.users(id) on delete cascade,
  code_hash text unique
);
create index merchant_manager_authorizations_expiry on wantiss_import_private.merchant_manager_authorizations(expires_at);
create index merchant_manager_authorizations_user on wantiss_import_private.merchant_manager_authorizations(user_id);

create table wantiss_import_private.merchant_manager_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  client_id text not null,
  resource text not null,
  access_hash text not null unique,
  refresh_hash text not null unique,
  prior_refresh_hash text,
  access_expires_at timestamptz not null,
  expires_at timestamptz not null,
  revoked_at timestamptz,
  window_start timestamptz not null default now(),
  requests integer not null default 0
);
create index merchant_manager_sessions_user on wantiss_import_private.merchant_manager_sessions(user_id);
create index merchant_manager_sessions_previous on wantiss_import_private.merchant_manager_sessions(prior_refresh_hash);
create index merchant_manager_sessions_expiry on wantiss_import_private.merchant_manager_sessions(expires_at);

create table wantiss_import_private.merchant_manager_operations (
  user_id uuid not null references auth.users(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  operation_key uuid not null,
  operation text not null,
  request_hash bytea not null,
  result jsonb not null,
  created_at timestamptz not null default now(),
  primary key (user_id,business_id,operation_key)
);
create index merchant_manager_operations_business on wantiss_import_private.merchant_manager_operations(business_id);

create table wantiss_import_private.merchant_manager_sources (
  draft_id uuid primary key references wantiss_import_private.general_drafts(id) on delete cascade,
  business_id uuid not null references public.businesses(id) on delete cascade,
  platform text not null check(platform in ('taobao','1688')),
  product_id text not null check(product_id ~ '^[0-9]{1,32}$'),
  unique(business_id,platform,product_id)
);

alter table wantiss_import_private.merchant_manager_grants enable row level security;
alter table wantiss_import_private.merchant_manager_authorizations enable row level security;
alter table wantiss_import_private.merchant_manager_sessions enable row level security;
alter table wantiss_import_private.merchant_manager_operations enable row level security;
alter table wantiss_import_private.merchant_manager_sources enable row level security;
revoke all on wantiss_import_private.merchant_manager_grants,wantiss_import_private.merchant_manager_authorizations,
  wantiss_import_private.merchant_manager_sessions,wantiss_import_private.merchant_manager_operations,
  wantiss_import_private.merchant_manager_sources from public,anon,authenticated,service_role;

create function wantiss_import_private.merchant_manager_allowed(p_user uuid,p_business uuid default null)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from wantiss_import_private.merchant_manager_grants g
    where g.user_id=p_user and (p_business is null or g.business_id=p_business)
      and g.expires_at>now() and g.revoked_at is null
      and wantiss_import_private.general_member(g.business_id,p_user)
  )
$$;

-- Called only by the Edge server. Browser identity is verified with Supabase Auth before consent.
create function public.wantiss_merchant_manager_oauth(p_action text,p jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  a wantiss_import_private.merchant_manager_authorizations%rowtype;
  s wantiss_import_private.merchant_manager_sessions%rowtype;
  actor uuid;
begin
  case p_action
  when 'begin' then
    -- Bound unauthenticated request storage and remove expired entries.
    perform pg_advisory_xact_lock(hashtextextended('wantiss.merchant-manager.authorization',0));
    delete from wantiss_import_private.merchant_manager_authorizations where expires_at<=now();
    if (select count(*) from wantiss_import_private.merchant_manager_authorizations)>=100 then return null; end if;
    insert into wantiss_import_private.merchant_manager_authorizations
      (ticket_hash,client_id,redirect_uri,resource,state,pkce,expires_at)
    values(p->>'ticket',p->>'client',p->>'redirect',p->>'resource',p->>'state',p->>'pkce',now()+interval '5 minutes');
    return '{}'::jsonb;
  when 'consent' then
    actor:=(p->>'actor')::uuid;
    if not wantiss_import_private.merchant_manager_allowed(actor) then return null; end if;
    update wantiss_import_private.merchant_manager_authorizations
      set user_id=actor,code_hash=p->>'code',expires_at=now()+interval '90 seconds'
      where ticket_hash=p->>'ticket' and expires_at>now() and user_id is null returning * into a;
    if not found then return null; end if;
    return jsonb_build_object('redirect',a.redirect_uri,'state',a.state);
  when 'exchange' then
    delete from wantiss_import_private.merchant_manager_authorizations
      where code_hash=p->>'code' and expires_at>now() and client_id=p->>'client'
        and redirect_uri=p->>'redirect' and resource=p->>'resource' and pkce=p->>'pkce'
      returning * into a;
    if not found or not wantiss_import_private.merchant_manager_allowed(a.user_id) then return null; end if;
    delete from wantiss_import_private.merchant_manager_sessions where expires_at<=now();
    insert into wantiss_import_private.merchant_manager_sessions
      (user_id,client_id,resource,access_hash,refresh_hash,access_expires_at,expires_at)
    values(a.user_id,a.client_id,a.resource,p->>'access',p->>'refresh',now()+interval '15 minutes',now()+interval '7 days');
    return '{}'::jsonb;
  when 'refresh' then
    select * into s from wantiss_import_private.merchant_manager_sessions
      where client_id=p->>'client' and resource=p->>'resource'
        and (refresh_hash=p->>'old_refresh' or prior_refresh_hash=p->>'old_refresh')
      for update;
    if not found or s.expires_at<=now() or s.revoked_at is not null then return null; end if;
    if s.prior_refresh_hash=p->>'old_refresh' or not wantiss_import_private.merchant_manager_allowed(s.user_id) then
      update wantiss_import_private.merchant_manager_sessions set revoked_at=now() where id=s.id;
      return null;
    end if;
    update wantiss_import_private.merchant_manager_sessions set
      access_hash=p->>'access',prior_refresh_hash=refresh_hash,refresh_hash=p->>'refresh',
      access_expires_at=least(expires_at,now()+interval '15 minutes')
      where id=s.id;
    return '{}'::jsonb;
  when 'revoke' then
    update wantiss_import_private.merchant_manager_sessions set revoked_at=now()
      where client_id=p->>'client' and resource=p->>'resource' and revoked_at is null
        and (refresh_hash=p->>'token' or access_hash=p->>'token');
    return '{}'::jsonb;
  when 'check' then
    select * into s from wantiss_import_private.merchant_manager_sessions
      where access_hash=p->>'access' and resource=p->>'resource' and revoked_at is null
        and access_expires_at>now() and expires_at>now() for update;
    if not found or not wantiss_import_private.merchant_manager_allowed(s.user_id) then return null; end if;
    if s.window_start>now()-interval '1 minute' and s.requests>=60 then
      return jsonb_build_object('limited',true);
    end if;
    update wantiss_import_private.merchant_manager_sessions set
      requests=case when s.window_start<=now()-interval '1 minute' then 1 else s.requests+1 end,
      window_start=case when s.window_start<=now()-interval '1 minute' then now() else s.window_start end
      where id=s.id;
    return jsonb_build_object('session',s.id);
  else return null;
  end case;
end $$;

create function public.wantiss_merchant_manager_tool(
  p_access text,p_resource text,p_operation text,p_business uuid,p_key uuid,p jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid;
  digest bytea;
  previous wantiss_import_private.merchant_manager_operations%rowtype;
  draft uuid;
  draft_row wantiss_import_private.general_drafts%rowtype;
  source_platform text;
  source_product text;
  product uuid;
  result jsonb;
begin
  select user_id into actor from wantiss_import_private.merchant_manager_sessions
  where access_hash=p_access and resource=p_resource and access_expires_at>now() and expires_at>now() and revoked_at is null;
  if actor is null or not wantiss_import_private.merchant_manager_allowed(actor,p_business) then
    raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501';
  end if;
  if p_operation='get_authenticated_merchant' then return jsonb_build_object('user_id',actor); end if;
  if p_operation='list_my_businesses' then
    return coalesce((select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'verification',b.verification) order by b.id)
      from public.businesses b where wantiss_import_private.merchant_manager_allowed(actor,b.id)),'[]'::jsonb);
  end if;
  if p_business is null then raise exception 'BUSINESS_REQUIRED' using errcode='22023'; end if;

  -- Preserve the ownership and moderation checks inside the existing General RPCs.
  perform set_config('request.jwt.claim.sub',actor::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);

  if p_operation='list_product_categories' then
    return coalesce((select jsonb_agg(x.category order by x.category) from
      (select distinct category from wantiss_import_private.general_drafts
       where business_id=p_business and category is not null limit 100) x),'[]'::jsonb);
  elsif p_operation='list_markets' then
    return public.wantiss_general_markets();
  elsif p_operation='list_my_general_products' then
    return coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc,x.id) from (
      select d.id,d.title,d.status,d.revision,d.updated_at,c.id as product_id,c.status as publication_status
      from wantiss_import_private.general_drafts d
      left join wantiss_import_private.general_catalogue c on c.draft_id=d.id
      where d.business_id=p_business and (nullif(p->>'query','') is null or position(lower(p->>'query') in lower(d.title))>0)
      order by d.updated_at desc,d.id
      limit 30 offset least(greatest(coalesce((p->>'offset')::integer,0),0),3000)
    ) x),'[]'::jsonb);
  end if;

  source_platform:=p#>>'{source,platform}';
  source_product:=p#>>'{source,product_id}';
  if source_platform is not null or source_product is not null then
    if coalesce(source_platform,'') not in ('taobao','1688') or coalesce(source_product,'') !~ '^[0-9]{1,32}$' then
      raise exception 'INVALID_SUPPLIER_REFERENCE' using errcode='22023';
    end if;
  end if;

  if p_operation='find_supplier_duplicate' then
    return jsonb_build_object('draft_id',(select id from wantiss_import_private.general_drafts d
      where d.business_id=p_business and (
        (d.platform=source_platform and d.source_product_id=source_product) or exists (
          select 1 from wantiss_import_private.merchant_manager_sources s where s.draft_id=d.id
            and s.platform=source_platform and s.product_id=source_product))
      order by d.id limit 1));
  end if;

  draft:=(p->>'draft_id')::uuid;
  if p_operation='media_actor' then
    if not exists (select 1 from wantiss_import_private.general_drafts where id=draft and business_id=p_business) then
      raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501';
    end if;
    return jsonb_build_object('actor',actor);
  end if;
  if p_operation='get_product_draft' then
    return public.wantiss_general_get_draft(p_business,draft)||jsonb_build_object('supplier_reference',(
      select jsonb_build_object('platform',s.platform,'product_id',s.product_id)
      from wantiss_import_private.merchant_manager_sources s where s.draft_id=draft and s.business_id=p_business
    ));
  end if;

  if p_key is null or octet_length(p::text)>262144 then raise exception 'INVALID_OPERATION' using errcode='22023'; end if;
  perform 1 from public.businesses where id=p_business for update;
  digest:=sha256(convert_to(p::text,'UTF8'));
  select * into previous from wantiss_import_private.merchant_manager_operations
    where user_id=actor and business_id=p_business and operation_key=p_key;
  if found then
    if previous.request_hash is distinct from digest or previous.operation<>p_operation then
      raise exception 'MANAGER_IDEMPOTENCY_CONFLICT' using errcode='22023';
    end if;
    return previous.result;
  end if;

  case p_operation
  when 'create_product_draft','update_product_draft' then
    if source_platform is not null and exists (
      select 1 from wantiss_import_private.general_drafts d where d.business_id=p_business and d.id is distinct from draft
        and d.platform=source_platform and d.source_product_id=source_product
    ) then raise exception 'SUPPLIER_DUPLICATE' using errcode='23505'; end if;
    if p_operation='create_product_draft' then
      draft:=(public.wantiss_general_create_manual(p_business,p_key)->>'id')::uuid;
    end if;
    select * into strict draft_row from wantiss_import_private.general_drafts
      where id=draft and business_id=p_business for update;
    result:=public.wantiss_general_save_draft(p_business,draft,
      case when p_operation='create_product_draft' then draft_row.revision else (p->>'revision')::bigint end,
      case when p?'title' then p->>'title' else draft_row.title end,
      case when p?'description' then p->>'description' else draft_row.description end,
      case when p?'currency' then p->>'currency' else draft_row.currency end,
      case when p?'retail_price_minor' then (p->>'retail_price_minor')::bigint else draft_row.price_minor end,
      case when p?'compare_at_minor' then (p->>'compare_at_minor')::bigint else draft_row.compare_at_minor end,
      case when p?'stock' then (p->>'stock')::integer else draft_row.stock end,
      case when p?'variants' then p->'variants' else draft_row.sku_rows end,
      case when p?'category' then p->>'category' else draft_row.category end,
      case when p?'market_id' then (p->>'market_id')::uuid else draft_row.market_id end,
      case when p?'weight_grams' then (p->>'weight_grams')::integer else draft_row.weight_grams end,
      case when p?'rights_confirmed' then (p->>'rights_confirmed')::boolean else draft_row.rights_confirmed end);
    if source_platform is not null then
      insert into wantiss_import_private.merchant_manager_sources(draft_id,business_id,platform,product_id)
      values(draft,p_business,source_platform,source_product)
      on conflict(draft_id) do update set platform=excluded.platform,product_id=excluded.product_id;
    end if;
    result:=jsonb_build_object('draft_id',draft,'revision',result->'revision','status',result->'status');
  when 'order_product_photos' then
    result:=jsonb_build_object('revision',public.wantiss_general_order_media(
      p_business,draft,(p->>'revision')::bigint,array(select jsonb_array_elements_text(p->'photo_ids')::uuid)));
  when 'submit_product_for_review' then
    result:=public.wantiss_general_submit_product(p_business,draft,(p->>'revision')::bigint);
    result:=jsonb_build_object('draft_id',draft,'status',result->'status','revision',result->'revision');
  when 'publish_approved_product' then
    result:=jsonb_build_object('product_id',public.wantiss_general_publish(p_business,draft,(p->>'revision')::bigint));
  when 'request_product_withdrawal' then
    result:=(select jsonb_build_object('product_id',c.id,'revision',d.revision,'status','pending')
      from wantiss_import_private.general_catalogue c join wantiss_import_private.general_drafts d on d.id=c.draft_id
      where c.id=(p->>'product_id')::uuid and c.business_id=p_business and c.status='published'
        and wantiss_import_private.catalogue_publication_allowed(c.business_id,c.market_id,c.draft_id,actor));
    if result is null then raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501'; end if;
  when 'set_store_pickup' then
    result:=jsonb_build_object('enabled',public.wantiss_general_set_store_pickup(
      p_business,(p->>'market_id')::uuid,(p->>'enabled')::boolean));
  when 'set_delivery_area' then
    result:=jsonb_build_object('enabled',public.wantiss_general_set_delivery_area(
      p_business,(p->>'market_id')::uuid,p->>'currency',p->>'department',p->>'city',
      (p->>'fee_minor')::bigint,(p->>'enabled')::boolean));
  when 'update_published_inventory','set_merchant_discount' then
    product:=(p->>'product_id')::uuid;
    if not exists (select 1 from wantiss_import_private.general_catalogue c
      where c.id=product and c.business_id=p_business and c.status='published'
        and wantiss_import_private.catalogue_publication_allowed(c.business_id,c.market_id,c.draft_id,actor)) then
      raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501';
    end if;
    if p_operation='update_published_inventory' then
      perform public.wantiss_general_update_inventory(product,(p->>'sku_id')::uuid,(p->>'stock')::integer);
      result:=jsonb_build_object('stock',(p->>'stock')::integer);
    else
      result:=jsonb_build_object('promotion_id',public.wantiss_general_set_promotion(
        product,'merchant',p->>'kind',(p->>'value')::bigint,(p->>'starts_at')::timestamptz,
        (p->>'ends_at')::timestamptz,p->>'reason'));
    end if;
  else raise exception 'UNKNOWN_MANAGER_OPERATION' using errcode='22023';
  end case;
  insert into wantiss_import_private.merchant_manager_operations(user_id,business_id,operation_key,operation,request_hash,result)
  values(actor,p_business,p_key,p_operation,digest,result);
  return result;
end $$;


-- The browser confirms a specific requested withdrawal using a fresh Wantiss sign-in.
create function public.wantiss_merchant_manager_withdrawal(
  p_actor uuid,p_business uuid,p_key uuid,p_confirm boolean
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  op wantiss_import_private.merchant_manager_operations%rowtype;
  item record;
begin
  if not wantiss_import_private.merchant_manager_allowed(p_actor,p_business) then return null; end if;
  select * into op from wantiss_import_private.merchant_manager_operations
    where user_id=p_actor and business_id=p_business and operation_key=p_key
      and operation='request_product_withdrawal' and created_at>now()-interval '10 minutes'
    for update;
  if not found or op.result->>'status'<>'pending' then return null; end if;
  perform 1 from wantiss_import_private.settings where singleton for update;

  select c.id,c.title,d.revision,c.market_id,c.draft_id into item
    from wantiss_import_private.general_catalogue c join wantiss_import_private.general_drafts d on d.id=c.draft_id
    where c.id=(op.result->>'product_id')::uuid and c.business_id=p_business and c.status='published'
    for update of d,c;
  if not found or item.revision is distinct from (op.result->>'revision')::bigint
    or not wantiss_import_private.catalogue_publication_allowed(p_business,item.market_id,item.draft_id,p_actor) then
    return null;
  end if;
  if p_confirm is distinct from true then return jsonb_build_object('title',item.title,'product_id',item.id); end if;

  perform set_config('request.jwt.claim.sub',p_actor::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',p_actor,'role','authenticated')::text,true);
  if not public.wantiss_general_withdraw(p_business,item.id) then return null; end if;
  update wantiss_import_private.merchant_manager_operations set result=result||'{"status":"withdrawn"}'::jsonb
    where user_id=p_actor and business_id=p_business and operation_key=p_key;
  return jsonb_build_object('status','withdrawn','product_id',item.id);
end $$;

revoke all on function wantiss_import_private.merchant_manager_allowed(uuid,uuid) from public,anon,authenticated,service_role;
revoke all on function public.wantiss_merchant_manager_oauth(text,jsonb),
  public.wantiss_merchant_manager_tool(text,text,text,uuid,uuid,jsonb),
  public.wantiss_merchant_manager_withdrawal(uuid,uuid,uuid,boolean) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_merchant_manager_oauth(text,jsonb),
  public.wantiss_merchant_manager_tool(text,text,text,uuid,uuid,jsonb),
  public.wantiss_merchant_manager_withdrawal(uuid,uuid,uuid,boolean) to service_role;

-- An explicitly admitted merchant can add private photos to a manual draft before verification.
create or replace function public.wantiss_general_media_admit(p_actor uuid,p_business_id uuid,p_draft_id uuid,p_operation_key uuid,p_source_url text,p_bytes integer,p_sha256 text,p_width integer,p_height integer) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; m wantiss_import_private.general_media%rowtype; r uuid; a uuid:=gen_random_uuid(); lim integer:=24;
begin
 if not wantiss_import_private.general_member(p_business_id,p_actor) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id for update;
 if not found or d.status not in ('draft','rejected') or not d.rights_confirmed then raise exception 'GENERAL_MEDIA_NOT_ALLOWED' using errcode='42501'; end if;
 if not wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,p_actor)
  and not (d.platform is null and d.market_id is not null
    and wantiss_import_private.merchant_manager_allowed(p_actor,p_business_id)) then
  raise exception 'GENERAL_MEDIA_ROLLOUT_DISABLED' using errcode='55000';
 end if;
 if p_source_url is not null and not(coalesce(d.source_facts->'gallery','[]') ? p_source_url or coalesce(d.source_facts->'description_images','[]') ? p_source_url) then raise exception 'GENERAL_MEDIA_NOT_SELECTED' using errcode='22023'; end if;
 select * into m from wantiss_import_private.general_media where draft_id=d.id and operation_key=p_operation_key;
 if found then
  if m.actor_id is distinct from p_actor or m.sha256 is distinct from p_sha256 or m.bytes is distinct from p_bytes or m.source_url is distinct from p_source_url then raise exception 'GENERAL_IDEMPOTENCY_CONFLICT' using errcode='22023'; end if;
  if m.state<>'ready' then raise exception 'GENERAL_MEDIA_OPERATION_PENDING' using errcode='55000'; end if;
  return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
 end if;
 select * into m from wantiss_import_private.general_media where draft_id=d.id and sha256=p_sha256 and state='ready' limit 1;
 if found then return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id'; end if;
 if d.job_id is not null then
  select least(24,coalesce(p.max_assets,24)) into lim from wantiss_import_private.jobs j join wantiss_import_private.reservations rr on rr.id=j.reservation_id join wantiss_import_private.quota_periods q on q.id=rr.quota_period_id left join wantiss_import_private.subscriptions s on s.id=q.subscription_id left join wantiss_import_private.plan_versions p on p.id=s.plan_version_id where j.id=d.job_id;
 end if;
 if (select count(*) from wantiss_import_private.general_media where draft_id=d.id and state in ('reserved','ready'))>=coalesce(lim,24)
 or (select count(*) from wantiss_import_private.general_media where draft_id=d.id)>=100 then raise exception 'GENERAL_MEDIA_LIMIT' using errcode='55000'; end if;
 if d.platform is not null then r:=wantiss_import_private.reserve(p_business_id,p_actor,p_operation_key,d.platform,d.source_product_id,'upload',1,p_bytes,0); end if;
 insert into wantiss_import_private.general_media(id,draft_id,operation_key,actor_id,reservation_id,object_path,source_url,bytes,sha256,width,height)
 values(a,d.id,p_operation_key,p_actor,r,p_business_id::text||'/'||d.id::text||'/'||a::text||'.jpg',p_source_url,p_bytes,p_sha256,p_width,p_height) returning * into m;
 return to_jsonb(m)-'source_url'-'reservation_id'-'actor_id';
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
 'photo_upload_enabled',wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,auth.uid())
   or (d.platform is null and d.market_id is not null and wantiss_import_private.merchant_manager_allowed(auth.uid(),p_business_id)),
 'product_id',(select id from wantiss_import_private.general_catalogue where draft_id=d.id),'published_skus',coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'stock',k.inventory,'active',k.active)) from wantiss_import_private.general_catalogue_skus k join wantiss_import_private.general_catalogue c on c.id=k.product_id where c.draft_id=d.id and k.active),'[]'),
 'review_reason',(select reason from wantiss_import_private.general_reviews where draft_id=d.id order by created_at desc,id desc limit 1));
end $$;
