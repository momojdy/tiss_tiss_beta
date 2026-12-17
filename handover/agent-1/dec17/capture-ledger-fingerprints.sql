begin read only;
select coalesce(jsonb_agg(jsonb_build_object(
 'version', m.version,
 'statement_count', coalesce(cardinality(m.statements),0),
 'sql_md5', md5(array_to_string(m.statements,E'\n'))
) order by m.version),'[]'::jsonb)
from supabase_migrations.schema_migrations m;
commit;
