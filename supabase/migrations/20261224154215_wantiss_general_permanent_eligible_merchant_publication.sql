-- Open the ordinary General catalogue to eligible merchants. Keep moderation,
-- explicit revocations, existing pilot privacy, and all payment/import gates.
CREATE OR REPLACE FUNCTION public.wantiss_merchant_manager_prepare_pilot_market(p_access text, p_resource text, p_business uuid, p_draft uuid, p_revision bigint, p_market uuid)
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  actor uuid;
  d wantiss_import_private.general_drafts%rowtype;
  c wantiss_import_private.general_catalogue%rowtype;
begin
  select s.user_id into actor from wantiss_import_private.merchant_manager_sessions s
  where s.access_hash=p_access and s.resource=p_resource and s.access_expires_at>now()
    and s.expires_at>now() and s.revoked_at is null;
  if actor is null or not wantiss_import_private.merchant_manager_allowed(actor,p_business)
     or not wantiss_import_private.catalogue_pilot_can_publish_directly(p_business,p_market,actor)
     or not exists (
       select 1 from wantiss_import_private.general_catalogue_pilot_grants g
       where g.business_id=p_business and g.market_id=p_market and g.user_id=actor
         and g.capability='publish' and g.revoked_at is null and not g.public_catalogue
     ) then
    raise exception 'GENERAL_PUBLICATION_DISABLED' using errcode='42501';
  end if;

  select * into d from wantiss_import_private.general_drafts where id=p_draft and business_id=p_business;
  if not found or d.revision is distinct from p_revision then
    raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';
  end if;
  if d.status='draft' then return d.revision; end if;
  if d.status<>'published' or d.market_id is not distinct from p_market then
    raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';
  end if;

  perform 1 from wantiss_import_private.settings where singleton for update;
  select * into c from wantiss_import_private.general_catalogue where draft_id=d.id and business_id=p_business for update;
  if not found or c.status<>'published' or not c.pilot_only then
    raise exception 'GENERAL_PUBLICATION_RESTRICTED' using errcode='42501';
  end if;
  perform 1 from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active for update;
  if exists(select 1 from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active
     and (k.inventory<>0 or k.reserved<>0)) then
    raise exception 'GENERAL_ACTIVE_INVENTORY' using errcode='55000';
  end if;
  perform set_config('request.jwt.claim.sub',actor::text,true);
  perform set_config('request.jwt.claims',jsonb_build_object('sub',actor,'role','authenticated')::text,true);
  return public.wantiss_general_reopen_published(p_business,p_draft,p_revision);
end $function$;

CREATE OR REPLACE FUNCTION wantiss_import_private.catalogue_pilot_can_publish(p_business uuid, p_market uuid, p_actor uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from wantiss_import_private.general_catalogue_pilot_grants g
    where g.business_id=p_business and g.market_id=p_market and g.user_id=p_actor
      and g.capability='publish' and g.revoked_at is null
  )
  and wantiss_import_private.general_member(p_business,p_actor)
$function$;

