-- A cart or bookmark resolves only catalogue records the caller can currently see.
create function public.wantiss_general_product_cards(p_market_id uuid,p_product_ids uuid[]) returns jsonb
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
   'regular_price_minor',k.price_minor,'stock',k.inventory-k.reserved,'available',k.inventory>k.reserved) order by k.id),'[]'::jsonb) rows
  from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active
 ) skus
 where auth.uid() is not null and wantiss_import_private.account_allowed(auth.uid())
  and cardinality(p_product_ids) between 1 and 100 and c.id=any(p_product_ids)
  and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())
) cards;
$$;

-- Reuse the existing guarded cart write with a single rollback boundary.
-- A signed-in buyer can change selection, quantity or remove a line in their own market cart.
create function public.wantiss_general_cart_change(p_market_id uuid,p_changes jsonb) returns jsonb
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
   select 1 from wantiss_import_private.general_catalogue_skus k where k.id=change.sku_id and k.active and k.inventory-k.reserved>=next_quantity
  ) then
   raise exception 'GENERAL_ITEM_UNAVAILABLE' using errcode='22023';
  end if;
  perform public.wantiss_general_cart_set(p_market_id,change.sku_id,next_quantity,next_selected);
 end loop;
 return public.wantiss_general_cart(p_market_id);
end $$;

revoke all on function public.wantiss_general_product_cards(uuid,uuid[]),public.wantiss_general_cart_change(uuid,jsonb)
 from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_product_cards(uuid,uuid[]),public.wantiss_general_cart_change(uuid,jsonb)
 to authenticated;
