begin read only;
with exposed as (
select r.role, p.oid, p.prosrc, p.proconfig, p.provolatile, p.prorettype
from pg_proc p cross join (values ('anon'),('authenticated')) r(role)
where p.pronamespace='public'::regnamespace and p.prosecdef and has_function_privilege(r.role,p.oid,'execute'))
select role,count(*) total,count(*) filter(where provolatile='v') volatile,
count(*) filter(where not exists(select from unnest(proconfig) s where s like 'search_path=%')) path_unset,
count(*) filter(where prosrc ~* 'auth\.(uid|jwt)\s*\(') actor_reference,
count(*) filter(where prosrc ~* 'wantiss_has_permission|admin_assert|staff_permission|admin_permission') staff_reference,
count(*) filter(where prosrc ~* 'business_members|merchant_can_operate|general_member|member_allowed') membership_reference,
count(*) filter(where prosrc ~* '\mexecute\M') dynamic_reference,
count(*) filter(where prosrc ~* '\m(insert|update|delete|merge|truncate)\M') write_reference
from exposed group by role order by role;
commit;
