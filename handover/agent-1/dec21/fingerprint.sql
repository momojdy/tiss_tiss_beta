begin read only;
with ns as (select oid,nspname from pg_namespace where nspname in ('public','private') or nspname like '%\_private'),
rels as (select c.oid,c.relnamespace,c.relname,c.relrowsecurity from pg_class c where relkind in ('r','p')),
parts as (
select nspname,'table' k,relname name,concat_ws('|',relrowsecurity, (select string_agg(concat_ws(':',attname,format_type(atttypid,atttypmod),attnotnull),',' order by attnum) from pg_attribute where attrelid=r.oid and attnum>0 and not attisdropped),(select string_agg(pg_get_constraintdef(oid),',' order by conname) from pg_constraint where conrelid=r.oid),(select string_agg(concat_ws(':',polname,polcmd,pg_get_expr(polqual,polrelid),pg_get_expr(polwithcheck,polrelid)),',' order by polname) from pg_policy where polrelid=r.oid)) detail from ns join rels r on r.relnamespace=ns.oid
union all select nspname,'routine',proname||pg_get_function_identity_arguments(p.oid),pg_get_functiondef(p.oid) from ns join pg_proc p on pronamespace=ns.oid where prokind in ('f','p','w')
union all select nspname,'acl',rolname||':table:'||relname,concat_ws(',',has_schema_privilege(a.oid,ns.oid,'usage'),has_table_privilege(a.oid,r.oid,'select'),has_table_privilege(a.oid,r.oid,'insert'),has_table_privilege(a.oid,r.oid,'update'),has_table_privilege(a.oid,r.oid,'delete')) from ns join rels r on relnamespace=ns.oid cross join pg_roles a where rolname in ('anon','authenticated','service_role')
union all select nspname,'acl',rolname||':rpc:'||proname||pg_get_function_identity_arguments(p.oid),has_function_privilege(a.oid,p.oid,'execute')::text from ns join pg_proc p on pronamespace=ns.oid cross join pg_roles a where rolname in ('anon','authenticated','service_role'))
select nspname,k,count(*),encode(sha256(convert_to(string_agg(jsonb_build_array(name,detail)::text,E'\n' order by name collate "C"),'UTF8')),'hex') fingerprint from parts group by 1,2 order by 1,2;
commit;
