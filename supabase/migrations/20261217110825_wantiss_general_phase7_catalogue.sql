-- Phase 7 catalogue authority and moderation. All publication and checkout remain OFF.
alter table wantiss_import_private.settings add column catalogue_enabled boolean not null default false,
 add column checkout_enabled boolean not null default false,
 add column general_commission_bps integer not null default 1000 check(general_commission_bps between 0 and 10000);
create table wantiss_import_private.general_reviews (
 id uuid primary key default gen_random_uuid(),
 draft_id uuid not null references wantiss_import_private.general_drafts(id),
 review_revision bigint not null,
 status text not null check(status in ('submitted','approved','rejected','withdrawn')),
 reviewed_by uuid references auth.users(id) on delete set null,
 reason text check(length(reason) between 3 and 500),
 created_at timestamptz not null default now(), decided_at timestamptz,
 unique(draft_id,review_revision)
);
create index general_review_queue on wantiss_import_private.general_reviews(status,created_at,id);
create index general_review_reviewer on wantiss_import_private.general_reviews(reviewed_by);
create table wantiss_import_private.general_catalogue (
 id uuid primary key default gen_random_uuid(),
 business_id uuid not null references public.businesses(id),
 draft_id uuid not null unique references wantiss_import_private.general_drafts(id),
 approved_review_id uuid not null unique references wantiss_import_private.general_reviews(id),
 market_id uuid not null references public.wantiss_shopping_markets(market_id),
 title text not null, description text not null, category text not null,
 currency text not null check(currency in ('USD','HTG','DOP','PHP','CAD')),
 price_minor bigint not null check(price_minor>0),
 compare_at_minor bigint check(compare_at_minor>=price_minor),
 weight_grams integer check(weight_grams>0),
 status text not null default 'published' check(status in ('published','withdrawn','suspended')),
 published_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index general_catalogue_market on wantiss_import_private.general_catalogue(market_id,status,published_at desc,id);
create index general_catalogue_business on wantiss_import_private.general_catalogue(business_id,status);
create table wantiss_import_private.general_catalogue_skus (
 id uuid primary key, product_id uuid not null references wantiss_import_private.general_catalogue(id), name text not null,
 price_minor bigint not null check(price_minor>0), inventory integer not null check(inventory>=0),
 reserved integer not null default 0 check(reserved between 0 and inventory), unique(product_id,id)
);
create index general_catalogue_sku_product on wantiss_import_private.general_catalogue_skus(product_id);
create table wantiss_import_private.general_catalogue_media (
 product_id uuid not null references wantiss_import_private.general_catalogue(id),
 media_id uuid not null references wantiss_import_private.general_media(id), position integer not null check(position between 1 and 24),
 primary key(product_id,media_id),unique(product_id,position)
);
create index general_catalogue_media_ref on wantiss_import_private.general_catalogue_media(media_id);
alter table wantiss_import_private.general_reviews enable row level security;
alter table wantiss_import_private.general_catalogue enable row level security;
alter table wantiss_import_private.general_catalogue_skus enable row level security;
alter table wantiss_import_private.general_catalogue_media enable row level security;
revoke all on wantiss_import_private.general_reviews,wantiss_import_private.general_catalogue,wantiss_import_private.general_catalogue_skus,wantiss_import_private.general_catalogue_media from public,anon,authenticated,service_role;

create function public.wantiss_general_markets() returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',market_id,'name',display_name,'country_code',country_code) order by sort_order,market_id),'[]') from public.wantiss_shopping_markets where is_listed
$$;
create function public.wantiss_general_submit_product(p_business_id uuid,p_draft_id uuid,p_revision bigint) returns jsonb
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) or not wantiss_import_private.member_allowed(p_business_id,auth.uid(),false) then raise exception 'GENERAL_VERIFIED_BUSINESS_REQUIRED' using errcode='42501'; end if;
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
create function public.wantiss_general_admin_review_queue(p_offset integer default 0,p_limit integer default 25) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','view');
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(z) order by z.created_at,z.id) from (
 select r.id,r.draft_id,r.review_revision,r.status,r.created_at,r.reason,d.business_id,b.name business_name,d.title,d.description,d.category,d.currency,d.price_minor,d.compare_at_minor,d.stock,(select coalesce(jsonb_agg(x-'source_sku_id'),'[]') from jsonb_array_elements(d.sku_rows) x) as skus,
 jsonb_array_length(d.sku_rows) sku_count,d.rights_confirmed,d.market_id,d.weight_grams
 from wantiss_import_private.general_reviews r join wantiss_import_private.general_drafts d on d.id=r.draft_id join public.businesses b on b.id=d.business_id
 where r.status='submitted' order by r.created_at,r.id offset p_offset limit p_limit) z),'[]');
