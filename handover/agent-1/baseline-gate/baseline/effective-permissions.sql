begin read only;
set local search_path = pg_catalog;
with scope(name) as (
  values ('public'),('private'),('stayz_private'),('wantiss_discovery_private'), ('wantiss_achievement_private'), ('wantiss_import_private'), ('wantiss_journey_private'), ('wantiss_search_private'),
         ('auth'),('storage'),('realtime')
), namespaces as (
  select n.oid,n.nspname from pg_namespace n join scope s on s.name=n.nspname
), roles as (
  select oid,rolname,rolsuper,rolinherit,rolcreaterole,rolcanlogin,rolbypassrls
  from pg_roles where rolname in (
    'anon','authenticated','service_role','authenticator','supabase_auth_admin',
    'supabase_storage_admin','supabase_realtime_admin'
  )
), relations as (
  select c.oid,c.relname,c.relkind,n.nspname
  from pg_class c join namespaces n on n.oid=c.relnamespace
  where c.relkind in ('r','p','v','m','f')
)
select jsonb_build_object(
  'roles', (select coalesce(jsonb_agg(to_jsonb(r)-'oid' order by r.rolname),'[]')
    from roles r),
  'memberships', (select coalesce(jsonb_agg(jsonb_build_object(
    'role',pg_get_userbyid(m.roleid),'member',pg_get_userbyid(m.member),
    'grantor',pg_get_userbyid(m.grantor),'admin',m.admin_option,'inherit',m.inherit_option,
    'set',m.set_option) order by pg_get_userbyid(m.roleid),pg_get_userbyid(m.member),pg_get_userbyid(m.grantor)),'[]')
    from pg_auth_members m where m.roleid in (select oid from roles) or m.member in (select oid from roles)),
  'schemas', (select coalesce(jsonb_agg(jsonb_build_object(
    'schema',n.nspname,'role',r.rolname,'usage',has_schema_privilege(r.oid,n.oid,'USAGE'),
    'create',has_schema_privilege(r.oid,n.oid,'CREATE')) order by n.nspname,r.rolname),'[]')
    from namespaces n cross join roles r),
  'relations', (select coalesce(jsonb_agg(jsonb_build_object(
    'schema',c.nspname,'name',c.relname,'role',r.rolname,'grants',coalesce((
      select jsonb_agg(p.name order by p.name)
      from unnest(array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE','REFERENCES','TRIGGER','MAINTAIN']) p(name)
      where has_table_privilege(r.oid,c.oid,p.name)
    ),'[]')) order by c.nspname,c.relname,r.rolname),'[]')
    from relations c cross join roles r),
  'column_overrides', (select coalesce(jsonb_agg(jsonb_build_object(
    'schema',c.nspname,'relation',c.relname,'name',a.attname,'role',r.rolname,'grants',coalesce((
      select jsonb_agg(p.name order by p.name)
      from unnest(array['SELECT','INSERT','UPDATE','REFERENCES']) p(name)
      where has_column_privilege(r.oid,c.oid,a.attnum,p.name)
    ),'[]')) order by c.nspname,c.relname,a.attname,r.rolname),'[]')
    from relations c join pg_attribute a on a.attrelid=c.oid cross join roles r
    where a.attnum>0 and not a.attisdropped and a.attacl is not null),
  'routines', (select coalesce(jsonb_agg(jsonb_build_object(
    'schema',n.nspname,'name',p.proname,'args',pg_get_function_identity_arguments(p.oid),
    'role',r.rolname,'execute',has_function_privilege(r.oid,p.oid,'EXECUTE'))
    order by n.nspname,p.proname,pg_get_function_identity_arguments(p.oid),r.rolname),'[]')
    from pg_proc p join namespaces n on n.oid=p.pronamespace cross join roles r where p.prokind in ('f','p','w')),
  'sequences', (select coalesce(jsonb_agg(jsonb_build_object(
    'schema',n.nspname,'name',c.relname,'role',r.rolname,'grants',coalesce((
      select jsonb_agg(p.name order by p.name)
      from unnest(array['SELECT','UPDATE','USAGE']) p(name)
      where has_sequence_privilege(r.oid,c.oid,p.name)
    ),'[]')) order by n.nspname,c.relname,r.rolname),'[]')
    from pg_class c join namespaces n on n.oid=c.relnamespace cross join roles r where c.relkind='S'),
  'default_acl', (select coalesce(jsonb_agg(jsonb_build_object(
    'role',pg_get_userbyid(d.defaclrole),'schema',coalesce(n.nspname,''),
    'kind',d.defaclobjtype,'acl',d.defaclacl) order by pg_get_userbyid(d.defaclrole),n.nspname,d.defaclobjtype),'[]')
    from pg_default_acl d left join namespaces n on n.oid=d.defaclnamespace
    where d.defaclnamespace=0 or n.oid is not null)
);
commit;
