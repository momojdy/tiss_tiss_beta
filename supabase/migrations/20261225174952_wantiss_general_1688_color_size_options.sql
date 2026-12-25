-- 1688 detailed rows supply exact original property values and SKU/spec IDs,
-- but not Taobao property-value IDs. Resolve only complete, collision-free color/size
-- matrices by exact documented value membership. Never invent IDs or rewrite source facts.
create or replace function wantiss_import_private.general_resolve_1688_color_size(p_facts jsonb,p_rows jsonb)
returns jsonb
language plpgsql immutable set search_path=''
as $$
declare
  src jsonb:=p_facts->'skus'; axes jsonb:=p_facts->'options';
  ax jsonb; s jsonb; dim text; selected_label text;
  n integer; total integer; idx integer; vals jsonb; opts jsonb; result jsonb:='[]'::jsonb;
  combination jsonb; combinations jsonb:='[]'::jsonb;
  raw_color text; raw_size text; selected_raw text;
  color_axis jsonb; size_axis jsonb; sid text; ids text[]:='{}';
  color_labels jsonb:='{}'::jsonb; size_labels jsonb:='{}'::jsonb;
begin
  if jsonb_typeof(src) is distinct from 'array'
    or jsonb_typeof(axes) is distinct from 'array'
    or jsonb_typeof(p_rows) is distinct from 'array' then return null; end if;
  total:=jsonb_array_length(src);
  if total not between 1 and 250 or jsonb_array_length(p_rows)<>total
    or jsonb_array_length(axes)<>2 then return null; end if;
  if (select count(distinct nullif(btrim(r->>'name'),'')) from jsonb_array_elements(p_rows) r)<>total then return null; end if;
  for ax in select value from jsonb_array_elements(axes) loop
    dim:=lower(btrim(coalesce(nullif(ax->>'nameEn',''),ax->>'name','')));
    if jsonb_typeof(ax->'values') is distinct from 'array' then return null; end if;
    if dim in ('color','colour','color classification','colour classification','颜色','颜色分类') then
      if color_axis is not null then return null; end if; color_axis:=ax;
    elsif dim in ('size','尺码','鞋码') then
      if size_axis is not null then return null; end if; size_axis:=ax;
    else return null; end if;
  end loop;
  if color_axis is null or size_axis is null then return null; end if;
  for s in select value from jsonb_array_elements(src) loop
    sid:=s->>'source_sku_id';
    if sid is null or sid !~ '^[0-9]{1,32}$' or sid=any(ids)
      or nullif(s->>'spec_id','') is null
      or jsonb_typeof(s->'options') is distinct from 'array'
      or coalesce(jsonb_typeof(s->'option_values'),'null')<>'null' then return null; end if;
    if jsonb_array_length(s->'options')<>2 or exists(
      select 1 from jsonb_array_elements(s->'options') v where jsonb_typeof(v)<>'string') then return null; end if;
    if (select count(*) from jsonb_array_elements(p_rows) r where r->>'source_sku_id'=sid)<>1 then return null; end if;
    ids:=array_append(ids,sid);
    opts:='{}'::jsonb;
    raw_color:=null; raw_size:=null;
    for idx in 1..2 loop
      if idx=1 then ax:=color_axis; dim:='color'; else ax:=size_axis; dim:='size'; end if;
      vals:=ax->'values';
      select count(*),min(v->>'name'),min(coalesce(nullif(v->>'nameEn',''),v->>'name'))
      into n,selected_raw,selected_label
      from jsonb_array_elements(vals) v
      where nullif(v->>'name','') is not null and exists(
       select 1 from jsonb_array_elements_text(s->'options') as x(value) where x.value=v->>'name');
      if n<>1 or selected_label is null or btrim(selected_label)='' or length(selected_label)>100 then return null; end if;
      if dim='color' then raw_color:=selected_raw; else raw_size:=selected_raw; end if;
      selected_label:=btrim(selected_label);
      -- Normalize equivalent display size spellings only; the raw provider value, spec
      -- ID and SKU ID are unchanged and any collision rejects the complete matrix.
      if dim='size' then
        if upper(selected_label) ~ '^X{2,8}L$' then
          selected_label:=(length(selected_label)-1)::text||'XL';
        elsif upper(selected_label) ~ '^(XXS|XS|S|M|L|XL|[2-8]XL)$' then
          selected_label:=upper(selected_label);
        end if;
      end if;
      opts:=opts||jsonb_build_object(dim,selected_label);
    end loop;
    if raw_color is null or raw_size is null or raw_color=raw_size then return null; end if;
    if (color_labels ? lower(opts->>'color') and color_labels->>lower(opts->>'color') is distinct from raw_color)
      or (size_labels ? lower(opts->>'size') and size_labels->>lower(opts->>'size') is distinct from raw_size) then return null; end if;
    color_labels:=color_labels||jsonb_build_object(lower(opts->>'color'),raw_color);
    size_labels:=size_labels||jsonb_build_object(lower(opts->>'size'),raw_size);
    combination:=jsonb_build_array(lower(opts->>'color'),lower(opts->>'size'));
    if combinations @> jsonb_build_array(combination) then return null; end if;
    combinations:=combinations||jsonb_build_array(combination);
    result:=result||jsonb_build_array(jsonb_set(s,'{option_values}',opts,true));
  end loop;
  return result;
