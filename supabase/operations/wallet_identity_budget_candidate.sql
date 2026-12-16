-- Optional Wallet identity and cumulative limit. Apply after Wallet controls and closure.
-- Roll out separately after document review, historic FX and payment settlement validation.
begin;

do $$
begin
  if to_regprocedure('private.wallet_verified_phone(uuid)') is null then
    raise exception 'Apply the Wallet closure candidate first.';
  end if;
end;
$$;

-- Identity records are account-scoped. Closing a Wallet does not erase compliance history.
create table private.wallet_identity_cases (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id),
  verified_phone text not null,
  legal_name text,
  status text not null default 'draft' check (status in ('draft','submitted','approved','rejected')),
  created_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewer_id uuid,
  reviewed_at timestamptz,
  verification_reference text
);
create unique index wallet_identity_one_open_case
  on private.wallet_identity_cases(user_id) where status in ('draft','submitted');
create index wallet_identity_cases_member on private.wallet_identity_cases(user_id,created_at desc);
alter table private.wallet_identity_cases enable row level security;
revoke all on private.wallet_identity_cases from public,anon,authenticated;

create table private.wallet_identity_exposure (
  transaction_id uuid primary key references public.wallet_transactions(id),
  user_id uuid not null references public.profiles(id),
  amount_htg numeric check (amount_htg >= 0)
);
create index wallet_identity_exposure_member on private.wallet_identity_exposure(user_id);
alter table private.wallet_identity_exposure enable row level security;
revoke all on private.wallet_identity_exposure from public,anon,authenticated;

create function private.wallet_value_in_htg(p_amount numeric,p_currency text,p_at timestamptz,p_new boolean)
returns numeric language sql stable set search_path='' as $$
  select case upper(coalesce(p_currency,'USD'))
    when 'HTG' then abs(p_amount)
    when 'USD' then abs(p_amount) * (
      select r.market_rate from public.exchange_rates r
      where r.from_currency='USD' and r.to_currency='HTG' and r.market_rate > 0
        and r.created_at <= p_at
        and (not p_new or (r.is_active and (r.expires_at is null or r.expires_at>p_at)))
      order by r.created_at desc,r.id desc limit 1
    )
  end;
$$;

-- Record legacy activity at its historical market rate. Missing valuation
-- requires review instead of silently resetting the customer's exposure.
insert into private.wallet_identity_exposure(transaction_id,user_id,amount_htg)
select t.id,t.user_id,private.wallet_value_in_htg(coalesce(t.wallet_amount,t.amount),t.wallet_currency,t.created_at,false)
from public.wallet_transactions t join public.profiles p on p.id=t.user_id
where t.status='completed' and coalesce(t.activity_type,'') !~* '(refund|reversal)';

create function private.wallet_identity_is_approved(p_user uuid)
returns boolean language sql stable security definer set search_path='' as $$
  select private.wallet_verified_phone(p_user) and exists (
    select 1 from private.wallet_identity_cases c join auth.users u on c.user_id=u.id join public.profiles p on p.id=u.id
    where c.user_id=p_user and c.verified_phone=ltrim(u.phone,'+') and c.legal_name=btrim(p.full_name) and c.status='approved'
  );
$$;

create function private.enforce_wallet_identity_budget()
returns trigger language plpgsql security definer set search_path='' as $$
declare
  amount_htg numeric;
  lifetime_htg numeric;
  valuation_missing boolean;
begin
  if new.status is distinct from 'completed' then return new; end if;
  -- Refunds and reversals return previously moved money. Never gate those
  -- credits or count them twice. Ledger writes are privileged server actions.
  if coalesce(new.activity_type,'') ~* '(refund|reversal)' then return new; end if;
  perform 1 from public.wallets where user_id=new.user_id for update;
  if not found then raise exception 'Wallet unavailable' using errcode='55000'; end if;
  if exists(select 1 from private.wallet_identity_exposure where transaction_id=new.id) then return new; end if;
  if not private.wallet_verified_phone(new.user_id) then
    raise exception 'wallet_phone_verification_required' using errcode='P0001';
  end if;
  amount_htg:=private.wallet_value_in_htg(coalesce(new.wallet_amount,new.amount),new.wallet_currency,now(),true);
  if not private.wallet_identity_is_approved(new.user_id) then
    if amount_htg is null then raise exception 'wallet_htg_rate_unavailable' using errcode='P0001'; end if;
    select coalesce(sum(e.amount_htg),0),coalesce(bool_or(e.amount_htg is null),false)
      into lifetime_htg,valuation_missing from private.wallet_identity_exposure e where e.user_id=new.user_id;
    if valuation_missing or lifetime_htg+amount_htg>1000 then
      raise exception 'wallet_identity_verification_required' using errcode='P0001';
    end if;
  end if;
  insert into private.wallet_identity_exposure(transaction_id,user_id,amount_htg)
    values(new.id,new.user_id,amount_htg);
  return new;
