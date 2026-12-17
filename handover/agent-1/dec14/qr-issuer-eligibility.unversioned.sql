-- Forward candidate for the migration version Agent 2 reserves.
-- Keep token-by-token revocation as in the tracked QR issuer.
create or replace function public.issue_qr_identity(
  p_qr_type text, p_business_id uuid default null
)
returns jsonb
language plpgsql security definer
set search_path = ''
as $qr_issuer$
declare
  caller uuid := (select auth.uid());
  vendor_eligible boolean;
  new_token text;
  qr_record_id uuid;
begin
  if caller is null then
    raise exception 'Authentication required' using errcode = '42501';
  end if;
  if p_qr_type is null or p_qr_type not in ('buyer_identity', 'vendor_shop') then
    raise exception 'Use issue_wallet_receive_qr for wallet QR codes' using errcode = '22023';
  end if;

  if p_qr_type = 'vendor_shop' then
    -- Use the public shop resolver's existing publication predicate.
    -- Serialize rotations with other issuers and changes to eligibility.
    select b.is_live is true and b.verification <> 'restricted'
      into vendor_eligible
      from public.businesses b
      join public.business_members bm on bm.business_id = b.id
      where b.id = p_business_id and bm.user_id = caller
      for no key update of b for share of bm;
    if not found then
      raise exception 'Business access required' using errcode = '42501';
    end if;
    if vendor_eligible is not true then
      raise exception 'Shop QR is unavailable for this workspace' using errcode = '42501';
    end if;

    update public.qr_identity_records
      set status = 'revoked', revoked_at = now(), updated_at = now()
      where qr_type = 'vendor_shop' and business_id = p_business_id and status = 'active';
  else
    if p_business_id is not null then
      raise exception 'Buyer QR must not include a business' using errcode = '22023';
    end if;
    perform 1 from public.profiles p where p.id = caller for no key update;
    if not found then
      raise exception 'Buyer profile not found';
    end if;

    update public.qr_identity_records
      set status = 'revoked', revoked_at = now(), updated_at = now()
      where qr_type = 'buyer_identity' and owner_user_id = caller and status = 'active';
  end if;

  new_token := encode(extensions.gen_random_bytes(32), 'hex');
  insert into public.qr_identity_records(qr_type, owner_user_id, business_id, token_hash)
    values (p_qr_type, case when p_qr_type = 'buyer_identity' then caller end,
      p_business_id, encode(extensions.digest(new_token, 'sha256'), 'hex'))
    returning id into qr_record_id;

  return jsonb_build_object(
    'id', qr_record_id, 'qr_type', p_qr_type, 'token', new_token, 'status', 'active', 'created_at', now()
  );
end;
$qr_issuer$;
