#!/usr/bin/env bash
set -euo pipefail
umask 077

root=$(cd "$(dirname "$0")/.." && pwd -P)
work=$(mktemp -d /tmp/wantiss-wp05-export.XXXXXX)
container=wantiss-wp05-export-${work##*.}
image=postgres:17.6-bookworm@sha256:f3bd19c606e442c3d7bdfa8002e03fe260a1023351e0ea4598032022b68dd6e3
docker_cmd=(docker --host=unix:///var/run/docker.sock)
cleanup() {
  local status=$?
  if [ "$status" -ne 0 ]; then "${docker_cmd[@]}" logs --tail 30 "$container" >&2 || true; fi
  "${docker_cmd[@]}" rm -fv "$container" >/dev/null 2>&1 || true
  rm -rf -- "$work"
}
trap cleanup EXIT
"${docker_cmd[@]}" run --name "$container" --network none --detach \
  --env POSTGRES_HOST_AUTH_METHOD=trust "$image" -c listen_addresses='' >/dev/null
for ((i=0;i<80;i++)); do
  boot=$("${docker_cmd[@]}" logs "$container" 2>&1)
  if [[ $boot == *'PostgreSQL init process complete; ready for start up.'* ]] &&
     "${docker_cmd[@]}" exec "$container" pg_isready -U postgres -q; then break; fi
  if [[ $("${docker_cmd[@]}" inspect -f '{{.State.Running}}' "$container") != true ]]; then exit 1; fi
  sleep 0.25
done
"${docker_cmd[@]}" exec "$container" pg_isready -U postgres -q
[[ $("${docker_cmd[@]}" inspect -f '{{.HostConfig.NetworkMode}}' "$container") == none ]]
base_psql=("${docker_cmd[@]}" exec -i "$container" psql -X -U postgres -v ON_ERROR_STOP=1)
"${base_psql[@]}" -c 'create role anon; create role authenticated; create role service_role'
"${base_psql[@]}" -c 'create database captured'
"${base_psql[@]}" -c 'create database restored'
"${base_psql[@]}" -d captured <<'SQL'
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

create schema storage;
create schema auth;
create schema supabase_migrations;
create table auth.users(id uuid primary key);
create table storage.buckets(id text primary key,name text,public boolean,file_size_limit integer,allowed_mime_types text[]);
insert into storage.buckets values ('fixture-any','fixture-any',false,100,array['image/png']);
create table supabase_migrations.schema_migrations(version text primary key,name text,statements text[]);
insert into supabase_migrations.schema_migrations values ('20000101000000','fixture-schema',array['select 1']);
create table public.fixture_wallet(id uuid primary key, note text, owner_id uuid references auth.users(id));
insert into public.fixture_wallet(id,note) values(gen_random_uuid(),'synthetic row must not exist after restore');
alter table public.fixture_wallet enable row level security;
create policy fixture_wallet_closed on public.fixture_wallet for select to authenticated using (false);
grant select on public.fixture_wallet to authenticated;
create function private.fixture_app_hook() returns trigger language plpgsql as $$begin return new;end$$;
create trigger fixture_app_provision after insert on auth.users for each row execute function private.fixture_app_hook();
SQL

export WANTISS_CAPTURE_FIXTURE_CONTAINER=$container
cat > "$work/psql" <<'SH'
#!/bin/sh
exec docker --host=unix:///var/run/docker.sock exec -i -e PGOPTIONS "$WANTISS_CAPTURE_FIXTURE_CONTAINER" psql -U postgres -d captured "$@"
SH
cat > "$work/pg_dump" <<'SH'
#!/bin/sh
set -e
# A schema change commits after the export begins. It must be absent from
# the dump and both catalog manifests taken at the original snapshot.
docker --host=unix:///var/run/docker.sock exec "$WANTISS_CAPTURE_FIXTURE_CONTAINER" \
  psql -U postgres -d captured -qX -c 'create table public.changed_after_snapshot(id int)'
exec docker --host=unix:///var/run/docker.sock exec -i -e PGOPTIONS "$WANTISS_CAPTURE_FIXTURE_CONTAINER" pg_dump -U postgres -d captured "$@"
SH
chmod +x "$work/psql" "$work/pg_dump"
WANTISS_CAPTURE_PSQL="$work/psql" WANTISS_CAPTURE_PG_DUMP="$work/pg_dump" \
  "$root/baseline/capture-schema-only.sh" "$work/snapshot"
jq -e '.roles|any(.rolname=="authenticated")' "$work/snapshot/effective-permissions.json" >/dev/null
jq -e '.relations|all(.name!="changed_after_snapshot")' "$work/snapshot/effective-permissions.json" >/dev/null
(cd "$work/snapshot" && sha256sum -c SHA256SUMS)
jq -e '.migration_history[0].version == "20000101000000" and
  .managed_storage_bucket_config[0].id == "fixture-any" and
  .app_triggers_on_managed_tables[0].name == "fixture_app_provision"' \
  "$work/snapshot/application-and-platform-catalog.json" >/dev/null

"${base_psql[@]}" -d restored -c 'drop schema public; create schema auth; create table auth.users(id uuid primary key);'
"${docker_cmd[@]}" exec -i "$container" pg_restore -l \
  < "$work/snapshot/application-schema.dump" > "$work/list"
if grep -Eq 'TABLE DATA|SEQUENCE SET' "$work/list"; then
  echo 'Unexpected operational data in schema dump' >&2
  exit 1
fi
if grep -q 'changed_after_snapshot' "$work/list" "$work/snapshot/application-and-platform-catalog.json"; then
  echo 'A change escaped the exported snapshot' >&2
  exit 1
fi
[[ $("${base_psql[@]}" -d captured -At -c "select to_regclass('public.changed_after_snapshot') is not null") == t ]]
"${docker_cmd[@]}" exec -i "$container" pg_restore -U postgres -d restored --exit-on-error --single-transaction \
  < "$work/snapshot/application-schema.dump"
readback=$("${base_psql[@]}" -d restored -At -c "select count(*) from public.fixture_wallet; select relrowsecurity and has_table_privilege('authenticated',oid,'SELECT') from pg_class where oid='public.fixture_wallet'::regclass;")
[[ $readback == $'0\nt' ]]
echo 'PASS: one read-only snapshot for the dump and both manifests, no operational data, dependency-preserving restore, RLS and grant readback.'
"${base_psql[@]}" -d restored <<'SQL'
do $$begin
 if (select count(*) from pg_class where relname='probe' and relrowsecurity and not has_table_privilege('authenticated',oid,'select'))<>4 then raise exception 'Missing private probes or leaked grant'; end if;
end$$;
begin;
alter table wantiss_import_private.probe add column journey integer references wantiss_journey_private.probe;
grant select on wantiss_import_private.probe to authenticated;
do $$begin
 if not has_table_privilege('authenticated','wantiss_import_private.probe','select') then raise exception 'Missing upgrade'; end if;
end$$;
rollback;
do $$begin
 if has_table_privilege('authenticated','wantiss_import_private.probe','select') or exists(select from pg_attribute where attrelid='wantiss_import_private.probe'::regclass and attname='journey') then raise exception 'Rollback failed'; end if;
end$$;
SQL
echo 'PASS four additional private schemas, cross-schema FK upgrade, ACL and DDL rollback'
