-- Compute the existing stable promotion price once per distinct product/base
-- price pair, then join it back to each active SKU. No ranking or ACL change.
set local lock_timeout = '3s';
set local statement_timeout = '30s';
do $migration$
declare
 target record;
 current_body text;
 definition text;
 old_cte constant text := $old$ ), variants as materialized (
  select x.id,k.id sku_id,k.stock,k.option_values,k.price_minor regular_price,
   k.price_minor-coalesce((wantiss_import_private.general_price(x.id,k.price_minor,setting.general_commission_bps)->>'discount')::bigint,0) price
  from candidates x join wantiss_import_private.general_buyer_skus k on k.product_id=x.id and k.active
  join wantiss_import_private.settings setting on setting.singleton
  where p_mode<>'suggestions'
 ), attributes as materialized ($old$;
 new_cte constant text := $new$ ), variant_inputs as materialized (
  select x.id,k.id sku_id,k.stock,k.option_values,k.price_minor regular_price
  from candidates x join wantiss_import_private.general_buyer_skus k on k.product_id=x.id and k.active
  where p_mode<>'suggestions'
 ), distinct_prices as materialized (
  select distinct id,regular_price from variant_inputs
 ), priced_variants as materialized (
  select d.id,d.regular_price,
   d.regular_price-coalesce((wantiss_import_private.general_price(d.id,d.regular_price,setting.general_commission_bps)->>'discount')::bigint,0) price
  from distinct_prices d join wantiss_import_private.settings setting on setting.singleton
 ), variants as materialized (
  select v.id,v.sku_id,v.stock,v.option_values,v.regular_price,p.price
  from variant_inputs v join priced_variants p on p.id=v.id and p.regular_price=v.regular_price
 ), attributes as materialized ($new$;
begin
 if not exists(select 1 from pg_attribute where attrelid='wantiss_import_private.general_catalogue_skus'::regclass and attname='price_minor' and attnotnull) then
  raise exception 'SKU base price is no longer non-null; review optimization';
 end if;
 if not exists(select 1 from pg_proc p where p.oid='wantiss_import_private.general_price(uuid,bigint,integer)'::regprocedure and p.provolatile='s') then
  raise exception 'Search price function is no longer stable; review optimization';
 end if;
 for target in select * from (values
  ('wantiss_search_private.market_search_v5(uuid,text,text,text,text,text,boolean,boolean,integer,integer,boolean,jsonb,bigint,bigint,text)'::regprocedure,'b6bfde50b6c035f02ccf07e20ab6d418'),
  ('wantiss_search_private.market_search_v6(uuid,text,text,text,text,text,boolean,boolean,integer,integer,boolean,jsonb,bigint,bigint,text,uuid)'::regprocedure,'f57341deca259334733baba2d18bb33a')
 ) as targets(oid,expected_md5) loop
  select p.prosrc,pg_get_functiondef(p.oid) into strict current_body,definition from pg_proc p where p.oid=target.oid;
  if md5(current_body)<>target.expected_md5 or position(old_cte in definition)=0 or
     (length(definition)-length(replace(definition,old_cte,'')))<>length(old_cte) then
   raise exception 'Search definition changed; review migration before applying: %', target.oid;
  end if;
  execute replace(definition,old_cte,new_cte);
 end loop;
end $migration$;
