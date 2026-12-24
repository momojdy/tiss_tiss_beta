-- Read General Group Buy offers independently from financial activation.
-- No change to checkout, wallet, inventory, orders, refunds, or settlements.
create function public.wantiss_general_group_browse(p_market_id uuid,p_product_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor();
begin
 if p_market_id is null or p_product_id is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
  raise exception 'GENERAL_ACCOUNT_REQUIRED' using errcode='42501';
 end if;
 perform wantiss_import_private.general_engagement_visible(u,p_market_id,p_product_id);
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.campaign_ends_at,x.campaign_id,x.deadline nulls last) from (
  select c.id campaign_id,c.sku_id,c.group_price_minor,k.price_minor retail_price_minor,
   c.minimum_buyers,c.group_duration_minutes,c.campaign_ends_at,s.id session_id,s.deadline,
   (select count(*) from wantiss_import_private.general_group_members g where g.session_id=s.id and g.state='held') members,
   exists(select 1 from wantiss_import_private.general_group_members g where g.session_id=s.id and g.buyer_id=u and g.state='held') joined
  from wantiss_import_private.general_group_campaigns c
  join wantiss_import_private.general_catalogue p on p.id=c.product_id and p.currency='USD' and p.status='published'
  join wantiss_import_private.general_catalogue_skus k on k.id=c.sku_id and k.product_id=c.product_id and k.active
  left join wantiss_import_private.general_group_sessions s on s.campaign_id=c.id and s.state='forming' and s.deadline>now()
  where c.product_id=p_product_id and c.market_id=p_market_id and c.active and c.campaign_ends_at>now()
   and c.group_price_minor<k.price_minor
   and (s.id is not null or (k.inventory-k.reserved>=c.minimum_buyers and c.campaign_ends_at>now()+make_interval(mins=>c.group_duration_minutes)))
  order by c.campaign_ends_at,c.id,s.deadline nulls last limit 50
 )x),'[]'::jsonb);
end $$;
revoke all on function public.wantiss_general_group_browse(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_group_browse(uuid,uuid) to authenticated;

-- A merchant sees eligible markets for the selected genuine published SKU.
-- Publication and ending use the existing authorized campaign mutation RPCs.
create function public.wantiss_general_group_campaign_markets(p_product_id uuid,p_sku_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); b uuid;
begin
 if coalesce(auth.jwt()->>'is_anonymous','false')='true' then raise exception 'GENERAL_ACCOUNT_REQUIRED' using errcode='42501';end if;
 select p.business_id into b from wantiss_import_private.general_catalogue p
 join wantiss_import_private.general_catalogue_skus k on k.product_id=p.id and k.id=p_sku_id and k.active
 where p.id=p_product_id and p.status='published' and p.currency='USD';
 if b is null or not coalesce(wantiss_import_private.general_member(b,u),false) then
  raise exception 'GENERAL_GROUP_NOT_AUTHORIZED' using errcode='42501';
 end if;
 return coalesce((select jsonb_agg(jsonb_build_object('market_id',m.market_id,'name',m.display_name,'active_campaign_id',c.id,
   'group_price_minor',c.group_price_minor,'minimum_buyers',c.minimum_buyers,'campaign_ends_at',c.campaign_ends_at,
   'eligible',wantiss_import_private.catalogue_visible(p_product_id,m.market_id,u)) order by m.sort_order,m.market_id)
  from public.wantiss_shopping_markets m
  left join wantiss_import_private.general_group_campaigns c on c.market_id=m.market_id and c.product_id=p_product_id and c.sku_id=p_sku_id and c.active and c.campaign_ends_at>now()
  where (m.is_listed and wantiss_import_private.catalogue_visible(p_product_id,m.market_id,u)) or c.id is not null),'[]'::jsonb);
end $$;
revoke all on function public.wantiss_general_group_campaign_markets(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_group_campaign_markets(uuid,uuid) to authenticated;