end $$;
-- Reviewers need actual approved-tenant media, not supplier hotlinks. Service-only access via authenticated worker.
create function public.wantiss_general_review_media(p_actor uuid,p_review_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d uuid;
begin
 if not wantiss_import_private.account_allowed(p_actor) or not exists(select 1 from public.wantiss_admin_staff s join auth.users u on u.id=s.user_id
 where s.user_id=p_actor and s.status='active' and u.email_confirmed_at is not null and (s.invitation_expires_at is null or s.invitation_expires_at>now()) and (s.invited_at is null or s.invitation_expires_at is null)
 and (s.role='super_admin' or exists(select 1 from public.wantiss_admin_permission_grants g where g.staff_user_id=s.user_id and g.permission_key='importer.moderation.review' and g.revoked_at is null and (g.expires_at is null or g.expires_at>now()))))
 then raise exception 'GENERAL_REVIEW_NOT_AUTHORIZED' using errcode='42501'; end if;
 select draft_id into d from wantiss_import_private.general_reviews where id=p_review_id and status='submitted';
 if not found then raise exception 'GENERAL_REVIEW_NOT_FOUND' using errcode='P0002'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',id,'path',object_path,'width',width,'height',height) order by created_at,id) from wantiss_import_private.general_media where draft_id=d and state='ready'),'[]');
end $$;
create function public.wantiss_general_admin_decide(p_review_id uuid,p_decision text,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r wantiss_import_private.general_reviews%rowtype; d wantiss_import_private.general_drafts%rowtype;
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','manage');
 perform wantiss_import_private.require_reason(p_reason);
 if p_decision not in ('approved','rejected') or p_decision is null then raise exception 'GENERAL_INVALID_DECISION' using errcode='22023'; end if;
 select * into r from wantiss_import_private.general_reviews where id=p_review_id;
 if not found then raise exception 'GENERAL_REVIEW_NOT_FOUND' using errcode='P0002'; end if;
 select * into d from wantiss_import_private.general_drafts where id=r.draft_id for update;
 perform wantiss_import_private.require_other_business(d.business_id);
 select * into r from wantiss_import_private.general_reviews where id=p_review_id for update;
 if r.status=p_decision and r.reason=btrim(p_reason) then return jsonb_build_object('status',r.status); end if;
 if r.status<>'submitted' or d.status<>'submitted' or r.review_revision<>d.revision then raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001'; end if;
 update wantiss_import_private.general_reviews set status=p_decision,reviewed_by=auth.uid(),reason=btrim(p_reason),decided_at=now() where id=r.id;
 update wantiss_import_private.general_drafts set status=p_decision,revision=revision+1,updated_at=now() where id=d.id;
 perform wantiss_import_private.notify_general_business(d.business_id,'general_product_review','General product review',case when p_decision='approved' then 'Your product was approved.' else 'Your product requires changes.' end);
 return jsonb_build_object('status',p_decision);
end $$;
create function public.wantiss_general_publish(p_business_id uuid,p_draft_id uuid,p_revision bigint) returns uuid
language plpgsql security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype; r uuid; pid uuid;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) or not wantiss_import_private.member_allowed(p_business_id,auth.uid(),false) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 perform 1 from wantiss_import_private.settings where singleton and catalogue_enabled for update;
 if not found then raise exception 'GENERAL_PUBLICATION_DISABLED' using errcode='55000'; end if;
 select * into d from wantiss_import_private.general_drafts where id=p_draft_id and business_id=p_business_id for update;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 if d.status='published' then select id into pid from wantiss_import_private.general_catalogue where draft_id=d.id; return pid; end if;
 if d.revision is distinct from p_revision or d.status<>'approved' or not d.rights_confirmed or not exists(select 1 from public.wantiss_shopping_markets where market_id=d.market_id and is_listed) then raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501'; end if;
 select id into r from wantiss_import_private.general_reviews where draft_id=d.id and review_revision=d.revision-1 and status='approved';
 if not found then raise exception 'GENERAL_REVIEW_REQUIRED' using errcode='42501'; end if;
 insert into wantiss_import_private.general_catalogue(business_id,draft_id,approved_review_id,market_id,title,description,category,currency,price_minor,compare_at_minor,weight_grams)
 values(d.business_id,d.id,r,d.market_id,d.title,d.description,d.category,d.currency,d.price_minor,d.compare_at_minor,d.weight_grams) returning id into pid;
 if jsonb_array_length(d.sku_rows)=0 then
  insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory) values(gen_random_uuid(),pid,'Standard',d.price_minor,d.stock);
 else
  insert into wantiss_import_private.general_catalogue_skus(id,product_id,name,price_minor,inventory)
  select gen_random_uuid(),pid,x->>'name',(x->>'price_minor')::bigint,(x->>'stock')::integer from jsonb_array_elements(d.sku_rows) x;
 end if;
 insert into wantiss_import_private.general_catalogue_media(product_id,media_id,position) select pid,id,row_number() over(order by created_at,id) from wantiss_import_private.general_media where draft_id=d.id and state='ready';
 if not found then raise exception 'GENERAL_PRODUCT_INCOMPLETE' using errcode='22023'; end if;
 update wantiss_import_private.general_drafts set status='published',revision=revision+1,updated_at=now() where id=d.id;
 return pid;
