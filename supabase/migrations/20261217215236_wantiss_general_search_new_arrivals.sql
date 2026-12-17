-- General search and New Arrivals use the same authenticated catalogue read.
alter table wantiss_import_private.general_catalogue add column first_published_at timestamptz;
update wantiss_import_private.general_catalogue set first_published_at=published_at;
alter table wantiss_import_private.general_catalogue alter column first_published_at set default now();
alter table wantiss_import_private.general_catalogue alter column first_published_at set not null;

create function wantiss_import_private.catalogue_discover(
 p_market_id uuid,p_business_id uuid,p_offset integer,p_limit integer,p_query text,p_recent boolean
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
 and (not p_recent or c.first_published_at>=now()-interval '30 days')
 and (p_query is null or position(lower(btrim(p_query)) in lower(c.title||' '||c.category||' '||b.name))>0)
 and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())
 order by sort_at desc,c.id offset p_offset limit p_limit) z),'[]');
end $$;

create or replace function wantiss_import_private.catalogue_browse(p_market_id uuid,p_business_id uuid,p_offset integer,p_limit integer)
returns jsonb language sql stable set search_path='' as $$
  select wantiss_import_private.catalogue_discover(p_market_id,p_business_id,p_offset,p_limit,null,false)
$$;

create function public.wantiss_general_discover(p_market_id uuid,p_query text default null,p_recent boolean default false,p_offset integer default 0,p_limit integer default 30)
returns jsonb language sql stable security definer set search_path='' as $$
  select wantiss_import_private.catalogue_discover(p_market_id,null,p_offset,p_limit,p_query,coalesce(p_recent,false))
$$;

revoke all on function wantiss_import_private.catalogue_discover(uuid,uuid,integer,integer,text,boolean),
 public.wantiss_general_discover(uuid,text,boolean,integer,integer)
 from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_discover(uuid,text,boolean,integer,integer) to authenticated;
