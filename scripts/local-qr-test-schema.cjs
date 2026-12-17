const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

module.exports = function installLocalQrIdentity(pg, {buyerAndWallet = false} = {}) {
  const migrations = path.join(__dirname, '../supabase/migrations');
  const qrMigration = fs.readFileSync(path.join(migrations, '20261012195601_wallet_specific_qr_and_atomic_transfers.sql'), 'utf8');
  const issue = qrMigration.match(/create or replace function public\.issue_qr_identity\([\s\S]+?\$function\$;/)?.[0];
  const issueWallet = qrMigration.match(/create or replace function public\.issue_wallet_receive_qr\([\s\S]+?\$function\$;/)?.[0];
  assert.ok(issue && (!buyerAndWallet || issueWallet), 'Load the tracked QR issuance functions');
  const receiving = buyerAndWallet ? fs.readFileSync(path.join(migrations, '20261216075928_wallet_stable_receiving_qr_and_financial_notifications.sql'), 'utf8')
    .split('-- Money movement and money request events')[0] : '';
  assert.ok(!buyerAndWallet || receiving.includes('public.get_my_wallet_receive_qr'), 'Load the tracked stable receiving function');
  // The historical QR table is absent from the migrations. This fixture supports the tracked function bodies.
  pg(`create extension if not exists pgcrypto with schema extensions;
      create table public.qr_identity_records (
        id uuid primary key default gen_random_uuid(), qr_type text not null,
        owner_user_id uuid, business_id uuid, wallet_id uuid, token_hash text not null unique,
        status text not null default 'active', created_at timestamptz not null default now(),
        updated_at timestamptz not null default now(), revoked_at timestamptz, last_used_at timestamptz
      );
      create unique index on public.qr_identity_records(owner_user_id,qr_type) where status='active' and qr_type='buyer_identity';
      create unique index on public.qr_identity_records(wallet_id) where status='active' and qr_type='wallet_receive' and wallet_id is not null;
      alter table public.qr_identity_records enable row level security;
      ${issue}
      revoke execute on function public.issue_qr_identity(text,uuid) from public, anon;
      grant execute on function public.issue_qr_identity(text,uuid) to authenticated;
      ${buyerAndWallet ? `alter table public.wallets enable row level security;
        grant select on public.wallets to authenticated;
        create policy local_qr_wallet_owner on public.wallets for select to authenticated using (user_id=auth.uid());
        alter table public.profiles enable row level security;
        grant select on public.profiles to authenticated;
        create policy local_qr_profile_owner on public.profiles for select to authenticated using (id=auth.uid());
        ${issueWallet}
        revoke execute on function public.issue_wallet_receive_qr(uuid) from public, anon;
        grant execute on function public.issue_wallet_receive_qr(uuid) to authenticated;
        create schema if not exists private;
        ${receiving}` : ''}
      ${fs.readFileSync(path.join(migrations, '20261012201314_limit_public_qr_resolution_fields.sql'), 'utf8')}
      notify pgrst,'reload schema';`);
};
