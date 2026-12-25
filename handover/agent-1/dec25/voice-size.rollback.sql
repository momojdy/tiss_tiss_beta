begin;
drop trigger wantiss_voice_size on storage.objects;
drop function private.wantiss_voice_size_guard();
commit;