end $$;
create function wantiss_import_private.catalogue_visible(p_product uuid,p_market uuid) returns boolean
language sql stable set search_path='' as $$
 select exists(select 1 from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id
 join public.wantiss_shopping_markets m on m.market_id=c.market_id join wantiss_import_private.settings s on s.singleton
 join public.business_features f on f.business_id=c.business_id and f.feature='general' and f.status='active'
 where c.id=p_product and c.market_id=p_market and c.status='published' and b.verification='verified' and m.is_listed and s.catalogue_enabled
 and exists(select 1 from public.business_members where business_id=b.id and role='owner')
 and not exists(select 1 from public.business_members where business_id=b.id and role='owner' and not wantiss_import_private.account_allowed(user_id)))
$$;
create function public.wantiss_general_browse(p_market_id uuid,p_offset integer default 0,p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(z) order by z.published_at desc,z.id) from (
 select c.id,c.business_id,b.name merchant_name,c.title,c.description,c.category,c.currency,c.price_minor,c.compare_at_minor,c.published_at,
 (select jsonb_agg(jsonb_build_object('id',k.id,'name',k.name,'price_minor',k.price_minor,'available',k.inventory-k.reserved>0) order by k.id) from wantiss_import_private.general_catalogue_skus k where k.product_id=c.id) skus
 from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id where c.market_id=p_market_id and wantiss_import_private.catalogue_visible(c.id,p_market_id)
 order by c.published_at desc,c.id offset p_offset limit p_limit) z),'[]');
end $$;
create function public.wantiss_general_buyer_media(p_actor uuid,p_market_id uuid,p_product_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not wantiss_import_private.account_allowed(p_actor) or not wantiss_import_private.catalogue_visible(p_product_id,p_market_id) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',m.id,'path',m.object_path,'width',m.width,'height',m.height) order by a.position) from wantiss_import_private.general_catalogue_media a join wantiss_import_private.general_media m on m.id=a.media_id where a.product_id=p_product_id and m.state='ready'),'[]');
end $$;
create function public.wantiss_general_withdraw(p_business_id uuid,p_product_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare d uuid;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 update wantiss_import_private.general_catalogue set status='withdrawn',updated_at=now() where id=p_product_id and business_id=p_business_id and status='published' returning draft_id into d;
 if not found then return false; end if;
 update wantiss_import_private.general_drafts set status='withdrawn',revision=revision+1,updated_at=now() where id=d;
 return true;
end $$;
revoke all on function public.wantiss_general_markets(),public.wantiss_general_submit_product(uuid,uuid,bigint),public.wantiss_general_admin_review_queue(integer,integer),public.wantiss_general_admin_decide(uuid,text,text),public.wantiss_general_review_media(uuid,uuid),public.wantiss_general_buyer_media(uuid,uuid,uuid),public.wantiss_general_publish(uuid,uuid,bigint),public.wantiss_general_browse(uuid,integer,integer),public.wantiss_general_withdraw(uuid,uuid),wantiss_import_private.catalogue_visible(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_markets(),public.wantiss_general_submit_product(uuid,uuid,bigint),public.wantiss_general_admin_review_queue(integer,integer),public.wantiss_general_admin_decide(uuid,text,text),public.wantiss_general_publish(uuid,uuid,bigint),public.wantiss_general_browse(uuid,integer,integer),public.wantiss_general_withdraw(uuid,uuid) to authenticated;
grant execute on function public.wantiss_general_review_media(uuid,uuid),public.wantiss_general_buyer_media(uuid,uuid,uuid) to service_role;
