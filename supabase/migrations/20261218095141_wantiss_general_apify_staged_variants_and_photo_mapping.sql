-- Decode actual source property IDs; no guessed combinations or name parsing.
create function wantiss_import_private.apify_structured_options(p_facts jsonb,p_sku jsonb)
returns jsonb language plpgsql immutable set search_path='' as $$
declare axis jsonb; result jsonb:='{}'::jsonb; axis_key text; selected_value text; n int; raw text;
begin
 if jsonb_typeof(p_sku->'options') is distinct from 'string' or jsonb_typeof(p_facts->'options') is distinct from 'array' then return null; end if;
 raw:=p_sku->>'options';
 for axis in select value from jsonb_array_elements(p_facts->'options') loop
  axis_key:=lower(btrim(coalesce(nullif(axis->>'nameEn',''),axis->>'name','')));
  axis_key:=case when axis_key in ('color classification','colour classification','color','colour','颜色分类','颜色') then 'color'
   when axis_key in ('size','尺码','鞋码') then 'size'
   else regexp_replace(axis_key,'[^a-z0-9]+','_','g') end;
  if axis_key='' or axis_key='_' or result?axis_key then return null; end if;
  select count(*),min(coalesce(nullif(v->>'nameEn',''),v->>'name')) into n,selected_value
  from jsonb_array_elements(wantiss_import_private.array_or_empty(axis->'values')) v
  where v->>'id' is not null and exists(select 1 from unnest(string_to_array(raw,';')) token where split_part(token,':',2)=v->>'id');
  if n<>1 or nullif(btrim(selected_value),'') is null then return null; end if;
  result:=result||jsonb_build_object(axis_key,selected_value);
 end loop;
 return nullif(result,'{}'::jsonb);
end $$;
revoke all on function wantiss_import_private.apify_structured_options(jsonb,jsonb) from public,anon,authenticated,service_role;

-- Populate unpriced merchant draft SKU rows from verified, staged Apify facts.
-- Never copy supplier inventory or costs into merchant selling fields.
create function wantiss_import_private.stage_general_apify_variants(p_draft uuid,p_business uuid)
returns bigint language plpgsql set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; facts jsonb; source_rows jsonb; gallery jsonb;
begin
 select * into d from wantiss_import_private.general_drafts where id=p_draft and business_id=p_business for update;
 if not found or d.status not in ('draft','rejected') then return d.revision; end if;
 select apify_snapshot into facts from wantiss_import_private.merchant_manager_sources
 where draft_id=d.id and business_id=d.business_id;
 if facts is null then return d.revision; end if;
 -- Keep provider order, append only explicit supplier SKU images. No arbitrary URLs.
 select coalesce(jsonb_agg(to_jsonb(url) order by ord),'[]'::jsonb) into gallery
 from (select url,min(ord) ord from (
  select value#>>'{}' url,ord from jsonb_array_elements(wantiss_import_private.array_or_empty(facts->'gallery')) with ordinality a(value,ord)
  union all
  select value->>'image_url',1000+ord from jsonb_array_elements(wantiss_import_private.array_or_empty(facts->'skus')) with ordinality a(value,ord)
 ) refs where url ~ '^https://[^[:space:]]+$' and length(url)<=4096 group by url order by min(ord) limit 200) images;
 facts:=jsonb_set(facts,'{gallery}',gallery,true);
 facts:=jsonb_set(facts,'{skus}',coalesce((select jsonb_agg(v||jsonb_build_object('option_values',wantiss_import_private.apify_structured_options(facts,v)) order by ord)
 from jsonb_array_elements(wantiss_import_private.array_or_empty(facts->'skus')) with ordinality a(v,ord)),'[]'::jsonb),true);
 -- Do not overwrite a merchant's nonempty variant list.
 select coalesce(jsonb_agg(jsonb_build_object('id',gen_random_uuid(),'source_sku_id',v->>'source_sku_id',
  'name',coalesce(nullif(v->>'name_en',''),nullif(v->>'name',''),v->>'source_sku_id'),'price_minor',null,'stock',null) order by ord),'[]'::jsonb)
 into source_rows from jsonb_array_elements(wantiss_import_private.array_or_empty(facts->'skus')) with ordinality a(v,ord)
 where nullif(v->>'source_sku_id','') is not null;
 if d.source_facts is distinct from facts or (jsonb_array_length(d.sku_rows)=0 and jsonb_array_length(source_rows)>0) then
  update wantiss_import_private.merchant_manager_sources set apify_snapshot=facts where draft_id=d.id and business_id=d.business_id;
  update wantiss_import_private.general_drafts set source_facts=facts,
   sku_rows=case when jsonb_array_length(sku_rows)=0 then source_rows else sku_rows end,
   revision=revision+1,updated_at=now() where id=d.id returning revision into d.revision;
 end if;
 return d.revision;
end $$;
revoke all on function wantiss_import_private.stage_general_apify_variants(uuid,uuid) from public,anon,authenticated,service_role;

