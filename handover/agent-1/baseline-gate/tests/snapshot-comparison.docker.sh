#!/usr/bin/env bash
set -euo pipefail
umask 077

root=$(cd "$(dirname "$0")/.." && pwd -P)
delivery3=${WANTISS_DELIVERY3_ROOT:?Set WANTISS_DELIVERY3_ROOT to the verified Delivery 3 directory}
state=$(mktemp -d /tmp/wantiss-wp05-compare.XXXXXX)
container=wantiss-wp05-compare-${state##*.}
image=postgres:17.6-bookworm@sha256:f3bd19c606e442c3d7bdfa8002e03fe260a1023351e0ea4598032022b68dd6e3
docker_cmd=(docker --host=unix:///var/run/docker.sock)
cleanup() {
  local result=$?
  if [ "$result" -ne 0 ]; then "${docker_cmd[@]}" logs --tail 20 "$container" >&2 || true; fi
  "${docker_cmd[@]}" rm -fv "$container" >/dev/null 2>&1 || true
  rm -rf -- "$state"
}
trap cleanup EXIT

"${docker_cmd[@]}" run --name "$container" --network none --detach \
  --env POSTGRES_HOST_AUTH_METHOD=trust "$image" -c listen_addresses='' >/dev/null
for ((i=0;i<80;i++)); do
  if "${docker_cmd[@]}" logs "$container" 2>&1 | grep -q 'PostgreSQL init process complete; ready for start up.' &&
     "${docker_cmd[@]}" exec "$container" pg_isready -U postgres -q; then break; fi
  sleep 0.25
done
"${docker_cmd[@]}" exec "$container" pg_isready -U postgres -q
[[ $("${docker_cmd[@]}" inspect -f '{{.HostConfig.NetworkMode}}' "$container") == none ]]
db=("${docker_cmd[@]}" exec -i "$container" psql -XqAt -U postgres -v ON_ERROR_STOP=1)
"${db[@]}" -c "create role anon; create role authenticated; create role service_role bypassrls;
  create role authenticator noinherit login; grant anon,authenticated,service_role to authenticator;"
"${db[@]}" -c 'create database snapshot_source'
"${db[@]}" -c 'create database snapshot_restored'
"${db[@]}" -c 'create database snapshot_dropped_public'

for name in snapshot_source snapshot_restored snapshot_dropped_public; do
  "${db[@]}" -d "$name" <<'SQL'
create schema auth;
grant usage on schema auth to authenticated,service_role;
create function auth.uid() returns uuid language sql stable as $$
  select nullif(current_setting('request.jwt.claim.sub',true),'')::uuid
$$;
create table auth.users(id uuid primary key);
create schema storage;
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
insert into storage.buckets values ('fixture-docs','fixture-docs',false,100,array['image/png']);
create schema supabase_migrations;
create table supabase_migrations.schema_migrations(version text primary key,name text,statements text[]);
insert into supabase_migrations.schema_migrations values ('20000101000000','fixture-schema',array['select 1']);
SQL
done

"${db[@]}" -d snapshot_source <<'SQL'
create schema private;
create schema stayz_private;
create schema wantiss_discovery_private;
create schema wantiss_achievement_private;
create table wantiss_achievement_private.probe(id integer primary key);
alter table wantiss_achievement_private.probe enable row level security;
create schema wantiss_import_private;
create table wantiss_import_private.probe(id integer primary key);
alter table wantiss_import_private.probe enable row level security;
create schema wantiss_journey_private;
create table wantiss_journey_private.probe(id integer primary key);
alter table wantiss_journey_private.probe enable row level security;
create schema wantiss_search_private;
create table wantiss_search_private.probe(id integer primary key);
alter table wantiss_search_private.probe enable row level security;

create table public.fixture_cases(id uuid primary key, owner_id uuid not null references auth.users(id), notes text);
alter table public.fixture_cases enable row level security;
create policy fixture_owner on public.fixture_cases for select to authenticated using (owner_id=auth.uid());
revoke all on public.fixture_cases from public,anon,authenticated;
grant select on public.fixture_cases to authenticated;
create function private.fixture_hook() returns trigger language plpgsql as $$begin return new;end$$;
create trigger fixture_auth_hook after insert on auth.users for each row execute function private.fixture_hook();
insert into auth.users values ('00000000-0000-4000-8000-000000000001');
insert into public.fixture_cases values ('00000000-0000-4000-8000-000000000011',
 '00000000-0000-4000-8000-000000000001','synthetic schema-only exclusion');
SQL

"${docker_cmd[@]}" exec "$container" pg_dump -U postgres -d snapshot_source --schema-only --format=custom \
  --schema=public --schema=private --schema=stayz_private --schema=wantiss_discovery_private --schema=wantiss_achievement_private --schema=wantiss_import_private --schema=wantiss_journey_private --schema=wantiss_search_private > "$state/application-schema.dump"
"${docker_cmd[@]}" exec -i "$container" pg_restore -l < "$state/application-schema.dump" > "$state/toc"
if grep -Eq 'TABLE DATA|SEQUENCE SET' "$state/toc"; then exit 1; fi
"${db[@]}" -d snapshot_dropped_public -c 'drop schema public'
"${docker_cmd[@]}" exec -i "$container" pg_restore -U postgres -d snapshot_dropped_public \
  --exit-on-error --single-transaction < "$state/application-schema.dump"

# Keep the managed target public schema and every other TOC entry, including ACLs.
awk '/^[0-9]+; [0-9]+ [0-9]+ SCHEMA - public / {print ";" $0; found++; next}
  {print} END {if (found != 1) exit 1}' "$state/toc" > "$state/restore-toc"
"${docker_cmd[@]}" cp "$state/restore-toc" "$container:/tmp/wantiss-restore-toc"
"${docker_cmd[@]}" exec -i "$container" pg_restore -U postgres -d snapshot_restored \
  --exit-on-error --single-transaction --use-list=/tmp/wantiss-restore-toc < "$state/application-schema.dump"

for name in snapshot_restored snapshot_dropped_public; do
  "${db[@]}" -d "$name" -c 'create trigger fixture_auth_hook after insert on auth.users for each row execute function private.fixture_hook()'
  [[ $("${db[@]}" -d "$name" -c 'select count(*) from public.fixture_cases;') == 0 ]]
done

snapshot() {
  mkdir -p "$state/$2"
  "${db[@]}" -d "$1" < "$delivery3/baseline/catalog.sql" > "$state/$2/application-and-platform-catalog.json"
  "${db[@]}" -d "$1" < "$root/baseline/effective-permissions.sql" > "$state/$2/effective-permissions.json"
}

compare() {
  python3 "$root/baseline/compare-snapshots.py" "$state/reference" "$state/$1" \
    --expect-tables 5 --expect-routines 1
}

snapshot snapshot_source reference
snapshot snapshot_dropped_public dropped-public
set +e
compare dropped-public > "$state/dropped-public.json"
result=$?
set -e
[[ $result == 1 ]]
jq -e '.differences | any(.section == "permissions.schemas" and .object == ["public","authenticated"] and .status == "changed")' "$state/dropped-public.json" >/dev/null
echo 'PASS: dropping and recreating the managed public schema is detected as an effective-grant change.'

snapshot snapshot_restored clean
compare clean > "$state/clean.json" || { cat "$state/clean.json" >&2; exit 1; }
jq -e '.matches and .compared_sections == 18' "$state/clean.json" >/dev/null || { cat "$state/clean.json" >&2; exit 1; }
echo 'PASS: schema-only rebuild matches 18 catalog and effective-privilege sections, with zero restored operational rows.'

"${db[@]}" -d snapshot_restored -c "grant select(notes) on public.fixture_cases to anon;
  alter policy fixture_owner on public.fixture_cases using (true);"
snapshot snapshot_restored drift
set +e
compare drift > "$state/drift.json"
result=$?
set -e
[[ $result == 1 ]]
jq -e '.differences | any(.section == "permissions.column_overrides" and .status == "extra")' "$state/drift.json" >/dev/null
jq -e '.differences | any(.section == "catalog.policies" and .status == "changed")' "$state/drift.json" >/dev/null
echo 'PASS: comparator rejects an unexpected anonymous column grant and owner-policy expansion.'

"${db[@]}" -d snapshot_restored -c 'revoke select(notes) on public.fixture_cases from anon;
  alter policy fixture_owner on public.fixture_cases using (owner_id=auth.uid());'
snapshot snapshot_restored rolled-back
compare rolled-back > "$state/rolled-back.json"
jq -e '.matches' "$state/rolled-back.json" >/dev/null
echo 'PASS: rollback restores the clean catalog and effective grants.'

jq 'del(.migration_history)' "$state/clean/application-and-platform-catalog.json" > "$state/incomplete.json"
mv "$state/incomplete.json" "$state/clean/application-and-platform-catalog.json"
set +e
compare clean > "$state/incomplete-results.json" 2> "$state/incomplete-error.txt"
result=$?
set -e
[[ $result == 2 ]]
grep -q 'migration_history' "$state/incomplete-error.txt"
echo 'PASS: an incomplete migration ledger snapshot cannot pass as a match.'
