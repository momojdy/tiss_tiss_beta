begin;
set local lock_timeout='3s';
-- Per-operation serialization. Do not lock a conversation for unrelated uploads.
do $migration$
declare
 target regprocedure := 'public.wantiss_send_voice_message(uuid,uuid,text,integer,uuid)'::regprocedure;
 anchor constant text := 'select id,status,feature,customer_id,business_id,participant_ids into c';
 guard constant text := $guard$perform pg_advisory_xact_lock(hashtextextended(actor::text||'/'||p_message_id::text,21163813));
 if exists(select from public.message_hidden_for_user h where h.user_id=actor and h.message_id=p_message_id)
   then raise exception 'Voice operation unavailable' using errcode='42501'; end if;
 $guard$;
 source text;
begin
 select prosrc into strict source from pg_proc where oid=target and not prosecdef;
 if encode(sha256(convert_to(replace(source,guard||anchor,anchor),'UTF8')),'hex')<>'317a1d0ba72438fc51adf300457d44cdb5bdf74c803a61fe86296522743e8128'
   or cardinality(string_to_array(source,guard||anchor))<>2 then raise exception 'Unexpected voice RPC'; end if;
 execute replace(pg_get_functiondef(target),guard||anchor,anchor);
 if (select prosrc from pg_proc where oid=target) is distinct from replace(source,guard||anchor,anchor) then raise exception 'RPC drift'; end if;
end $migration$;
drop policy wantiss_hidden_voice_read on storage.objects;
commit;