create or replace function public.wantiss_merchant_manager_stage_apify(
  p_access text,p_resource text,p_business uuid,p_key uuid,p_fields jsonb,p_snapshot jsonb
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
  source_platform text:=p_snapshot->>'platform';
  source_id text:=coalesce(p_snapshot->>'source_product_id','');
  shop_listing boolean:=coalesce(source_platform='taobao' and source_id ~ '^0000[A-Za-z0-9_-]{43}$',false);
  facts jsonb;
  created jsonb;
  reference jsonb:='{}'::jsonb;
begin
  if not exists (
    select 1 from wantiss_import_private.merchant_manager_sessions s where access_hash=p_access and resource=p_resource
      and access_expires_at>now() and expires_at>now() and revoked_at is null
      and wantiss_import_private.merchant_manager_allowed(s.user_id,p_business)
  ) then raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501'; end if;
  if p_snapshot is null or coalesce(source_platform,'') not in ('taobao','1688')
     or (not shop_listing and source_id !~ '^[0-9]{1,32}$')
     or jsonb_typeof(p_snapshot->'data') is distinct from 'object' or octet_length(p_snapshot::text)>1900000 then
    raise exception 'INVALID_SUPPLIER_REFERENCE' using errcode='22023';
  end if;

  facts:=wantiss_import_private.normalize_source(p_snapshot)
    || jsonb_build_object('provider_extracted_at',left(p_snapshot#>>'{data,scrapedAt}',64));
  if shop_listing then
    if p_snapshot->>'adapter' is distinct from 'taobao_v1'
       or p_snapshot#>>'{data,itemId}' is distinct from source_id
       or p_snapshot#>'{data,details}' is distinct from 'true'::jsonb
       or coalesce(p_snapshot#>>'{data,shopId}','') !~ '^[0-9]{1,32}$'
       or coalesce(p_snapshot#>>'{data,url}','') !~ '^https://[^[:space:]]+$' then
      raise exception 'INVALID_SUPPLIER_REFERENCE' using errcode='22023';
    end if;
    facts:=facts||jsonb_build_object(
      'supplier_shop_id',p_snapshot#>>'{data,shopId}',
      'supplier_shop_name',left(p_snapshot#>>'{data,shopName}',200),
      'supplier_product_url',left(p_snapshot#>>'{data,url}',4096));
  else
    reference:=jsonb_build_object('source',jsonb_build_object('platform',source_platform,'product_id',source_id));
  end if;

  created:=public.wantiss_merchant_manager_tool(p_access,p_resource,'create_product_draft',p_business,p_key,
    jsonb_build_object('title',coalesce(nullif(facts->>'title_en',''),facts->>'title_original'),
      'description',coalesce(facts->>'description_original',''))
    || (coalesce(p_fields,'{}'::jsonb)-'source') || reference
    || jsonb_build_object('apify_record_hash',encode(sha256(convert_to(p_snapshot::text,'UTF8')),'hex')));
  if shop_listing then
    insert into wantiss_import_private.merchant_manager_sources(
      draft_id,business_id,platform,product_id,apify_snapshot,apify_recorded_at
    ) values((created->>'draft_id')::uuid,p_business,source_platform,source_id,facts,now())
    on conflict(draft_id) do nothing;
  else
    update wantiss_import_private.merchant_manager_sources
      set apify_snapshot=facts,apify_recorded_at=now()
      where draft_id=(created->>'draft_id')::uuid and business_id=p_business and apify_snapshot is null;
  end if;
  created:=created||jsonb_build_object('revision',
    wantiss_import_private.stage_general_apify_variants((created->>'draft_id')::uuid,p_business));
  return created||jsonb_build_object('supplier_warnings',facts->'warnings',
    'supplier_currency',facts->'currency','supplier_price',facts->'price_cny',
    'supplier_minimum_price',facts->'price_min_cny','supplier_maximum_price',facts->'price_max_cny');
end $$;

-- Bind only supplier-backed, uniquely named SKU rows at the authorized publication
-- boundary. Never publishes anything itself or changes inventory/price/payment.
create function wantiss_import_private.link_staged_general_options_on_publish()
returns trigger language plpgsql set search_path='' as $$
declare product uuid; facts jsonb; sku record;
begin
 if new.status<>'published' or old.status='published' then return new; end if;
 select apify_snapshot into facts from wantiss_import_private.merchant_manager_sources where draft_id=new.id and business_id=new.business_id;
 if facts is null then return new; end if;
 select id into product from wantiss_import_private.general_catalogue where draft_id=new.id and business_id=new.business_id and status='published';
 if product is null then return new; end if;
 for sku in
  select cs.id,src->'option_values' opts,src->>'image_url' image_url
  from wantiss_import_private.general_catalogue_skus cs
  join lateral (select v from jsonb_array_elements(new.sku_rows) a(v) where v->>'name'=cs.name and v->>'source_sku_id' is not null
   and (select count(*) from jsonb_array_elements(new.sku_rows) r where r->>'name'=cs.name)=1) draft_row on true
  join lateral (select x src from jsonb_array_elements(wantiss_import_private.array_or_empty(facts->'skus')) x where x->>'source_sku_id'=draft_row.v->>'source_sku_id') s on true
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
end $$;
revoke all on function wantiss_import_private.link_staged_general_options_on_publish() from public,anon,authenticated,service_role;
create trigger general_staged_apify_variant_media_on_publish after update of status on wantiss_import_private.general_drafts
 for each row execute function wantiss_import_private.link_staged_general_options_on_publish();