CREATE OR REPLACE FUNCTION wantiss_import_private.catalogue_pilot_can_publish_directly(p_business uuid, p_market uuid, p_actor uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select wantiss_import_private.catalogue_pilot_can_publish(p_business,p_market,p_actor)
    and exists (
      select 1 from wantiss_import_private.general_catalogue_pilot_grants
      where business_id=p_business and market_id=p_market and user_id=p_actor
        and capability='publish' and merchant_direct_publication and revoked_at is null
    )
$function$;

CREATE OR REPLACE FUNCTION wantiss_import_private.catalogue_public_grant(p_business uuid, p_market uuid, p_reviewed boolean)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select exists (
    select 1 from wantiss_import_private.general_catalogue_pilot_grants g
    where g.business_id=p_business and g.market_id=p_market
      and g.public_catalogue and g.revoked_at is null
      and (p_reviewed or g.merchant_direct_publication)
      and wantiss_import_private.catalogue_pilot_can_publish(g.business_id,g.market_id,g.user_id)
  )
$function$;

CREATE OR REPLACE FUNCTION wantiss_import_private.general_pilot_gallery_allowed(p_business uuid, p_draft uuid, p_actor uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 select wantiss_import_private.merchant_manager_allowed(p_actor,p_business) and exists (
   select 1 from wantiss_import_private.general_drafts d
   join wantiss_import_private.general_catalogue c on c.draft_id=d.id and c.business_id=d.business_id
   where d.id=p_draft and d.business_id=p_business and d.status='published' and d.rights_confirmed
     and c.status='published' and c.pilot_only and c.market_id=d.market_id
     and wantiss_import_private.catalogue_pilot_can_publish_directly(p_business,c.market_id,p_actor)
     and exists (
       select 1 from wantiss_import_private.general_catalogue_pilot_grants g
       where g.business_id=p_business and g.market_id=c.market_id and g.user_id=p_actor and g.capability='publish'
         and g.revoked_at is null and not g.public_catalogue
     )
     and not exists (
       select 1 from wantiss_import_private.general_catalogue_pilot_grants g
       where g.business_id=p_business and g.market_id=c.market_id and g.capability='publish'
         and g.revoked_at is null and g.public_catalogue
     )
     and not exists (
       select 1 from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id and k.active
         and (k.inventory<>0 or k.reserved<>0)
     )
 );
$function$;

CREATE OR REPLACE FUNCTION wantiss_import_private.record_general_publication(p_draft uuid, p_market uuid DEFAULT NULL::uuid)
 RETURNS void
 LANGUAGE sql
 SET search_path TO ''
AS $function$
  insert into wantiss_import_private.general_publications(product_id, market_id, browse_without_delivery)
  select c.id, g.market_id, bool_or(g.browse_without_delivery and g.merchant_direct_publication)
  from wantiss_import_private.general_catalogue c
  join wantiss_import_private.general_catalogue_pilot_grants g on g.business_id=c.business_id
  where c.draft_id=p_draft and c.status='published' and c.pilot_only
    and (p_market is null or g.market_id=p_market)
    and (c.market_id=g.market_id or exists (
      select 1 from wantiss_import_private.general_listing_markets lm
      where lm.draft_id=c.draft_id and lm.market_id=g.market_id
    ))
    and g.capability='publish' and g.public_catalogue and g.revoked_at is null
    and (g.merchant_direct_publication or exists (
      select 1 from wantiss_import_private.general_reviews r
      where r.id=c.approved_review_id and r.draft_id=c.draft_id and r.status='approved'
    ))
    and wantiss_import_private.catalogue_pilot_can_publish(g.business_id,g.market_id,g.user_id)
  group by c.id,g.market_id
  on conflict (product_id,market_id) do update set
    browse_without_delivery=general_publications.browse_without_delivery or excluded.browse_without_delivery
$function$;

CREATE OR REPLACE FUNCTION wantiss_import_private.catalogue_publication_allowed(p_business uuid, p_market uuid, p_draft uuid, p_actor uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
  select wantiss_import_private.general_member(p_business,p_actor)
    and exists(select 1 from public.wantiss_shopping_markets where market_id=p_market and is_listed)
    and (coalesce((select catalogue_enabled from wantiss_import_private.settings where singleton),false)
      or wantiss_import_private.catalogue_pilot_can_publish(p_business,p_market,p_actor))
$function$;

CREATE OR REPLACE FUNCTION public.wantiss_general_publish(p_business_id uuid, p_draft_id uuid, p_revision bigint)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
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
  -- Pending verification is allowed by general_member. Eligibility, review,
  -- rights, complete inventory and active owner checks still apply.
  if draft.rights_confirmed is not true then raise exception 'GENERAL_PHOTO_RIGHTS_REQUIRED' using errcode='22023'; end if;
  if exists(select from wantiss_import_private.general_media where draft_id=draft.id and state='reserved') then
    raise exception 'GENERAL_UPLOAD_IN_PROGRESS' using errcode='55000';
  end if;
  if not exists(select from wantiss_import_private.general_media where draft_id=draft.id and state='ready') then
    raise exception 'GENERAL_PHOTO_REQUIRED' using errcode='22023';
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
  is_pilot := direct_publication or (
    not coalesce((select catalogue_enabled from wantiss_import_private.settings where singleton),false)
    and exists(select 1 from wantiss_import_private.general_catalogue_pilot_grants
      where business_id=p_business_id and capability='publish'));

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
end $function$;
-- Existing publisher grants retain the same business, account, market and
-- capability, but are permanent until revoked. Buyer grants are unchanged.
update wantiss_import_private.general_catalogue_pilot_grants
set expires_at='infinity'::timestamptz
where capability='publish' and revoked_at is null;
update wantiss_import_private.settings set catalogue_enabled=true,updated_at=now()
where singleton and not catalogue_enabled;

DO $test$
DECLARE n integer;
BEGIN
 SELECT count(*) INTO n FROM public.businesses b
 WHERE exists (select 1 from public.business_members m where m.business_id=b.id and wantiss_import_private.general_member(b.id,m.user_id))
 AND exists(select 1 from public.wantiss_shopping_markets m where m.is_listed);
 IF n=0 THEN RAISE EXCEPTION 'missing active shops'; END IF;
 IF EXISTS (
   SELECT 1 FROM public.businesses b JOIN public.business_members bm ON bm.business_id=b.id
   CROSS JOIN public.wantiss_shopping_markets m
   WHERE m.is_listed AND wantiss_import_private.general_member(b.id,bm.user_id)
   AND NOT wantiss_import_private.catalogue_publication_allowed(b.id,m.market_id,NULL,bm.user_id)
 ) THEN RAISE EXCEPTION 'eligible merchant denied'; END IF;
 IF EXISTS (
   SELECT 1 FROM public.businesses b CROSS JOIN public.wantiss_shopping_markets m
   WHERE m.is_listed AND wantiss_import_private.catalogue_publication_allowed(b.id,m.market_id,NULL,NULL::uuid)
 ) THEN RAISE EXCEPTION 'anonymous publication allowed'; END IF;
 IF EXISTS (
   SELECT 1 FROM public.businesses b JOIN public.business_members bm ON bm.business_id=b.id
   CROSS JOIN public.wantiss_shopping_markets m
   WHERE m.is_listed AND NOT wantiss_import_private.general_member(b.id,bm.user_id)
   AND wantiss_import_private.catalogue_publication_allowed(b.id,m.market_id,NULL,bm.user_id)
 ) THEN RAISE EXCEPTION 'ineligible member publication allowed'; END IF;
 IF EXISTS (SELECT 1 FROM wantiss_import_private.general_catalogue_pilot_grants WHERE capability='publish' AND revoked_at IS NULL AND expires_at<>'infinity'::timestamptz)
 THEN RAISE EXCEPTION 'finite publication grant remains'; END IF;
 IF EXISTS (SELECT 1 FROM wantiss_import_private.general_catalogue_pilot_grants g WHERE g.capability='publish' AND g.revoked_at IS NOT NULL AND wantiss_import_private.catalogue_pilot_can_publish(g.business_id,g.market_id,g.user_id)) THEN RAISE EXCEPTION 'revoked direct grant reactivated'; END IF;
 IF EXISTS (SELECT 1 FROM wantiss_import_private.settings WHERE singleton AND (not catalogue_enabled or checkout_enabled or billing_enabled or general_wallet_enabled or general_card_enabled or general_settlement_enabled or imports_enabled or general_group_checkout_enabled or general_voucher_checkout_enabled)) THEN RAISE EXCEPTION 'unexpected feature switch'; END IF;
END $test$;
