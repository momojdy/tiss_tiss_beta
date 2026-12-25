-- Read-only merchandise quote for the current selected SKU quantities.
-- This is not a checkout, inventory reservation, voucher, or payment endpoint.
create function public.wantiss_general_quantity_preview(p_market_id uuid,p_product_id uuid,p_items jsonb)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); c wantiss_import_private.general_catalogue%rowtype;
 x jsonb; sku uuid; qty integer; k record; ids uuid[]:='{}'; total_qty bigint:=0;
 lines jsonb:='[]'; scope_qty bigint; unit_minor bigint; net_minor bigint; subtotal bigint:=0;
 regular_total bigint:=0; minimum_met boolean:=true; bps integer;
begin
 if actor is null or not coalesce(wantiss_import_private.account_allowed(actor),false) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 select * into c from wantiss_import_private.general_catalogue where id=p_product_id and status='published';
 if not found or not coalesce(wantiss_import_private.catalogue_visible(p_product_id,p_market_id,actor),false) then raise exception 'GENERAL_ITEM_UNAVAILABLE' using errcode='22023';end if;
 if p_items is null or jsonb_typeof(p_items)<>'array' then raise exception 'GENERAL_INVALID_ITEMS' using errcode='22023';end if;
 if jsonb_array_length(p_items) not between 1 and 50 or octet_length(p_items::text)>16000 then raise exception 'GENERAL_INVALID_ITEMS' using errcode='22023';end if;
 for x in select value from jsonb_array_elements(p_items) loop
  if jsonb_typeof(x)<>'object' or x-'sku_id'-'quantity'<>'{}' or coalesce(x->>'sku_id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' or jsonb_typeof(x->'quantity') is distinct from 'number' or coalesce(x->>'quantity','') !~ '^[0-9]{1,5}$' then raise exception 'GENERAL_INVALID_ITEMS' using errcode='22023';end if;
  sku:=(x->>'sku_id')::uuid; qty:=(x->>'quantity')::integer;
  if sku=any(ids) or qty not between 1 and 10000 then raise exception 'GENERAL_INVALID_ITEMS' using errcode='22023';end if;
  ids:=array_append(ids,sku);total_qty:=total_qty+qty;
  select * into k from wantiss_import_private.general_buyer_skus b where b.id=sku and b.product_id=c.id and b.active and b.stock>=qty;
  if not found then raise exception 'GENERAL_ITEM_UNAVAILABLE' using errcode='22023';end if;
 end loop;
 -- Shared-stock choices may not independently claim the same units.
 if exists(select 1 from jsonb_array_elements(p_items) j join wantiss_import_private.general_buyer_skus b on b.id=(j->>'sku_id')::uuid where b.inventory_pool_id is not null group by b.inventory_pool_id having sum((j->>'quantity')::bigint)>min(b.stock)) then raise exception 'GENERAL_ITEM_UNAVAILABLE' using errcode='22023';end if;
 select general_commission_bps into bps from wantiss_import_private.settings where singleton;
 for x in select value from jsonb_array_elements(p_items) loop
  sku:=(x->>'sku_id')::uuid;qty:=(x->>'quantity')::integer;
  select * into k from wantiss_import_private.general_buyer_skus b where b.id=sku and b.product_id=c.id and b.active;
  scope_qty:=wantiss_import_private.general_quantity_scope_count(c.quantity_price_scope,total_qty,qty);
  -- Below minimum the base amount is indicative only; checkout still rejects it.
  unit_minor:=coalesce(wantiss_import_private.general_quantity_unit_price(c.quantity_price_tiers,scope_qty,k.price_minor),k.price_minor);
  net_minor:=unit_minor-coalesce((wantiss_import_private.general_price(c.id,unit_minor,bps)->>'discount')::bigint,0);
  minimum_met:=minimum_met and scope_qty>=c.quantity_minimum_order;
  subtotal:=subtotal+net_minor*qty;regular_total:=regular_total+k.price_minor*qty;
  lines:=lines||jsonb_build_array(jsonb_build_object('sku_id',sku,'quantity',qty,'scope_quantity',scope_qty,'unit_price_minor',net_minor,'regular_unit_price_minor',k.price_minor,'minimum_quantity_met',scope_qty>=c.quantity_minimum_order));
 end loop;
 return jsonb_build_object('product_id',c.id,'currency',c.currency,'quantity_price_scope',c.quantity_price_scope,'quantity_minimum_order',c.quantity_minimum_order,'quantity_price_tiers',c.quantity_price_tiers,'minimum_quantity_met',minimum_met,'subtotal_minor',subtotal,'regular_subtotal_minor',regular_total,'items',lines);
end $$;
revoke all on function public.wantiss_general_quantity_preview(uuid,uuid,jsonb) from public,anon,service_role;
grant execute on function public.wantiss_general_quantity_preview(uuid,uuid,jsonb) to authenticated;
