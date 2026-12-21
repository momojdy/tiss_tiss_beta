begin read only;
select (select count(*) from pg_class c join pg_namespace n on c.relnamespace=n.oid where nspname ~ '^(public|private|.*_private)$' and relkind in ('r','p','v','m') and relname ilike '%glowz%') as named_relations, (select count(*) from pg_proc p join pg_namespace n on p.pronamespace=n.oid where nspname ~ '^(public|private|.*_private)$' and proname ilike '%glowz%') as named_routines, (select count(*) from storage.buckets where id ilike '%glowz%') as named_buckets;
commit;
