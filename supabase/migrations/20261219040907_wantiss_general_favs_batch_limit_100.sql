CREATE OR REPLACE FUNCTION public.wantiss_general_shop_directory_action(m uuid, ids uuid[], p_action text)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare u uuid:=wantiss_import_private.general_favs_actor(); b uuid;
begin
 if m is null or not exists(select 1 from public.wantiss_shopping_markets where market_id=m and is_listed)
 or ids is null or cardinality(ids) not between 1 and 100 or array_position(ids,null) is not null
 or p_action is null or p_action not in ('follow','unfollow','special','unspecial') then raise exception 'GENERAL_INVALID_SHOP_ACTION';end if;
 perform pg_advisory_xact_lock(hashtextextended('general-prefs:'||u::text||':'||m::text,0));
 for b in select distinct unnest(ids) order by 1 loop
 if p_action in ('follow','unfollow') then
  perform public.wantiss_general_preference_change(m,'follow',b,p_action='follow',null);
 end if;
 if p_action='special' then
  if not exists(select 1 from wantiss_import_private.general_followed_shops s where s.market_id=m and s.buyer_id=u and s.business_id=b) then raise exception 'GENERAL_FOLLOW_REQUIRED';end if;
  insert into wantiss_import_private.general_favs_preferences(market_id,user_id,kind,target) values(m,u,'special','shop:'||b) on conflict do nothing;
 elsif p_action in ('unfollow','unspecial') then
  delete from wantiss_import_private.general_favs_preferences s where s.market_id=m and s.user_id=u and s.kind='special' and s.target='shop:'||b;
 end if;
 end loop;
 return true;
end $function$;
