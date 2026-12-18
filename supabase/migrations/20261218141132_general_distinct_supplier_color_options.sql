-- A translation can collapse distinct supplier values (e.g. white/black
-- and black/white). Use merchant labels only for a complete, unambiguous
-- color/size set joined by original SKU ID. Keep the supplier snapshot intact.
create or replace function wantiss_import_private.general_resolve_staged_options(p_source jsonb, p_rows jsonb)
returns jsonb language sql immutable set search_path='' as $$
 with src as (
  select x,ord,x->'option_values' opt,x->>'source_sku_id' sid
  from jsonb_array_elements(wantiss_import_private.array_or_empty(p_source)) with ordinality a(x,ord)
 ), labels as (
  select d->>'source_sku_id' sid,regexp_match(d->>'name','^Color: ([^;]+); Size: ([^;]+)$') parts
  from jsonb_array_elements(wantiss_import_private.array_or_empty(p_rows)) d
 ), mapped as (
  select src.*,btrim(parts[1]) color,btrim(parts[2]) size_label
  from src join labels using(sid)
 )
 select case when count(*)>0 and count(*)=jsonb_array_length(p_rows)
  and count(*)=jsonb_array_length(p_source) and count(distinct sid)=count(*)
  and count(distinct opt)<count(*) and count(distinct (lower(color),lower(size_label)))=count(*)
  and bool_and(coalesce(jsonb_typeof(opt)='object' and opt ?& array['color','size']
    and case when jsonb_typeof(opt)='object' then opt-'color'-'size'='{}'::jsonb else false end and size_label=opt->>'size'
    and length(color) between 1 and 100 and length(size_label)>0,false))
 then jsonb_agg(jsonb_set(x,'{option_values,color}',to_jsonb(color)) order by ord)
 else p_source end from mapped
$$;
revoke all on function wantiss_import_private.general_resolve_staged_options(jsonb,jsonb) from public,anon,authenticated;

CREATE OR REPLACE FUNCTION wantiss_import_private.link_staged_general_options_on_publish()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare product uuid; facts jsonb; sku record; resolved jsonb;
begin
 if new.status<>'published' or old.status='published' then return new; end if;
 select apify_snapshot into facts from wantiss_import_private.merchant_manager_sources where draft_id=new.id and business_id=new.business_id;
 if facts is null then return new; end if;
 select id into product from wantiss_import_private.general_catalogue where draft_id=new.id and business_id=new.business_id and status='published';
 if product is null then return new; end if;
 resolved:=wantiss_import_private.general_resolve_staged_options(wantiss_import_private.array_or_empty(facts->'skus'),new.sku_rows);
 for sku in
  select cs.id,src->'option_values' opts,src->>'image_url' image_url
  from wantiss_import_private.general_catalogue_skus cs
  join lateral (select v from jsonb_array_elements(new.sku_rows) a(v) where v->>'name'=cs.name and v->>'source_sku_id' is not null
   and (select count(*) from jsonb_array_elements(new.sku_rows) r where r->>'name'=cs.name)=1) draft_row on true
  join lateral (select x src from jsonb_array_elements(resolved) x where x->>'source_sku_id'=draft_row.v->>'source_sku_id') s on true
  where cs.product_id=product and cs.active and cs.option_values is null
 loop
  if jsonb_typeof(sku.opts)='object' and sku.opts<>'{}'::jsonb then
   update wantiss_import_private.general_catalogue_skus set option_values=sku.opts where id=sku.id and product_id=product;
  end if;
  insert into wantiss_import_private.general_variant_media(product_id,sku_id,media_id)
   select product,sku.id,cm.media_id from wantiss_import_private.general_catalogue_media cm
   join wantiss_import_private.general_media m on m.id=cm.media_id and m.state='ready'
   where cm.product_id=product and m.source_url=sku.image_url order by cm.position limit 1
   on conflict(product_id,sku_id) do nothing;
 end loop;
 return new;
end $function$
;
