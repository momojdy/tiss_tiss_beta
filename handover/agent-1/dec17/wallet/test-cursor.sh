#!/usr/bin/env bash
set -euo pipefail
dir=$(cd "$(dirname "$0")" && pwd -P)
repo=${1:?Pass the Consumer repository path}
img=postgres:17.6-alpine@sha256:ef257d85f76e48da1c64832459b59fcaba1a4dac97bf5d7450c77753542eee94
container=wantiss-wallet-cursor-synthetic-$$
docker_cmd=(docker --host=unix:///var/run/docker.sock)
trap '"${docker_cmd[@]}" rm -fv "$container" >/dev/null 2>&1 || true' EXIT
"${docker_cmd[@]}" run --name "$container" --network none -e POSTGRES_HOST_AUTH_METHOD=trust -d "$img" >/dev/null
for _ in $(seq 1 120); do
  if "${docker_cmd[@]}" exec "$container" pg_isready -h 127.0.0.1 -U postgres -q; then break; fi
  sleep 0.25
done
"${docker_cmd[@]}" exec "$container" pg_isready -h 127.0.0.1 -U postgres -q
[[ $("${docker_cmd[@]}" inspect -f '{{.HostConfig.NetworkMode}}' "$container") == none ]]
sql=("${docker_cmd[@]}" exec -i "$container" psql -U postgres -XqAt -v ON_ERROR_STOP=1)
"${sql[@]}" <<'SQL'
create role anon;
create role authenticated;
create schema auth;
create schema private;
grant usage on schema auth to authenticated;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
SQL
"${sql[@]}" < "$dir/activity-fixture.sql"
"${sql[@]}" < "$repo/supabase/migrations/20261216121925_wallet_activity_read_filters.sql"
"${sql[@]}" < "$dir/wallet-activity-cursor.unversioned.sql"
"${sql[@]}" <<'SQL'
revoke all on function public.get_my_wallet_activity(text,integer,integer) from public,anon,authenticated;
grant execute on function public.get_my_wallet_activity(text,integer,integer) to authenticated;

set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
create temp table first_page as
select * from public.get_my_wallet_activity_page(auth.uid());
do $$
begin
  if (select count(*) from first_page) <> 7 then raise exception 'expected a seven-row first page'; end if;
  if (select count(*) from first_page where money_amount=9.93 and money_currency='USD') <> 6
      or (select count(*) from first_page where activity_category='points' and points_amount=42) <> 1 then
    raise exception 'incorrect monetary or points projection';
  end if;
  if (select count(*) from first_page where id='00000000-0000-4000-8000-000000000016') <> 2 then
    raise exception 'a category collision was incorrectly deduplicated';
  end if;
end;
$$;
create temp table current_cursor as
select created_at,id,activity_category from first_page
order by created_at asc,id asc,activity_category asc limit 1;
reset role;

insert into public.wallet_transactions
  (id,user_id,amount,wallet_amount,wallet_currency,activity_type,direction,created_at)
values ('00000000-0000-4000-8000-000000000018','00000000-0000-4000-8000-000000000001',
  20,20,'USD','goodies_payment','debit',now()),
 ('00000000-0000-4000-8000-000000000019','00000000-0000-4000-8000-000000000001',
  22,22,'USD','wallet_topup','credit',now());

set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
create temp table second_page as
select p.* from current_cursor as c cross join lateral
  public.get_my_wallet_activity_page(auth.uid(),'all',c.created_at,c.id,c.activity_category) p;
do $$
begin
  if (select count(*) from second_page) <> 2 or exists(
    select 1 from first_page x join second_page y using(id,activity_category)) then
    raise exception 'cursor repeated or lost a row following a newer insertion';
  end if;
  if not exists(select 1 from public.get_my_wallet_activity('all',7,7) x
    join first_page f on f.id=x.id and f.activity_category=x.activity_category) then
    raise exception 'the legacy offset duplication was not reproduced';
  end if;
  if (select count(*) from public.get_my_wallet_activity_page(auth.uid(),'payments')) <> 1
      or (select count(*) from public.get_my_wallet_activity_page(auth.uid(),'topups')) <> 1
      or (select count(*) from public.get_my_wallet_activity_page(auth.uid(),'points')) <> 1
      or (select count(*) from public.get_my_wallet_activity_page(auth.uid(),'transfers')) <> 7
      or (select count(*) from public.get_my_wallet_activity_page(auth.uid(),'money')) <> 7 then
    raise exception 'a current Wallet filter changed';
  end if;
  begin
    perform public.get_my_wallet_activity_page(auth.uid(),'invalid');
    raise exception 'invalid filter was accepted';
  exception when invalid_parameter_value then null;
  end;
  begin
    perform public.get_my_wallet_activity_page(auth.uid(),'all',now());
    raise exception 'partial cursor was accepted';
  exception when invalid_parameter_value then null;
  end;
end;
$$;

set request.jwt.claim.sub='00000000-0000-4000-8000-000000000002';
do $$
begin
  if exists(select 1 from public.get_my_wallet_activity_page(auth.uid())) then
    raise exception 'empty or foreign account saw a transaction';
  end if;
  begin
    perform public.get_my_wallet_activity_page('00000000-0000-4000-8000-000000000001');
    raise exception 'an account switch could resume another account cursor';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
set role anon;
do $$
begin
  begin
    perform public.get_my_wallet_activity_page('00000000-0000-4000-8000-000000000001');
    raise exception 'anonymous caller was authorized';
  exception when insufficient_privilege then null;
  end;
end;
$$;

reset role;
revoke execute on function public.get_my_wallet_activity_page(uuid,text,timestamptz,uuid,text) from authenticated;
set role authenticated;
set request.jwt.claim.sub='00000000-0000-4000-8000-000000000001';
do $$
begin
  begin
    perform public.get_my_wallet_activity_page(auth.uid());
    raise exception 'revoked permission was ignored';
  exception when insufficient_privilege then null;
  end;
end;
$$;
reset role;
grant execute on function public.get_my_wallet_activity_page(uuid,text,timestamptz,uuid,text) to authenticated;
set role authenticated;
do $$
begin
  if exists (
    (select p.id,p.activity_category from current_cursor c cross join lateral
     public.get_my_wallet_activity_page(auth.uid(),'all',c.created_at,c.id,c.activity_category) p
     except select id,activity_category from second_page)
  ) or (select count(*) from current_cursor c cross join lateral
    public.get_my_wallet_activity_page(auth.uid(),'all',c.created_at,c.id,c.activity_category)) <> 2 then
    raise exception 'retry did not recover the same cursor page';
  end if;
end;
$$;
reset role;
SQL
"${sql[@]}" < "$dir/wallet-activity-cursor.rollback.sql"
"${sql[@]}" <<'SQL'
do $$
begin
  if to_regprocedure('public.get_my_wallet_activity_page(uuid,text,timestamptz,uuid,text)') is not null
    or to_regprocedure('public.get_my_wallet_activity(text,integer,integer)') is null then
    raise exception 'rollback touched the legacy endpoint or kept the new one';
  end if;
end;
$$;
SQL
echo 'PASS: exact Wallet values, stable cursor, five filters, original offset duplication, account isolation, denial and retry, and additive rollback.'