end;
$$;
create trigger enforce_wallet_identity_budget after insert or update of status on public.wallet_transactions
for each row execute function private.enforce_wallet_identity_budget();

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
values('wallet-identity-documents','wallet-identity-documents',false,8388608,array['image/jpeg']);

create function private.wallet_identity_upload_allowed(p_path text)
returns boolean language sql stable security definer set search_path='' as $$
  select exists (
    select 1 from private.wallet_identity_cases c join auth.users u on c.user_id=u.id
    where c.user_id=(select auth.uid()) and c.status='draft' and c.verified_phone=ltrim(u.phone,'+')
      and p_path in (c.user_id::text||'/'||c.id::text||'/id-front.jpg',c.user_id::text||'/'||c.id::text||'/id-back.jpg',c.user_id::text||'/'||c.id::text||'/selfie.jpg')
  );
$$;

create function private.wallet_identity_reviewer_allowed(p_path text)
returns boolean language sql stable security definer set search_path='' as $$
  select (auth.jwt()->>'aal')='aal2' and public.wantiss_has_permission('wallet.kyc.review','manage') and exists (
    select 1 from private.wallet_identity_cases c
    where c.status='submitted' and c.user_id<>(select auth.uid())
      and p_path in (c.user_id::text||'/'||c.id::text||'/id-front.jpg',c.user_id::text||'/'||c.id::text||'/id-back.jpg',c.user_id::text||'/'||c.id::text||'/selfie.jpg')
  );
$$;
-- A restrictive policy also covers existing Storage policies with broad paths.
create policy wallet_identity_storage_boundary on storage.objects as restrictive for all to anon,authenticated
using (bucket_id <> 'wallet-identity-documents' or private.wallet_identity_upload_allowed(name) or private.wallet_identity_reviewer_allowed(name))
with check (bucket_id <> 'wallet-identity-documents' or private.wallet_identity_upload_allowed(name));
create policy wallet_identity_upload_insert on storage.objects for insert to authenticated
with check (bucket_id='wallet-identity-documents' and private.wallet_identity_upload_allowed(name));
-- Uploaded evidence is immutable. A new draft gets a new object namespace.
create policy wallet_identity_no_object_update on storage.objects as restrictive for update to anon,authenticated
using (bucket_id<>'wallet-identity-documents') with check (bucket_id<>'wallet-identity-documents');
create policy wallet_identity_no_object_delete on storage.objects as restrictive for delete to anon,authenticated
using (bucket_id<>'wallet-identity-documents');
create policy wallet_identity_upload_select on storage.objects for select to authenticated
using (bucket_id='wallet-identity-documents' and (private.wallet_identity_upload_allowed(name) or private.wallet_identity_reviewer_allowed(name)));

create function public.get_my_wallet_identity()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  c private.wallet_identity_cases%rowtype;
  uid uuid:=auth.uid();
  path text;
begin
  if uid is null then raise exception 'Authentication required' using errcode='42501'; end if;
  if private.wallet_identity_is_approved(uid) then return jsonb_build_object('status','approved'); end if;
  select cases.* into c from private.wallet_identity_cases cases join auth.users u on cases.user_id=u.id
    where cases.user_id=uid and cases.verified_phone=ltrim(u.phone,'+') and cases.status<>'approved' order by cases.created_at desc limit 1;
  if not found then return jsonb_build_object('status','unverified'); end if;
  path:=uid::text||'/'||c.id::text||'/';
  return jsonb_build_object('status',c.status,'id',c.id,'uploads',
    (select coalesce(jsonb_agg(replace(o.name,path,'')),'[]'::jsonb) from storage.objects o
      where o.bucket_id='wallet-identity-documents' and o.name in (path||'id-front.jpg',path||'id-back.jpg',path||'selfie.jpg')));
end;
$$;

create function public.start_wallet_identity()
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid();
  phone text;
begin
  if not private.wallet_verified_phone(uid) then raise exception 'wallet_phone_verification_required' using errcode='42501'; end if;
  select ltrim(u.phone,'+') into phone from auth.users u where u.id=uid for update;
  if private.wallet_identity_is_approved(uid) then return public.get_my_wallet_identity(); end if;
  update private.wallet_identity_cases c set status='rejected'
    where c.user_id=uid and c.verified_phone<>phone and c.status in ('draft','submitted');
  insert into private.wallet_identity_cases(user_id,verified_phone) values(uid,phone)
  on conflict (user_id) where status in ('draft','submitted') do nothing;
  return public.get_my_wallet_identity();
end;
$$;

