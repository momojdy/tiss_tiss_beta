create function wantiss_import_private.catalogue_discover(
 p_market_id uuid,p_business_id uuid,p_offset integer,p_limit integer,p_query text,p_recent boolean,p_start timestamptz,p_end timestamptz
) returns jsonb
language plpgsql stable set search_path='' as $$
begin
 if auth.uid() is null or not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023'; end if;
 if p_query is not null and length(btrim(p_query)) not between 1 and 200 then raise exception 'GENERAL_INVALID_SEARCH' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(z)-'sort_at' order by z.sort_at desc,z.id) from (
 select c.id,c.business_id,b.name merchant_name,c.title,c.description,c.category,c.currency,(select min(k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0)) from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active) price_minor,c.compare_at_minor,c.published_at,
 c.first_published_at>=now()-interval '30 days' is_new,
 case when p_recent then c.first_published_at else c.published_at end sort_at,
 (select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor-coalesce((wantiss_import_private.general_price(c.id,k.price_minor,s.general_commission_bps)->>'discount')::bigint,0),'regular_price_minor',k.price_minor,'stock',k.inventory-k.reserved,'available',k.inventory-k.reserved>0) order by k.id) from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active) skus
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

create or replace function wantiss_import_private.catalogue_discover(
 p_market_id uuid,p_business_id uuid,p_offset integer,p_limit integer,p_query text,p_recent boolean
) returns jsonb language sql stable set search_path='' as $$
 select wantiss_import_private.catalogue_discover(p_market_id,p_business_id,p_offset,p_limit,p_query,p_recent,null,null);
$$;

create function public.wantiss_general_arrivals(p_market_id uuid,p_day date default null,p_offset integer default 0)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 zone text;
 today date;
 show_day date;
 days jsonb;
begin
 if actor is null or not wantiss_import_private.account_allowed(actor) then
  raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
 end if;
 select case m.country_code when 'HT' then 'America/Port-au-Prince' when 'DO' then 'America/Santo_Domingo'
   when 'US' then 'America/New_York' when 'CA' then 'America/Toronto' when 'PH' then 'Asia/Manila' else 'UTC' end
  into zone from public.wantiss_shopping_markets m where m.market_id=p_market_id and m.is_listed;
 if not found then raise exception 'GENERAL_MARKET_UNAVAILABLE' using errcode='22023'; end if;
 today:=(now() at time zone zone)::date;
 show_day:=coalesce(p_day,today);
 if show_day not between today-30 and today then raise exception 'GENERAL_INVALID_DAY' using errcode='22023'; end if;
 if p_offset=0 then
  select jsonb_agg(jsonb_build_object('day',today-d.n,'count',coalesce(counts.total,0)) order by d.n)
  into days from generate_series(0,30) d(n) left join (
   select (c.first_published_at at time zone zone)::date as arrival_date,count(*) as total
   from wantiss_import_private.general_catalogue c
   where c.first_published_at>=now()-interval '30 days'
    and (c.market_id=p_market_id or exists(select 1 from wantiss_import_private.general_listing_markets lm
      where lm.draft_id=c.draft_id and lm.market_id=p_market_id))
    and wantiss_import_private.catalogue_visible(c.id,p_market_id,actor)
   group by 1
  ) counts on counts.arrival_date=today-d.n;
 end if;
 return jsonb_build_object('day',show_day,'days',days,'products',
   wantiss_import_private.catalogue_discover(p_market_id,null,p_offset,30,null,true,
     show_day::timestamp at time zone zone,(show_day+1)::timestamp at time zone zone));
end $$;

create function public.wantiss_general_product_service(p_market_id uuid,p_product_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('return_window_days',policy.return_window_days,
   'delivery_available',wantiss_import_private.general_has_delivery_rate(c.business_id,p_market_id,c.currency),
   'pickup_available',exists(select 1 from wantiss_import_private.general_store_pickup x
     where x.business_id=c.business_id and x.market_id=p_market_id and x.enabled
       and wantiss_import_private.country_matches(m.country_code,b.country) and length(btrim(b.address))>0))
 from wantiss_import_private.general_catalogue c
 join public.businesses b on b.id=c.business_id
 join public.wantiss_shopping_markets m on m.market_id=p_market_id and m.is_listed
 left join wantiss_import_private.general_market_order_policy policy on policy.market_id=p_market_id
 where c.id=p_product_id and auth.uid() is not null and wantiss_import_private.account_allowed(auth.uid())
   and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid());
$$;

revoke all on function wantiss_import_private.catalogue_discover(uuid,uuid,integer,integer,text,boolean,timestamptz,timestamptz),
 public.wantiss_general_arrivals(uuid,date,integer),public.wantiss_general_product_service(uuid,uuid)
 from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_arrivals(uuid,date,integer),public.wantiss_general_product_service(uuid,uuid) to authenticated;
