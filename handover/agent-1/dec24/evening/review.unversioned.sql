-- Separate from workspace review. Preserve owner, function attributes and grants.
begin;
set local lock_timeout='3s';
do $migration$
declare
 undo constant boolean := false;
 guard constant text := $guard$
 if auth.uid() is null or public.wantiss_has_permission('ecosystem','edit') is not true
    or public.wantiss_has_permission('content.publish','manage') is not true then
   raise exception 'Reviewer permission required' using errcode='42501';
 end if;$guard$;
 item record;
 src text;
 original text;
 next_body text;
begin
 for item in select * from (values
  ('public.stayz_admin_property_decision(uuid,boolean)'::regprocedure,
   'select * into strict l from public.stayz_listings where id=p_id for update;',
   '56b606ac8f3665551cbc7a3cb49b18c360ce3dca5f5d5b84900e16f471b4ce89'),
  ('private.wantiss_stayz_verify_country_v1(uuid,text,uuid,uuid)'::regprocedure,
   'select * into strict listing from public.stayz_listings where id = p_listing for update;',
   '90b37b5b3092739063b5712fceb3fbba17098ab1526d2d4a77293a5b78ef3d64')
 ) t(fn,anchor,digest) loop
  select prosrc into strict src from pg_proc where oid=item.fn and prosecdef and provolatile='v'
   and pg_get_userbyid(proowner)='postgres' and not has_function_privilege('anon',oid,'execute')
   and has_function_privilege('authenticated',oid,'execute');
  original := case when undo then replace(src,item.anchor||guard,item.anchor) else src end;
  if encode(sha256(convert_to(original,'UTF8')),'hex')<>item.digest
    or cardinality(string_to_array(original,item.anchor))<>2
    or (undo and src=original) then raise exception 'Unexpected review function %',item.fn; end if;
  next_body := case when undo then original else replace(src,item.anchor,item.anchor||guard) end;
  execute replace(pg_get_functiondef(item.fn),src,next_body);
  if (select prosrc from pg_proc where oid=item.fn) is distinct from next_body
   then raise exception 'Review guard replacement failed'; end if;
 end loop;
end $migration$;
commit;
