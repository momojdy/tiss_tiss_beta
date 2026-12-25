begin;
set local lock_timeout='3s';
do $patch$
declare
 undo constant boolean := false;
 target regprocedure:='public.wantiss_general_order_media(uuid,uuid,bigint,uuid[])'::regprocedure;
 anchor constant text:='  -- Published-only compatibility';
 guard constant text:=$guard$  if draft.status='published' then
    perform 1 from wantiss_import_private.general_catalogue
      where draft_id=draft.id and business_id=p_business_id for update;
  end if;
  perform private.wantiss_lock_workspace_manager(p_business_id);
  if wantiss_import_private.general_member(p_business_id,auth.uid()) is not true then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
$guard$;
 src text; original text; replacement text;
begin
 if to_regprocedure('private.wantiss_lock_workspace_manager(uuid)') is null then raise exception 'Missing manager lock';end if;
 select prosrc into strict src from pg_proc where oid=target and prosecdef and provolatile='v'
  and pg_get_userbyid(proowner)='postgres' and has_function_privilege('authenticated',oid,'execute')
  and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('service_role',oid,'execute');
 original:=case when undo then replace(src,guard,'') else src end;
 if encode(sha256(convert_to(original,'UTF8')),'hex')<>'62099bc128621b6266b0d607aadf1b83a43a296d2fcf89a855f712565969fcc0'
  or cardinality(string_to_array(original,anchor))<>2 or (undo and replace(original,anchor,guard||anchor)<>src)
  then raise exception 'Unexpected gallery definition';end if;
 replacement:=case when undo then original else replace(original,anchor,guard||anchor) end;
 execute replace(pg_get_functiondef(target),src,replacement);
 if (select prosrc from pg_proc where oid=target) is distinct from replacement then raise exception 'Gallery guard mismatch';end if;
end $patch$;
commit;
