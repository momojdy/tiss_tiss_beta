begin read only;
with app_schemas(name) as (
  values ('public'), ('private'), ('stayz_private'), ('wantiss_discovery_private'), ('wantiss_achievement_private'), ('wantiss_import_private'), ('wantiss_journey_private'), ('wantiss_search_private')
), app_relations as (
  select c.oid, n.nspname, c.relname, c.relkind, c.relrowsecurity, c.relforcerowsecurity,
         c.relreplident, c.relacl, c.relowner
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  join app_schemas s on s.name=n.nspname
  where c.relkind in ('r','p','v','m','S')
)
select jsonb_build_object(
  'captured_at', now(),
  'postgres_version', current_setting('server_version'),
  'extensions', (select jsonb_agg(jsonb_build_object('extension',e.extname,'version',e.extversion,'schema',n.nspname) order by e.extname)
    from pg_extension e join pg_namespace n on n.oid=e.extnamespace),
  'relations', (select jsonb_agg(jsonb_build_object('schema',nspname,'name',relname,'kind',relkind,
    'row_security',relrowsecurity,'forced_row_security',relforcerowsecurity,
    'replica_identity',relreplident,'acl',relacl,'owner',pg_get_userbyid(relowner)) order by nspname,relname)
    from app_relations),
  'routines', (select jsonb_agg(jsonb_build_object('schema',n.nspname,'name',p.proname,
    'args',pg_get_function_identity_arguments(p.oid),'md5',md5(pg_get_functiondef(p.oid)),
    'definer',p.prosecdef,'acl',p.proacl,'owner',pg_get_userbyid(p.proowner),
    'anonymous_execute',has_function_privilege('anon',p.oid,'EXECUTE'),
    'authenticated_execute',has_function_privilege('authenticated',p.oid,'EXECUTE'))
    order by n.nspname,p.proname,pg_get_function_identity_arguments(p.oid))
    from pg_proc p join pg_namespace n on n.oid=p.pronamespace
    join app_schemas s on s.name=n.nspname where p.prokind in ('f','p','w')),
  'constraints', (select jsonb_agg(jsonb_build_object('schema',a.nspname,'relation',a.relname,'name',c.conname,
    'definition',pg_get_constraintdef(c.oid)) order by a.nspname,a.relname,c.conname)
    from app_relations a join pg_constraint c on c.conrelid=a.oid),
  'indexes', (select jsonb_agg(to_jsonb(i) order by i.schemaname,i.tablename,i.indexname)
    from pg_indexes i join app_schemas s on s.name=i.schemaname),
  'app_triggers_on_managed_tables', (select jsonb_agg(jsonb_build_object('schema',n.nspname,'table',c.relname,
    'name',t.tgname,'enabled',t.tgenabled,'definition',pg_get_triggerdef(t.oid)) order by n.nspname,c.relname,t.tgname)
    from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace
    join pg_proc p on p.oid=t.tgfoid join pg_namespace fn on fn.oid=p.pronamespace
    join app_schemas s on s.name=fn.nspname where not t.tgisinternal and n.nspname in ('auth','storage','realtime')),
  'policies', (select jsonb_agg(to_jsonb(p) order by p.schemaname,p.tablename,p.policyname)
    from pg_policies p where p.schemaname in ('auth','storage','realtime')
      or exists(select 1 from app_schemas s where s.name=p.schemaname)),
  'managed_storage_bucket_config', (select jsonb_agg(jsonb_build_object('id',b.id,'name',b.name,'public',b.public,
    'file_size_limit',b.file_size_limit,'allowed_mime_types',b.allowed_mime_types) order by b.id)
    from storage.buckets b),
  'publication', (select jsonb_agg(to_jsonb(t) order by t.schemaname,t.tablename)
    from pg_publication_tables t join app_schemas s on s.name=t.schemaname where pubname='supabase_realtime'),
  'migration_history', (select jsonb_agg(jsonb_build_object('version',m.version,'name',m.name,
    'statements',coalesce(cardinality(m.statements),0),'md5',md5(array_to_string(m.statements,E'\n'))) order by m.version)
    from supabase_migrations.schema_migrations m)
);
commit;
