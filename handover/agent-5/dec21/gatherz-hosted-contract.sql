-- Catalog metadata only. No application routines or business rows are read.
with candidates(kind, qualified_name) as (
  select 'relation', n.nspname || '.' || c.relname
  from pg_class c join pg_namespace n on n.oid = c.relnamespace
  where n.nspname in ('public', 'private', 'wantiss_discovery_private')
    and c.relkind in ('r', 'v', 'm', 'p', 'f')
    and c.relname ~* 'gatherz|eventiss|^(events|event_organizers|event_tickets|organizer_profiles|ticket_inventory|ticket_orders|event_reports)$'
  union all
  select 'routine', n.nspname || '.' || p.proname
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
  where n.nspname in ('public', 'private', 'wantiss_discovery_private')
    and p.proname ~* 'gatherz|eventiss|^wantiss_event_|^wantiss_organizer_'
  union all
  select 'storage bucket', public_id.id
  from storage.buckets public_id
  where public_id.id ~* 'gatherz|eventiss|^event[-_]media$|^organizer[-_]media$'
)
select count(*) as named_candidates,
  coalesce(jsonb_agg(jsonb_build_object('kind', kind, 'name', qualified_name) order by kind, qualified_name), '[]') as matches
from candidates;
