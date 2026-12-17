begin read only;
select jsonb_agg(jsonb_build_object('name',p.proname,'definition',pg_get_functiondef(p.oid),
'authenticated',has_function_privilege('authenticated',p.oid,'EXECUTE'),
'anonymous',has_function_privilege('anon',p.oid,'EXECUTE')) order by p.proname) as catalog
from pg_proc p where p.oid in (to_regprocedure('public.wantiss_secure_messages(uuid)'),
to_regprocedure('public.mark_conversation_read(uuid)'),to_regprocedure('public.wantiss_mark_messages_read(uuid)'),
to_regprocedure('public.wantiss_mark_friend_conversation_read(uuid)'));
commit;
