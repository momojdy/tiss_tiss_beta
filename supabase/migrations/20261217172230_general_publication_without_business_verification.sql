-- General listing ownership and product moderation do not require a verified business badge.
-- Restricted workspaces remain excluded. Import, payment and pilot settings are independent.
create or replace function wantiss_import_private.catalogue_pilot_can_publish(p_business uuid, p_market uuid, p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from wantiss_import_private.general_catalogue_pilot_grants g
    where g.business_id=p_business and g.market_id=p_market and g.user_id=p_actor
      and g.capability='publish' and g.revoked_at is null and g.expires_at>now()
  )
  and wantiss_import_private.general_member(p_business,p_actor)
$$;

create or replace function wantiss_import_private.catalogue_visible(p_product uuid, p_market uuid, p_actor uuid)
returns boolean language sql stable set search_path='' as $$
  select exists (
    select 1 from wantiss_import_private.general_catalogue c
    join public.businesses b on b.id=c.business_id
    join public.wantiss_shopping_markets m on m.market_id=c.market_id
    join wantiss_import_private.settings s on s.singleton
    join public.business_features f on f.business_id=c.business_id and f.feature='general' and f.status='active'
    where c.id=p_product and c.market_id=p_market and c.status='published'
      and b.verification<>'restricted' and m.is_listed
      and case when c.pilot_only
        then wantiss_import_private.catalogue_pilot_can_browse(b.id,p_market,p_actor)
        else s.catalogue_enabled end
      and exists(select 1 from public.business_members where business_id=b.id and role='owner')
      and not exists(
        select 1 from public.business_members where business_id=b.id and role='owner'
          and not wantiss_import_private.account_allowed(user_id)
      )
  )
$$;

create or replace function public.wantiss_general_submit_product(p_business_id uuid,p_draft_id uuid,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id for update;
 if not found or d.revision is distinct from p_revision or d.status not in ('draft','rejected') then raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001'; end if;
 if btrim(d.title)='' or btrim(d.description)='' or d.category is null or d.currency is null or d.price_minor is null or d.market_id is null or not d.rights_confirmed
 or not exists(select 1 from public.wantiss_shopping_markets where market_id=d.market_id and is_listed)
 or not exists(select 1 from wantiss_import_private.general_media where draft_id=d.id and state='ready')
 or exists(select 1 from wantiss_import_private.general_media where draft_id=d.id and state='reserved')
 or (jsonb_array_length(d.sku_rows)=0 and d.stock is null)
 or exists(select 1 from jsonb_array_elements(d.sku_rows) x where x->>'price_minor' is null or x->>'stock' is null)
 then raise exception 'GENERAL_PRODUCT_INCOMPLETE' using errcode='22023'; end if;
 insert into wantiss_import_private.general_reviews(draft_id,review_revision,status) values(d.id,d.revision,'submitted');
 update wantiss_import_private.general_drafts set status='submitted',updated_at=now() where id=d.id returning * into d;
 return wantiss_import_private.draft_view(d);
end $$;

create or replace function public.wantiss_general_publish(p_business_id uuid,p_draft_id uuid,p_revision bigint) returns uuid
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; r uuid; pid uuid; pilot boolean;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_drafts where id=p_draft_id and business_id=p_business_id for update;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 if not wantiss_import_private.catalogue_publication_allowed(p_business_id,d.market_id,d.id,auth.uid()) then
  raise exception 'GENERAL_PUBLICATION_DISABLED' using errcode='55000';
 end if;
 pilot := exists (
  select 1 from wantiss_import_private.general_catalogue_pilot_grants
  where business_id=p_business_id and capability='publish'
 );
 if d.status='published' then select id into pid from wantiss_import_private.general_catalogue where draft_id=d.id; return pid; end if;
 if d.revision is distinct from p_revision or d.status<>'approved' or not d.rights_confirmed or not exists(select 1 from public.wantiss_shopping_markets where market_id=d.market_id and is_listed) then raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501'; end if;
 select id into r from wantiss_import_private.general_reviews where draft_id=d.id and review_revision=d.revision-1 and status='approved';
 if not found then raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501'; end if;
 select id into pid from wantiss_import_private.general_catalogue where draft_id=d.id and status='withdrawn' for update;
 if found then
  update wantiss_import_private.general_catalogue_skus set active=false where product_id=pid;
  delete from wantiss_import_private.general_catalogue_media where product_id=pid;
  update wantiss_import_private.general_catalogue set pilot_only=pilot_only or pilot,approved_review_id=r,market_id=d.market_id,title=d.title,description=d.description,category=d.category,currency=d.currency,price_minor=d.price_minor,compare_at_minor=d.compare_at_minor,weight_grams=d.weight_grams,status='published',published_at=now(),updated_at=now() where id=pid;
 else
 insert into wantiss_import_private.general_catalogue(business_id,draft_id,approved_review_id,market_id,title,description,category,currency,price_minor,compare_at_minor,weight_grams,pilot_only)
 values(d.business_id,d.id,r,d.market_id,d.title,d.description,d.category,d.currency,d.price_minor,d.compare_at_minor,d.weight_grams,pilot) returning id into pid;
 end if;
 if jsonb_array_length(d.sku_rows)=0 then
  insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory) values(gen_random_uuid(),pid,'Standard',d.price_minor,d.stock);
 else
  insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory)
  select gen_random_uuid(),pid,x->>'name',(x->>'price_minor')::bigint,(x->>'stock')::integer from jsonb_array_elements(d.sku_rows) x;
 end if;
 insert into wantiss_import_private.general_catalogue_media(product_id,media_id,position) select pid,id,row_number() over(order by array_position(d.photo_order,id),created_at,id) from wantiss_import_private.general_media where draft_id=d.id and state='ready';
 if not found then raise exception 'GENERAL_PRODUCT_INCOMPLETE' using errcode='22023'; end if;
 update wantiss_import_private.general_drafts set status='published',revision=revision+1,updated_at=now() where id=d.id;
 return pid;
end $$;

create or replace function public.wantiss_general_reopen_published(p_business_id uuid,p_draft_id uuid,p_revision bigint) returns bigint
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;c wantiss_import_private.general_catalogue%rowtype;rev bigint;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_drafts where id=p_draft_id and business_id=p_business_id for update;
 select * into c from wantiss_import_private.general_catalogue where draft_id=d.id for update;
 if d.id is null or c.id is null or c.status not in ('published','withdrawn') or d.status not in ('published','withdrawn') or d.revision is distinct from p_revision then raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';end if;
 if exists(select 1 from wantiss_import_private.general_catalogue_skus where product_id=c.id and reserved>0) or exists(select 1 from wantiss_import_private.general_order_lines l join wantiss_import_private.general_orders o on o.id=l.order_id join wantiss_import_private.general_catalogue_skus k on k.id=l.sku_id where k.product_id=c.id and (o.state in ('payment_pending','awaiting_acceptance','accepted','shipped','return_requested') or o.payment_state in ('refund_pending','disputed') or (o.state='delivered' and o.settle_after>now()))) then raise exception 'GENERAL_ACTIVE_ORDERS' using errcode='55000';end if;
 update wantiss_import_private.general_catalogue set status='withdrawn',updated_at=now() where id=c.id;
 update wantiss_import_private.general_drafts set status='draft',revision=revision+1,stock=null,sku_rows=coalesce((select jsonb_agg(x||'{"stock":null}'::jsonb) from jsonb_array_elements(d.sku_rows)x),'[]'),updated_at=now() where id=d.id returning revision into rev;
 return rev;
end $$;