end $$;
revoke all on function wantiss_import_private.general_resolve_1688_color_size(jsonb,jsonb) from public,anon,authenticated,service_role;

CREATE OR REPLACE FUNCTION wantiss_import_private.link_staged_general_options_on_publish()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare product uuid; facts jsonb; sku record; resolved jsonb; source_platform text;
begin
 if new.status<>'published' or old.status='published' then return new; end if;
 select apify_snapshot,platform into facts,source_platform from wantiss_import_private.merchant_manager_sources where draft_id=new.id and business_id=new.business_id;
 if facts is null then return new; end if;
 select id into product from wantiss_import_private.general_catalogue where draft_id=new.id and business_id=new.business_id and status='published';
 if product is null then return new; end if;
 resolved:=wantiss_import_private.general_resolve_staged_kit_options(
  wantiss_import_private.general_resolve_staged_options(wantiss_import_private.array_or_empty(facts->'skus'),new.sku_rows),new.sku_rows);
 if source_platform='1688' then
  resolved:=coalesce(wantiss_import_private.general_resolve_1688_color_size(facts,new.sku_rows),resolved);
 end if;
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
   where cm.product_id=product and m.draft_id=new.id and exists(
    select 1 from wantiss_import_private.general_ready_media_sources(new.id) sm
    where sm.media_id=m.id and sm.source_url=sku.image_url) order by cm.position limit 1
   on conflict(product_id,sku_id) do nothing;
 end loop;
 return new;
end $function$;

-- Atomic regression checks: exact option membership, order independence and fail-closed rejection.
do $check$
declare
 facts jsonb:='{"options":[{"name":"颜色","nameEn":"Color","values":[{"name":"白色","nameEn":"White"},{"name":"黑色","nameEn":"Black"}]},{"name":"尺码","nameEn":"Size","values":[{"name":"M","nameEn":"M"},{"name":"XXL","nameEn":"XXL"}]}],"skus":[{"source_sku_id":"1","spec_id":"one","options":["白色","M"],"option_values":null},{"source_sku_id":"2","spec_id":"two","options":["XXL","黑色"],"option_values":null}]}'::jsonb;
 rows jsonb:='[{"source_sku_id":"1","name":"White / M"},{"source_sku_id":"2","name":"Black / XXL"}]'::jsonb;
 resolved jsonb;
begin
 resolved:=wantiss_import_private.general_resolve_1688_color_size(facts,rows);
 if resolved->0->'option_values' is distinct from '{"color":"White","size":"M"}'::jsonb
 or resolved->1->'option_values' is distinct from '{"color":"Black","size":"2XL"}'::jsonb
 or resolved->1->>'source_sku_id' is distinct from '2'
 or resolved->1->'options' is distinct from facts#>'{skus,1,options}' then
  raise exception 'GENERAL_1688_OPTION_RESOLUTION_REGRESSION';
 end if;
 if wantiss_import_private.general_resolve_1688_color_size(jsonb_set(facts,'{skus,1,options,1}','"未知"'),rows) is not null
 or wantiss_import_private.general_resolve_1688_color_size(facts,jsonb_set(rows,'{1,source_sku_id}','"1"')) is not null
 or wantiss_import_private.general_resolve_1688_color_size(jsonb_set(facts,'{skus,1,options}','["白色","M"]'),rows) is not null
 or wantiss_import_private.general_resolve_1688_color_size(jsonb_set(facts,'{options,0,values,1,nameEn}','"White"'),rows) is not null then
  raise exception 'GENERAL_1688_INVALID_MATRIX_REGRESSION';
 end if;
 if has_function_privilege('anon','wantiss_import_private.general_resolve_1688_color_size(jsonb,jsonb)','EXECUTE')
 or has_function_privilege('authenticated','wantiss_import_private.general_resolve_1688_color_size(jsonb,jsonb)','EXECUTE')
 or has_function_privilege('service_role','wantiss_import_private.general_resolve_1688_color_size(jsonb,jsonb)','EXECUTE') then
  raise exception 'GENERAL_1688_PRIVATE_EXECUTE_REGRESSION';
 end if;
end $check$;
