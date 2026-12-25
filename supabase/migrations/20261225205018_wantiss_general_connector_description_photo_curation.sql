-- Narrow connector operation for curation of recorded, non-appearance supplier description images.
-- Reuse OAuth authorization, General media revision checks, and the existing operation journal.
create or replace function public.wantiss_merchant_manager_remove_description_photo(
  p_access text,p_resource text,p_business uuid,p_key uuid,p_draft uuid,p_revision bigint,p_media uuid
) returns jsonb
language plpgsql security definer set search_path to ''
as $function$
declare
  actor uuid;
  current_draft jsonb;
  digest bytea;
  previous wantiss_import_private.merchant_manager_operations%rowtype;
  remaining uuid[];
  next_revision bigint;
  result jsonb;
begin
  if p_business is null or p_key is null or p_draft is null or p_media is null or p_revision is null or p_revision < 1 then
    raise exception 'GENERAL_INVALID_MEDIA_ORDER' using errcode='22023';
  end if;
  -- This invokes the existing OAuth session/resource/workspace gate and sets the
  -- authenticated actor claims exactly as every other merchant manager operation.
  actor := (public.wantiss_merchant_manager_tool(p_access,p_resource,'media_actor',p_business,null,
    jsonb_build_object('draft_id',p_draft))->>'actor')::uuid;
  if actor is null then raise exception 'MANAGER_NOT_AUTHORIZED' using errcode='42501'; end if;
  perform 1 from public.businesses where id=p_business for update;
  digest := sha256(convert_to(jsonb_build_object('draft_id',p_draft,'revision',p_revision,'media_id',p_media)::text,'UTF8'));
  select * into previous from wantiss_import_private.merchant_manager_operations
    where user_id=actor and business_id=p_business and operation_key=p_key;
  if found then
    if previous.operation <> 'remove_source_description_photo' or previous.request_hash is distinct from digest then
      raise exception 'MANAGER_IDEMPOTENCY_CONFLICT' using errcode='22023';
    end if;
    return previous.result;
  end if;
  -- Lock the exact private draft, and then obtain the existing ready-source resolver.
  perform 1 from wantiss_import_private.general_drafts
    where id=p_draft and business_id=p_business and revision=p_revision and status in ('draft','rejected') for update;
  if not found then raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001'; end if;
  current_draft := public.wantiss_merchant_manager_tool(p_access,p_resource,'get_product_draft',p_business,null,
    jsonb_build_object('draft_id',p_draft));
  if jsonb_typeof(current_draft->'source_facts'->'description_images') is distinct from 'array'
    or jsonb_typeof(current_draft->'source_facts'->'gallery') is distinct from 'array'
    or jsonb_typeof(current_draft->'source_facts'->'skus') is distinct from 'array'
    or jsonb_typeof(current_draft->'stored_sources') is distinct from 'object'
    or jsonb_typeof(current_draft->'photo_order') is distinct from 'array'
    or current_draft->'photo_order'->>0 = p_media::text
    or not exists(select 1 from jsonb_array_elements_text(current_draft->'source_facts'->'description_images') as u(url)
      where current_draft->'stored_sources'->>u.url=p_media::text)
    or exists(select 1 from jsonb_array_elements_text(current_draft->'source_facts'->'gallery') as u(url)
      where current_draft->'stored_sources'->>u.url=p_media::text)
    or exists(select 1 from jsonb_array_elements(current_draft->'source_facts'->'skus') as s(value)
      where current_draft->'stored_sources'->>(s.value->>'image_url')=p_media::text)
    or not exists(select 1 from jsonb_array_elements_text(current_draft->'photo_order') as u(media)
      where u.media=p_media::text) then
    raise exception 'GENERAL_PROTECTED_MEDIA' using errcode='22023';
  end if;
  select array_agg(u.media::uuid order by u.ord) into remaining
    from jsonb_array_elements_text(current_draft->'photo_order') with ordinality as u(media,ord)
    where u.media<>p_media::text;
  if coalesce(cardinality(remaining),0)<1 then raise exception 'GENERAL_PROTECTED_MEDIA' using errcode='22023'; end if;
  -- The canonical RPC soft-removes ready media; the source facts and SKU mapping
  -- are unchanged. The order RPC validates the complete remaining ready-ID set.
  next_revision := public.wantiss_general_remove_media(p_business,p_draft,p_media,p_revision);
  next_revision := public.wantiss_general_order_media(p_business,p_draft,next_revision,remaining);
  result := jsonb_build_object('draft_id',p_draft,'removed_photo_id',p_media,
    'revision',next_revision,'ordered_photos',cardinality(remaining));
  insert into wantiss_import_private.merchant_manager_operations(
    user_id,business_id,operation_key,operation,request_hash,result)
    values(actor,p_business,p_key,'remove_source_description_photo',digest,result);
  return result;
end
$function$;
revoke all on function public.wantiss_merchant_manager_remove_description_photo(text,text,uuid,uuid,uuid,bigint,uuid) from public,anon,authenticated;
grant execute on function public.wantiss_merchant_manager_remove_description_photo(text,text,uuid,uuid,uuid,bigint,uuid) to service_role;
do $test$
begin
  if has_function_privilege('anon','public.wantiss_merchant_manager_remove_description_photo(text,text,uuid,uuid,uuid,bigint,uuid)','execute')
    or has_function_privilege('authenticated','public.wantiss_merchant_manager_remove_description_photo(text,text,uuid,uuid,uuid,bigint,uuid)','execute')
    or not has_function_privilege('service_role','public.wantiss_merchant_manager_remove_description_photo(text,text,uuid,uuid,uuid,bigint,uuid)','execute') then
    raise exception 'description photo operation grants incorrect';
  end if;
  begin
    perform public.wantiss_merchant_manager_remove_description_photo('invalid-test-token','invalid-test-resource',
      '00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',
      '00000000-0000-4000-8000-000000000003',1,'00000000-0000-4000-8000-000000000004');
    raise exception 'invalid OAuth session unexpectedly accepted';
  exception when insufficient_privilege then null;
  end;
end
$test$;