create function public.restart_wallet_identity(p_case_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
  if not private.wallet_verified_phone(auth.uid()) then raise exception 'wallet_phone_verification_required' using errcode='42501'; end if;
  update private.wallet_identity_cases set status='rejected'
    where id=p_case_id and user_id=auth.uid() and status='draft';
  if not found then raise exception 'Identity request unavailable' using errcode='55000'; end if;
  return public.start_wallet_identity();
end;
$$;

create function public.submit_wallet_identity(p_case_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  uid uuid:=auth.uid();
  prefix text:=uid::text||'/'||p_case_id::text||'/';
  c private.wallet_identity_cases%rowtype;
  submitted_name text;
begin
  select cases.* into c from private.wallet_identity_cases cases join auth.users u on cases.user_id=u.id
    where cases.id=p_case_id and cases.user_id=uid and cases.verified_phone=ltrim(u.phone,'+') for update of cases;
  if not found or not private.wallet_verified_phone(uid) then raise exception 'Identity request unavailable' using errcode='42501'; end if;
  if c.status='submitted' then return public.get_my_wallet_identity(); end if;
  if c.status<>'draft' then raise exception 'Identity request unavailable' using errcode='55000'; end if;
  if (select count(*) from storage.objects o where o.bucket_id='wallet-identity-documents'
        and o.name in (prefix||'id-front.jpg',prefix||'selfie.jpg'))<>2 then
    raise exception 'A government ID and a selfie are required' using errcode='22023';
  end if;
  select nullif(btrim(p.full_name),'') into submitted_name from public.profiles p where p.id=uid;
  if submitted_name is null then raise exception 'Wallet legal name required' using errcode='22023'; end if;
  update private.wallet_identity_cases set status='submitted',submitted_at=now(),legal_name=submitted_name where id=c.id;
  return public.get_my_wallet_identity();
end;
$$;

create function public.list_wallet_identity_reviews()
returns table(case_id uuid,member_id uuid,legal_name text,submitted_at timestamptz,files text[])
language plpgsql stable security definer set search_path='' as $$
begin
  if coalesce(auth.jwt()->>'aal','')<>'aal2' or not public.wantiss_has_permission('wallet.kyc.review','manage') then
    raise exception 'Wallet identity reviewer permission required' using errcode='42501';
  end if;
  return query select c.id,c.user_id,c.legal_name,c.submitted_at,
    array(select o.name from storage.objects o where o.bucket_id='wallet-identity-documents'
      and o.name like c.user_id::text||'/'||c.id::text||'/%' order by o.name)
  from private.wallet_identity_cases c
  where c.status='submitted' and c.user_id<>auth.uid() order by c.submitted_at limit 100;
end;
$$;

create function public.decide_wallet_identity(p_case_id uuid,p_decision text,p_reference text)
returns void language plpgsql security definer set search_path='' as $$
begin
  if coalesce(auth.jwt()->>'aal','')<>'aal2' or not public.wantiss_has_permission('wallet.kyc.review','manage') then
    raise exception 'Wallet identity reviewer permission required' using errcode='42501';
  end if;
  if p_decision is null or p_decision not in ('approved','rejected') or nullif(btrim(p_reference),'') is null
    or length(p_reference)>200 then
    raise exception 'Record the external document and liveness review reference' using errcode='22023';
  end if;
  update private.wallet_identity_cases c set status=p_decision,reviewer_id=auth.uid(),reviewed_at=now(),verification_reference=btrim(p_reference)
    where c.id=p_case_id and c.status='submitted' and c.user_id<>auth.uid()
      and exists(select 1 from auth.users u where u.id=c.user_id and ltrim(u.phone,'+')=c.verified_phone);
  if not found then raise exception 'Identity request unavailable' using errcode='55000'; end if;
end;
$$;

revoke all on function private.wallet_value_in_htg(numeric,text,timestamptz,boolean),private.wallet_identity_is_approved(uuid),
  private.enforce_wallet_identity_budget(),private.wallet_identity_upload_allowed(text),private.wallet_identity_reviewer_allowed(text)
  from public,anon,authenticated;
grant execute on function private.wallet_identity_upload_allowed(text),private.wallet_identity_reviewer_allowed(text) to anon,authenticated;
revoke all on function public.get_my_wallet_identity(),public.start_wallet_identity(),public.restart_wallet_identity(uuid),public.submit_wallet_identity(uuid),
  public.list_wallet_identity_reviews(),public.decide_wallet_identity(uuid,text,text) from public,anon,authenticated;
grant execute on function public.get_my_wallet_identity(),public.start_wallet_identity(),public.restart_wallet_identity(uuid),public.submit_wallet_identity(uuid),
  public.list_wallet_identity_reviews(),public.decide_wallet_identity(uuid,text,text) to authenticated;

commit;
