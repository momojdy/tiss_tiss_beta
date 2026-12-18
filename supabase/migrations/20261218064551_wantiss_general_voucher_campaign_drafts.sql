-- Authoring contracts for buyer coupons. Campaigns are explicitly drafts until atomic redemption,
-- settlement and refund integration exists. Automatic product promotions remain separate.
create table wantiss_import_private.general_voucher_drafts(
 id uuid primary key default gen_random_uuid(),
 business_id uuid references public.businesses(id),
 funding text not null check(funding in ('merchant','wantiss')),
 market_id uuid not null references public.wantiss_shopping_markets(market_id),
 currency text not null check(currency in ('USD','HTG','DOP','PHP','CAD')),
 code text not null check(code ~ '^[A-Z0-9_-]{3,32}$'),
 discount_type text not null check(discount_type in ('fixed','percent')),
 discount_value bigint not null check(discount_value>0 and discount_value<=100000000000),
 minimum_subtotal_minor bigint not null check(minimum_subtotal_minor between 0 and 100000000000),
 maximum_discount_minor bigint check(maximum_discount_minor between 1 and 100000000000),
 redemption_limit integer not null check(redemption_limit between 1 and 1000000),
 per_buyer_limit integer not null check(per_buyer_limit between 1 and redemption_limit),
 starts_at timestamptz not null check(isfinite(starts_at)),
 ends_at timestamptz not null check(isfinite(ends_at) and ends_at>starts_at),
 state text not null default 'draft' check(state in ('draft','archived')),
 created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 check((funding='merchant')=(business_id is not null)),
 check(discount_type<>'percent' or (discount_value<=10000 and maximum_discount_minor is not null)),
 check(discount_type<>'fixed' or maximum_discount_minor is null)
);
create unique index general_voucher_merchant_code on wantiss_import_private.general_voucher_drafts(business_id,market_id,currency,code) where funding='merchant' and state='draft';
create unique index general_voucher_platform_code on wantiss_import_private.general_voucher_drafts(market_id,currency,code) where funding='wantiss' and state='draft';
alter table wantiss_import_private.general_voucher_drafts enable row level security;
revoke all on wantiss_import_private.general_voucher_drafts from public,anon,authenticated,service_role;
create function public.wantiss_general_voucher_drafts(p_business_id uuid default null,p_offset integer default 0) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor();
begin
 if p_offset is null or p_offset not between 0 and 10000 then raise exception 'GENERAL_INVALID_PAGE';end if;
 if p_business_id is null then perform wantiss_import_private.require_admin('general.promotions.manage','view');
 elsif not coalesce(wantiss_import_private.general_member(p_business_id,u),false) then raise exception 'GENERAL_VOUCHER_PERMISSION_REQUIRED' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (
 select id,business_id,funding,market_id,currency,code,discount_type,discount_value,minimum_subtotal_minor,maximum_discount_minor,redemption_limit,per_buyer_limit,starts_at,ends_at,state
 from wantiss_import_private.general_voucher_drafts where business_id is not distinct from p_business_id order by created_at desc,id offset p_offset limit 30)x),'[]'::jsonb);
end $$;
create function public.wantiss_general_create_voucher_draft(p_business_id uuid,p_market_id uuid,p_currency text,p_code text,p_discount_type text,p_discount_value bigint,p_minimum_subtotal_minor bigint,p_maximum_discount_minor bigint,p_redemption_limit integer,p_per_buyer_limit integer,p_starts_at timestamptz,p_ends_at timestamptz,p_reason text default null) returns uuid
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); id_new uuid; f text:=case when p_business_id is null then 'wantiss' else 'merchant' end;
begin
 if f='wantiss' then perform wantiss_import_private.require_admin('general.promotions.manage','manage');perform wantiss_import_private.require_reason(p_reason);
 elsif not coalesce(wantiss_import_private.general_member(p_business_id,u),false) then raise exception 'GENERAL_VOUCHER_PERMISSION_REQUIRED' using errcode='42501';end if;
 if not exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed) or p_ends_at is null or p_ends_at<=now() or p_starts_at is null or p_ends_at-p_starts_at>interval '366 days' then raise exception 'GENERAL_INVALID_VOUCHER_DATES';end if;
 if f='merchant' and not exists(select 1 from wantiss_import_private.general_catalogue c where c.business_id=p_business_id and c.currency=p_currency and wantiss_import_private.catalogue_visible(c.id,p_market_id,u)) then raise exception 'GENERAL_VOUCHER_MARKET_UNAVAILABLE';end if;
 insert into wantiss_import_private.general_voucher_drafts(business_id,funding,market_id,currency,code,discount_type,discount_value,minimum_subtotal_minor,maximum_discount_minor,redemption_limit,per_buyer_limit,starts_at,ends_at,created_by)
 values(p_business_id,f,p_market_id,p_currency,upper(btrim(p_code)),p_discount_type,p_discount_value,p_minimum_subtotal_minor,p_maximum_discount_minor,p_redemption_limit,p_per_buyer_limit,p_starts_at,p_ends_at,u) returning id into id_new;
 if f='wantiss' then insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state) values(u,'general_voucher_drafted','general_voucher',id_new::text,btrim(p_reason),jsonb_build_object('state','draft','type',p_discount_type,'value',p_discount_value,'currency',p_currency));end if;
 return id_new;
end $$;
create function public.wantiss_general_archive_voucher_draft(p_id uuid,p_reason text default null) returns boolean
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); d wantiss_import_private.general_voucher_drafts%rowtype;
begin
 select * into d from wantiss_import_private.general_voucher_drafts where id=p_id for update;
 if not found then raise exception 'GENERAL_VOUCHER_UNAVAILABLE';end if;
 if d.funding='wantiss' then perform wantiss_import_private.require_admin('general.promotions.manage','manage');perform wantiss_import_private.require_reason(p_reason);
 elsif not coalesce(wantiss_import_private.general_member(d.business_id,u),false) then raise exception 'GENERAL_VOUCHER_PERMISSION_REQUIRED' using errcode='42501';end if;
 if d.state='archived' then return true;end if;
 update wantiss_import_private.general_voucher_drafts set state='archived' where id=p_id;
 if d.funding='wantiss' then insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,after_state) values(u,'general_voucher_archived','general_voucher',p_id::text,btrim(p_reason),jsonb_build_object('state','archived'));end if;
 return true;
end $$;
revoke all on function public.wantiss_general_voucher_drafts(uuid,integer),public.wantiss_general_create_voucher_draft(uuid,uuid,text,text,text,bigint,bigint,bigint,integer,integer,timestamptz,timestamptz,text),public.wantiss_general_archive_voucher_draft(uuid,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_voucher_drafts(uuid,integer),public.wantiss_general_create_voucher_draft(uuid,uuid,text,text,text,bigint,bigint,bigint,integer,integer,timestamptz,timestamptz,text),public.wantiss_general_archive_voucher_draft(uuid,text) to authenticated;
