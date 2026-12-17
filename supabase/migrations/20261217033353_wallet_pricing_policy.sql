-- Editable consumer Wallet pricing. Applying this migration enables configuration only.
create table private.wallet_pricing_policy (
  singleton boolean primary key default true check (singleton),
  version integer not null default 1 check (version > 0),
  standard_withdrawal_htg integer not null check (standard_withdrawal_htg > 0),
  enhanced_withdrawal_htg integer not null check (enhanced_withdrawal_htg >= standard_withdrawal_htg),
  withdrawal_fee_bps integer not null check (withdrawal_fee_bps between 0 and 10000),
  mobile_min_cents integer not null check (mobile_min_cents > 0),
  digital_min_cents integer not null check (digital_min_cents > 0),
  bank_min_cents integer not null check (bank_min_cents > 0),
  card_min_cents integer not null check (card_min_cents > 0),
  mobile_fee_bps integer not null check (mobile_fee_bps between 0 and 10000),
  digital_fee_bps integer not null check (digital_fee_bps between 0 and 10000),
  bank_fee_bps integer not null check (bank_fee_bps between 0 and 10000),
  card_fee_bps integer not null check (card_fee_bps between 0 and 10000)
);
alter table private.wallet_pricing_policy enable row level security;
revoke all on table private.wallet_pricing_policy from public, anon, authenticated;

-- Mobile and digital wallet minimums are HTG centimes. Bank and card use USD cents.
insert into private.wallet_pricing_policy (
  standard_withdrawal_htg, enhanced_withdrawal_htg, withdrawal_fee_bps,
  mobile_min_cents, digital_min_cents, bank_min_cents, card_min_cents,
  mobile_fee_bps, digital_fee_bps, bank_fee_bps, card_fee_bps
) values (50000,500000,200,5000,5000,1000,1000,0,0,0,0);

create function public.get_wallet_pricing_policy()
returns jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(p) - 'singleton' from private.wallet_pricing_policy p
  where p.singleton and auth.uid() is not null;
$$;
revoke all on function public.get_wallet_pricing_policy() from public, anon, authenticated;
grant execute on function public.get_wallet_pricing_policy() to authenticated;

create function public.update_wallet_pricing_policy(
  p_version integer, p_standard_withdrawal_htg integer, p_enhanced_withdrawal_htg integer,
  p_withdrawal_fee_bps integer, p_mobile_min_cents integer, p_digital_min_cents integer,
  p_bank_min_cents integer, p_card_min_cents integer, p_mobile_fee_bps integer,
  p_digital_fee_bps integer, p_bank_fee_bps integer, p_card_fee_bps integer, p_reason text
)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  previous private.wallet_pricing_policy%rowtype;
  saved private.wallet_pricing_policy%rowtype;
  actor uuid := auth.uid();
begin
  if actor is null or public.wantiss_has_permission('wallet.policy.manage','manage') is not true then
    raise exception 'Wallet policy permission required' using errcode='42501';
  end if;
  if nullif(btrim(p_reason),'') is null or length(btrim(p_reason))>300 then
    raise exception 'Enter a reason of 1 to 300 characters' using errcode='22023';
  end if;

  select * into strict previous from private.wallet_pricing_policy where singleton for update;
  if previous.version is distinct from p_version then
    raise exception 'wallet_policy_changed' using errcode='40001';
  end if;
  update private.wallet_pricing_policy set
    version=version+1, standard_withdrawal_htg=p_standard_withdrawal_htg, enhanced_withdrawal_htg=p_enhanced_withdrawal_htg,
    withdrawal_fee_bps=p_withdrawal_fee_bps, mobile_min_cents=p_mobile_min_cents, digital_min_cents=p_digital_min_cents,
    bank_min_cents=p_bank_min_cents, card_min_cents=p_card_min_cents, mobile_fee_bps=p_mobile_fee_bps,
    digital_fee_bps=p_digital_fee_bps, bank_fee_bps=p_bank_fee_bps, card_fee_bps=p_card_fee_bps
  where singleton returning * into saved;

  insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,before_state,after_state)
  values(actor,'wallet_pricing_policy_updated','wallet_pricing_policy','consumer',btrim(p_reason),
    to_jsonb(previous)-'singleton',to_jsonb(saved)-'singleton');
  return to_jsonb(saved)-'singleton';
end;
$$;
revoke all on function public.update_wallet_pricing_policy(integer,integer,integer,integer,integer,integer,integer,integer,integer,integer,integer,integer,text)
  from public, anon, authenticated;
grant execute on function public.update_wallet_pricing_policy(integer,integer,integer,integer,integer,integer,integer,integer,integer,integer,integer,integer,text)
  to authenticated;
