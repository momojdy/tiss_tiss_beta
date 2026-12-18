-- Read-only fulfilment checks independent of payment/checkout rollout. No stock, cart, or order writes.
create or replace function wantiss_import_private.country_matches(p_code text,p_name text)
returns boolean language sql immutable set search_path='' as $$
 select upper(btrim(p_name))=upper(p_code) or case upper(p_code)
 when 'US' then lower(btrim(p_name)) in ('united states','united states of america','usa','u.s.a.')
 when 'HT' then lower(btrim(p_name)) in ('haiti','haïti','ayiti')
 when 'DO' then lower(btrim(p_name)) in ('dominican republic','república dominicana','republica dominicana')
 when 'PH' then lower(btrim(p_name)) in ('philippines','pilipinas')
 when 'CA' then lower(btrim(p_name))='canada' else false end
$$;
create or replace function public.wantiss_general_set_store_pickup(p_business_id uuid,p_market_id uuid,p_enabled boolean) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 if not coalesce(wantiss_import_private.general_member(p_business_id,auth.uid()),false) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 if p_enabled is null or not exists(select 1 from public.wantiss_shopping_markets m where m.market_id=p_market_id and m.is_listed) then
  raise exception 'GENERAL_MARKET_INVALID' using errcode='22023';end if;
 if p_enabled and not exists(select 1 from public.businesses b join public.wantiss_shopping_markets m on m.market_id=p_market_id
  where b.id=p_business_id and length(btrim(b.address))>0 and length(btrim(b.city))>0 and coalesce(wantiss_import_private.country_matches(m.country_code,b.country),false))
 then raise exception 'GENERAL_PICKUP_LOCATION_REQUIRED' using errcode='22023';end if;
 insert into wantiss_import_private.general_store_pickup(business_id,market_id,enabled) values(p_business_id,p_market_id,p_enabled)
 on conflict(business_id,market_id) do update set enabled=excluded.enabled;
 return p_enabled;
end $$;
create function public.wantiss_general_fulfillment_preview(p_market_id uuid,p_product_id uuid,p_address_id uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=auth.uid(); pr record; addr public.user_addresses%rowtype; fee bigint; delivery_state text:='choose_address'; pickup jsonb;
begin
 if not coalesce(wantiss_import_private.account_allowed(u),false) then raise exception 'GENERAL_ACCOUNT_REQUIRED' using errcode='42501';end if;
 perform wantiss_import_private.general_engagement_visible(u,p_market_id,p_product_id);
 select c.business_id,c.currency,m.country_code into pr from wantiss_import_private.general_catalogue c join public.wantiss_shopping_markets m on m.market_id=p_market_id and m.is_listed where c.id=p_product_id;
 if not found then raise exception 'GENERAL_PRODUCT_UNAVAILABLE';end if;
 if p_address_id is not null then
  select * into addr from public.user_addresses where id=p_address_id and user_id=u;
  if not found or not coalesce(wantiss_import_private.country_matches(pr.country_code,addr.country),false)
     or nullif(btrim(addr.department),'') is null or nullif(btrim(addr.city),'') is null then delivery_state:='invalid_address';
  else
   select a.fee_minor into fee from wantiss_import_private.general_delivery_areas a
    where a.business_id=pr.business_id and a.market_id=p_market_id and a.currency=pr.currency
      and a.department=lower(btrim(addr.department)) and a.city=lower(btrim(addr.city)) and a.enabled;
   delivery_state:=case when found then 'available' else 'unavailable' end;
  end if;
 elsif not wantiss_import_private.general_has_delivery_rate(pr.business_id,p_market_id,pr.currency) then
  delivery_state:='unavailable';
 end if;
 select jsonb_build_object('address',b.address,'city',b.city,'country',b.country) into pickup
 from public.businesses b join wantiss_import_private.general_store_pickup p on p.business_id=b.id
 where b.id=pr.business_id and p.market_id=p_market_id and p.enabled
 and coalesce(wantiss_import_private.country_matches(pr.country_code,b.country),false)
 and length(btrim(b.address))>0 and length(btrim(b.city))>0;
 return jsonb_build_object('delivery_state',delivery_state,'fee_minor',fee,'currency',pr.currency,'pickup',pickup);
end $$;
revoke all on function public.wantiss_general_fulfillment_preview(uuid,uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_fulfillment_preview(uuid,uuid,uuid) to authenticated;
