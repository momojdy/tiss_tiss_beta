CREATE OR REPLACE FUNCTION wantiss_import_private.general_resolve_staged_options(p_source jsonb, p_rows jsonb)
 RETURNS jsonb
 LANGUAGE sql
 IMMUTABLE
 SET search_path TO ''
AS $function$
 with src as (
  select x,ord,x->'option_values' opt,x->>'source_sku_id' sid
  from jsonb_array_elements(wantiss_import_private.array_or_empty(p_source)) with ordinality a(x,ord)
 ), labels as (
  select d->>'source_sku_id' sid,regexp_match(d->>'name','^Color: ([^;]+); Size: ([^;]+)$') parts
  from jsonb_array_elements(wantiss_import_private.array_or_empty(p_rows)) d
 ), mapped as (
  select src.*,btrim(parts[1]) color,btrim(parts[2]) size_label,
    regexp_match(x->>'name','^颜色分类:([^;]+);尺码:([^;]+)$') original,
    regexp_match(x->>'name_en','^(適用範圍|Color):([^;]+);Size:([^;]+)$') translated,
    regexp_match(x->>'options','^1627207:([0-9]+);20509:([0-9]+)$') property_ids
  from src join labels using(sid)
 )
 select case when count(*)>0 and count(*)=jsonb_array_length(p_rows)
  and count(*)=jsonb_array_length(p_source) and count(distinct sid)=count(*)
  and count(distinct opt)<count(*) and count(distinct (lower(color),lower(size_label)))=count(*)
  and bool_and(coalesce(jsonb_typeof(opt)='object' and opt ?& array['color','size']
    and case when jsonb_typeof(opt)='object' then opt-'color'-'size'='{}'::jsonb else false end and size_label=opt->>'size'
    and length(color) between 1 and 100 and length(size_label)>0,false))
 then jsonb_agg(jsonb_set(x,'{option_values,color}',to_jsonb(color)) order by ord)
 -- The provider sometimes sends two actual Taobao property IDs as a string but
 -- omits the normalized option_values because the translated color header is malformed.
 -- Accept only complete, unique, independently matched source/draft color-size rows.
 when count(*)>0 and count(*)=jsonb_array_length(p_rows)
  and count(*)=jsonb_array_length(p_source) and count(distinct sid)=count(*)
  and count(distinct (lower(color),lower(size_label)))=count(*)
  and bool_and(coalesce(coalesce(jsonb_typeof(opt),'null')='null' and sid<>'' and original is not null and translated is not null and property_ids is not null
   and color=translated[2] and size_label=translated[3] and size_label=original[2]
   and length(color) between 1 and 100 and length(size_label) between 1 and 30,false))
  and count(distinct (property_ids[1],property_ids[2]))=count(*)
  and count(distinct (property_ids[1],color))=count(distinct property_ids[1])
  and count(distinct (property_ids[1],color))=count(distinct lower(color))
  and count(distinct (property_ids[1],original[1]))=count(distinct property_ids[1])
  and count(distinct original[1])=count(distinct property_ids[1])
  and count(distinct (property_ids[2],size_label))=count(distinct property_ids[2])
  and count(distinct (property_ids[2],size_label))=count(distinct lower(size_label))
 then jsonb_agg(jsonb_set(x,'{option_values}',jsonb_build_object('color',color,'size',size_label),true) order by ord)
 else p_source end from mapped
$function$
;
-- Guard against missing or mismatched source identities and duplicate combinations.
do $check$
declare src jsonb:='[{"source_sku_id":"1","name":"颜色分类:黑色;尺码:M","name_en":"適用範圍:Black;Size:M","options":"1627207:28341;20509:28315","option_values":null},{"source_sku_id":"2","name":"颜色分类:黑色;尺码:L","name_en":"適用範圍:Black;Size:L","options":"1627207:28341;20509:28316","option_values":null}]';
labels jsonb:='[{"source_sku_id":"1","name":"Color: Black; Size: M"},{"source_sku_id":"2","name":"Color: Black; Size: L"}]';
resolved jsonb;
begin
 resolved:=wantiss_import_private.general_resolve_staged_options(src,labels);
 if resolved->0->'option_values' is distinct from '{"color":"Black","size":"M"}'::jsonb or resolved->1->'option_values' is distinct from '{"color":"Black","size":"L"}'::jsonb then raise exception 'GENERAL_COLOR_SIZE_RESOLVER_REGRESSION'; end if;
 if wantiss_import_private.general_resolve_staged_options(src,jsonb_set(labels,'{1,name}','"Color: White; Size: L"')) is distinct from src then raise exception 'GENERAL_COLOR_SIZE_RESOLVER_UNVERIFIED_LABEL'; end if;
 if wantiss_import_private.general_resolve_staged_options(src,jsonb_set(labels,'{1,source_sku_id}','"1"')) is distinct from src then raise exception 'GENERAL_COLOR_SIZE_RESOLVER_DUPLICATE'; end if;
end $check$;
