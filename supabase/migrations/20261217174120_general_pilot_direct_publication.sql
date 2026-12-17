-- Direct publication is an explicit option on a named, expiring General pilot grant.
-- General merchants outside the pilot still use the existing moderation workflow.
alter table wantiss_import_private.general_catalogue_pilot_grants
  add column merchant_direct_publication boolean not null default false;
alter table wantiss_import_private.general_catalogue_pilot_grants
  add constraint catalogue_direct_publication_requires_publish
  check (not merchant_direct_publication or capability='publish');

create function wantiss_import_private.catalogue_pilot_can_publish_directly(
  p_business uuid,p_market uuid,p_actor uuid
) returns boolean language sql stable set search_path='' as $$
  select wantiss_import_private.catalogue_pilot_can_publish(p_business,p_market,p_actor)
    and exists (
      select 1 from wantiss_import_private.general_catalogue_pilot_grants
      where business_id=p_business and market_id=p_market and user_id=p_actor
        and capability='publish' and merchant_direct_publication and revoked_at is null and expires_at>now()
    )
$$;
revoke all on function wantiss_import_private.catalogue_pilot_can_publish_directly(uuid,uuid,uuid)
  from public,anon,authenticated,service_role;

-- An explicitly direct-published pilot listing has no staff approval to reference.
alter table wantiss_import_private.general_catalogue alter column approved_review_id drop not null;

create or replace function public.wantiss_general_publish(p_business_id uuid,p_draft_id uuid,p_revision bigint)
returns uuid language plpgsql security definer set search_path='' as $$
declare
  draft wantiss_import_private.general_drafts%rowtype;
  product wantiss_import_private.general_catalogue%rowtype;
  prior_review uuid;
  product_id uuid;
  is_pilot boolean;
  direct_publication boolean;
begin
  if not wantiss_import_private.general_member(p_business_id,auth.uid()) then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
  perform 1 from wantiss_import_private.settings where singleton for update;
  select * into draft from wantiss_import_private.general_drafts
   where id=p_draft_id and business_id=p_business_id for update;
  if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
  if not wantiss_import_private.catalogue_publication_allowed(p_business_id,draft.market_id,draft.id,auth.uid()) then
    raise exception 'GENERAL_PUBLICATION_DISABLED' using errcode='55000';
  end if;

  direct_publication := wantiss_import_private.catalogue_pilot_can_publish_directly(
    p_business_id,draft.market_id,auth.uid()
  );
  select * into product from wantiss_import_private.general_catalogue where draft_id=draft.id for update;
  if product.status='suspended' or draft.status='rejected' then
    raise exception 'GENERAL_PUBLICATION_RESTRICTED' using errcode='42501';
  end if;
  if draft.status='published' and product.status='published' then return product.id; end if;
  if not direct_publication and draft.status<>'approved' then
    raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501';
  end if;
  if draft.revision is distinct from p_revision or draft.status not in ('draft','submitted','approved')
    or (product.id is not null and product.status<>'withdrawn') then
    raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';
  end if;
  if btrim(draft.title)='' or btrim(draft.description)='' or draft.category is null
    or draft.currency is null or draft.price_minor is null or draft.market_id is null or not draft.rights_confirmed
    or not exists(select 1 from public.wantiss_shopping_markets where market_id=draft.market_id and is_listed)
    or not exists(select 1 from wantiss_import_private.general_media where draft_id=draft.id and state='ready')
    or exists(select 1 from wantiss_import_private.general_media where draft_id=draft.id and state='reserved')
    or (jsonb_array_length(draft.sku_rows)=0 and draft.stock is null)
    or exists(select 1 from jsonb_array_elements(draft.sku_rows) sku where sku->>'price_minor' is null or sku->>'stock' is null) then
    raise exception 'GENERAL_PRODUCT_INCOMPLETE' using errcode='22023';
  end if;
  if draft.status='approved' then
    select id into prior_review from wantiss_import_private.general_reviews
    where draft_id=draft.id and review_revision=draft.revision-1 and status='approved';
  end if;
  if not direct_publication and prior_review is null then
    raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501';
  end if;
  is_pilot := direct_publication or exists(select 1 from wantiss_import_private.general_catalogue_pilot_grants
    where business_id=p_business_id and capability='publish');

  if product.id is not null then
    product_id:=product.id;
    update wantiss_import_private.general_catalogue_skus set active=false where general_catalogue_skus.product_id=product.id;
    delete from wantiss_import_private.general_catalogue_media where general_catalogue_media.product_id=product.id;
    update wantiss_import_private.general_catalogue
    set pilot_only=pilot_only or is_pilot,approved_review_id=prior_review,market_id=draft.market_id,
      title=draft.title,description=draft.description,category=draft.category,currency=draft.currency,
      price_minor=draft.price_minor,compare_at_minor=draft.compare_at_minor,weight_grams=draft.weight_grams,
      status='published',published_at=now(),updated_at=now()
    where id=product.id;
  else
    insert into wantiss_import_private.general_catalogue(
      business_id,draft_id,approved_review_id,market_id,title,description,category,currency,
      price_minor,compare_at_minor,weight_grams,pilot_only
    ) values (
      draft.business_id,draft.id,prior_review,draft.market_id,draft.title,draft.description,draft.category,draft.currency,
      draft.price_minor,draft.compare_at_minor,draft.weight_grams,is_pilot
    ) returning id into product_id;
  end if;

  if jsonb_array_length(draft.sku_rows)=0 then
    insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory)
    values(gen_random_uuid(),product_id,'Standard',draft.price_minor,draft.stock);
  else
    insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory)
    select gen_random_uuid(),product_id,sku->>'name',(sku->>'price_minor')::bigint,(sku->>'stock')::integer
      from jsonb_array_elements(draft.sku_rows) sku;
  end if;
  insert into wantiss_import_private.general_catalogue_media(product_id,media_id,position)
  select product_id,id,row_number() over(order by array_position(draft.photo_order,id),created_at,id)
  from wantiss_import_private.general_media where draft_id=draft.id and state='ready';
  update wantiss_import_private.general_reviews set status='withdrawn',decided_at=now()
    where draft_id=draft.id and status='submitted';
  update wantiss_import_private.general_drafts set status='published',revision=revision+1,updated_at=now() where id=draft.id;
  return product_id;
end $$;


create or replace function public.wantiss_general_get_draft(p_business_id uuid,p_draft_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 return wantiss_import_private.draft_view(d)||jsonb_build_object(
 'latest_refresh',(select jsonb_build_object('source_facts',source_facts,'fetched_at',fetched_at) from wantiss_import_private.general_refresh_results where draft_id=d.id order by fetched_at desc,job_id desc limit 1),'publication_enabled',wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,auth.uid()),
 'merchant_direct_publication',wantiss_import_private.catalogue_pilot_can_publish_directly(p_business_id,d.market_id,auth.uid()),
 'photo_upload_enabled',wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,auth.uid())
   or (d.platform is null and d.market_id is not null and wantiss_import_private.merchant_manager_allowed(auth.uid(),p_business_id)),
 'product_id',(select id from wantiss_import_private.general_catalogue where draft_id=d.id),'published_skus',coalesce((select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'stock',k.inventory,'active',k.active)) from wantiss_import_private.general_catalogue_skus k join wantiss_import_private.general_catalogue c on c.id=k.product_id where c.draft_id=d.id and k.active),'[]'),
 'review_reason',(select reason from wantiss_import_private.general_reviews where draft_id=d.id order by created_at desc,id desc limit 1));
end $$;
