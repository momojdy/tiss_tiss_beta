create table public.stayz_promotions (
 id uuid primary key default gen_random_uuid(),code text not null unique check(code ~ '^[A-Z0-9]{3,24}$'),
 listing_id uuid references public.stayz_listings(id),percent numeric not null check(percent>0 and percent<=100),
 starts_at timestamptz not null,ends_at timestamptz not null check(ends_at>starts_at),max_uses integer not null check(max_uses between 1 and 100000),
 active boolean not null default true,updated_at timestamptz not null default now()
);
create table public.stayz_promo_redemptions (
 promo_id uuid not null references public.stayz_promotions(id),user_id uuid not null references auth.users(id),reservation_id uuid not null unique references public.stayz_reservations(id),
 amount numeric not null check(amount>=0),created_at timestamptz not null default now(),primary key(promo_id,user_id)
);
alter table public.stayz_promotions enable row level security;
alter table public.stayz_promo_redemptions enable row level security;
revoke all on public.stayz_promotions,public.stayz_promo_redemptions from anon,authenticated;
create function public.stayz_admin_promotions()
returns jsonb language plpgsql stable security definer set search_path='' as $$begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','view') then raise exception 'Not authorized';end if;
 return(select coalesce(jsonb_agg(to_jsonb(p) order by p.updated_at desc),'[]') from(select p.*,(select count(*) from public.stayz_promo_redemptions where promo_id=p.id) uses from public.stayz_promotions p order by p.updated_at desc limit 500)p);
end $$;
create function public.stayz_admin_save_promotion(p_id uuid,p_code text,p_listing uuid,p_percent numeric,p_starts timestamptz,p_ends timestamptz,p_max integer,p_active boolean)
returns uuid language plpgsql security definer set search_path='' as $$declare pid uuid;begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','edit') or not public.wantiss_has_permission('finance','edit') then raise exception 'Not authorized';end if;
 if p_code is null or upper(trim(p_code)) !~ '^[A-Z0-9]{3,24}$' or p_percent is null or not(p_percent>0 and p_percent<=100) or p_starts is null or p_ends is null or p_ends<=p_starts or p_max is null or p_max not between 1 and 100000 or p_active is null then raise exception 'Invalid promotion'; end if;
 if p_id is not null then
  perform 1 from public.stayz_promotions where id=p_id for update;
  if not found then raise exception 'Promotion unavailable'; end if;
  if p_max<(select count(*) from public.stayz_promo_redemptions where promo_id=p_id) then raise exception 'Maximum below existing redemptions';end if;
 end if;
 insert into public.stayz_promotions(id,code,listing_id,percent,starts_at,ends_at,max_uses,active)
 values(coalesce(p_id,gen_random_uuid()),upper(trim(p_code)),p_listing,p_percent,p_starts,p_ends,p_max,p_active)
 on conflict(id) do update set code=excluded.code,listing_id=excluded.listing_id,percent=excluded.percent,starts_at=excluded.starts_at,ends_at=excluded.ends_at,max_uses=excluded.max_uses,active=excluded.active,updated_at=now() returning id into pid;
 insert into public.stayz_operations_audit(actor,action,record_id,details) values(auth.uid(),'promotion_saved',pid,jsonb_build_object('code',upper(trim(p_code)),'percent',p_percent,'active',p_active));
 return pid;
end $$;

-- Keep the existing quote contract for clients with no code; the extra argument is explicit.
create function public.stayz_prepare_quote(p_listing uuid,p_mode text,p_start timestamptz,p_end timestamptz,p_guests integer,p_room text,p_breakfast boolean,p_promo text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; q public.stayz_checkout_quotes%rowtype;p public.stayz_promotions%rowtype;discount numeric;tax numeric;total numeric;
begin
 result:=public.stayz_prepare_quote(p_listing,p_mode,p_start,p_end,p_guests,p_room,p_breakfast);
 if nullif(trim(p_promo),'') is null then return result;end if;
 select * into p from public.stayz_promotions where code=upper(trim(p_promo)) and active and now()>=starts_at and now()<ends_at and (listing_id is null or listing_id=p_listing);
 if not found or exists(select 1 from public.stayz_promo_redemptions where promo_id=p.id and user_id=auth.uid()) or (select count(*) from public.stayz_promo_redemptions where promo_id=p.id)>=p.max_uses then raise exception 'Promotion unavailable';end if;
 select * into strict q from public.stayz_checkout_quotes where id=(result->>'id')::uuid;
 discount:=round((q.quote->>'base')::numeric*p.percent/100,2);
 select round(((q.quote->>'base')::numeric-discount+(q.quote->>'cleaning')::numeric)*tax_percent/100,2) into tax from public.stayz_listings where id=p_listing;
 total:=(q.quote->>'base')::numeric-discount+(q.quote->>'cleaning')::numeric+tax;
 if total<=0 then raise exception 'Promotion leaves no payable amount';end if;
 result:=result||jsonb_build_object('discount',discount,'tax',tax,'total',total,'promoCode',p.code,'lines',jsonb_build_array(jsonb_build_object('label','Stay','amount',q.quote->'base'),jsonb_build_object('label','Promotion '||p.code,'amount',-discount,'negative',true),jsonb_build_object('label','Cleaning fee','amount',q.quote->'cleaning'),jsonb_build_object('label','Tax','amount',tax)));
 update public.stayz_checkout_quotes set quote=result,input=input||jsonb_build_object('promoId',p.id,'promoVersion',p.updated_at) where id=q.id;
 return result;
end $$;
create function stayz_private.claim_promo(p_quote uuid,p_reservation uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare q public.stayz_checkout_quotes%rowtype;p public.stayz_promotions%rowtype;
begin
 select * into strict q from public.stayz_checkout_quotes where id=p_quote;
 select * into p from public.stayz_promotions where id=(q.input->>'promoId')::uuid for update;
 if not found or not p.active or p.updated_at is distinct from(q.input->>'promoVersion')::timestamptz or now()<p.starts_at or now()>=p.ends_at
 or (select count(*) from public.stayz_promo_redemptions where promo_id=p.id)>=p.max_uses then raise exception 'Promotion unavailable';end if;
 insert into public.stayz_promo_redemptions(promo_id,user_id,reservation_id,amount)values(p.id,q.user_id,p_reservation,(q.quote->>'discount')::numeric);
end $$;
revoke all on function stayz_private.claim_promo(uuid,uuid) from public,anon,authenticated;
revoke all on function public.stayz_admin_promotions(),public.stayz_admin_save_promotion(uuid,text,uuid,numeric,timestamptz,timestamptz,integer,boolean),public.stayz_prepare_quote(uuid,text,timestamptz,timestamptz,integer,text,boolean,text) from public,anon;
grant execute on function public.stayz_admin_promotions(),public.stayz_admin_save_promotion(uuid,text,uuid,numeric,timestamptz,timestamptz,integer,boolean),public.stayz_prepare_quote(uuid,text,timestamptz,timestamptz,integer,text,boolean,text) to authenticated;
notify pgrst,'reload schema';
