-- Isolated only. Requires Storage owner review before any managed-schema DDL.
begin;
set local lock_timeout='3s';
do $$begin
 if not exists(select from storage.buckets where id='wantiss-voice-notes' and not public and file_size_limit=6291456)
 then raise exception 'Voice bucket drift'; end if;
end$$;
create function private.wantiss_voice_size_guard() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if (case when new.metadata->>'size' ~ '^[0-9]{1,7}$'
     then (new.metadata->>'size')::int between 1 and 6291456 else false end) is not true then
   raise exception 'Invalid voice object size' using errcode='42501';
 end if;
 return new;
end $$;
revoke all on function private.wantiss_voice_size_guard() from public,anon,authenticated,service_role;
create trigger wantiss_voice_size before insert or update of bucket_id,metadata on storage.objects
for each row when (new.bucket_id='wantiss-voice-notes' and new.metadata ? 'size')
execute function private.wantiss_voice_size_guard();
commit;
