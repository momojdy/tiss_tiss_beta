-- Service-only market preparation. Keep all existing checks and scoped retirement behavior.
begin;
set local lock_timeout='3s';
do $migration$
declare
 undo constant boolean := false;
 target regprocedure := 'public.wantiss_merchant_manager_prepare_pilot_market(text,text,uuid,uuid,bigint,uuid)'::regprocedure;
 lock_anchor constant text := '  select * into c from wantiss_import_private.general_catalogue where draft_id=d.id and business_id=p_business for update;';
 auth_anchor constant text := '  return public.wantiss_general_reopen_published(p_business,p_draft,p_revision);';
 lock_guard constant text := $guard$  perform 1 from wantiss_import_private.general_drafts
    where id=p_draft and business_id=p_business and revision=p_revision and status='published' for update;
  if not found then raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001'; end if;
$guard$;
 auth_guard constant text := $guard$  perform 1 from public.wantiss_shopping_markets where market_id=p_market and is_listed for share;
  if not found then raise exception 'GENERAL_PUBLICATION_DISABLED' using errcode='42501'; end if;
  perform 1 from wantiss_import_private.general_catalogue_pilot_grants
    where business_id=p_business and market_id=p_market and user_id=actor and capability='publish'
      and revoked_at is null and not public_catalogue and merchant_direct_publication for share;
  if not found then raise exception 'GENERAL_PUBLICATION_DISABLED' using errcode='42501'; end if;
  perform 1 from wantiss_import_private.merchant_manager_sessions
    where access_hash=p_access and resource=p_resource and user_id=actor for share;
  perform 1 from wantiss_import_private.merchant_manager_grants
    where user_id=actor and business_id=p_business for share;
  perform private.wantiss_lock_workspace_manager(p_business);
  if not exists(select from wantiss_import_private.merchant_manager_sessions
       where access_hash=p_access and resource=p_resource and user_id=actor and revoked_at is null
       and expires_at>clock_timestamp() and access_expires_at>clock_timestamp())
    or not exists(select from wantiss_import_private.merchant_manager_grants
       where user_id=actor and business_id=p_business and revoked_at is null and expires_at>clock_timestamp())
    or wantiss_import_private.merchant_manager_allowed(actor,p_business) is not true
    or wantiss_import_private.catalogue_pilot_can_publish_directly(p_business,p_market,actor) is not true then
    raise exception 'GENERAL_PUBLICATION_DISABLED' using errcode='42501';
  end if;
$guard$;
 src text;
 original text;
 changed text;
begin
 if to_regprocedure('private.wantiss_lock_workspace_manager(uuid)') is null then raise exception 'Missing manager lock'; end if;
 select prosrc into strict src from pg_proc where oid=target and prosecdef and provolatile='v'
   and pg_get_userbyid(proowner)='postgres' and has_function_privilege('service_role',oid,'execute')
   and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('authenticated',oid,'execute');
 original:=case when undo then replace(replace(src,lock_guard,''),auth_guard,'') else src end;
 changed:=replace(replace(original,lock_anchor,lock_guard||lock_anchor),auth_anchor,auth_guard||auth_anchor);
 if encode(sha256(convert_to(original,'UTF8')),'hex')<>'11871fb661422a9aa5bd7bc4b35d7424903e3442067ef84717c64c8ceb12c4eb'
    or position(auth_guard in changed)=0 or position(lock_guard in changed)=0
    or (undo and changed<>src) then raise exception 'Unexpected market authority'; end if;
 if undo then changed:=original; end if;
 execute replace(pg_get_functiondef(target),src,changed);
 if (select prosrc from pg_proc where oid=target) is distinct from changed then raise exception 'Market guard mismatch'; end if;
end $migration$;
commit;
