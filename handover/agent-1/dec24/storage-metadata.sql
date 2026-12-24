begin read only;
select relrowsecurity,relforcerowsecurity,has_table_privilege('authenticated',c.oid,'select') reads,has_table_privilege('authenticated',c.oid,'insert') uploads, (select jsonb_build_object('public',public,'bytes',file_size_limit,'types',allowed_mime_types) from storage.buckets where id='wantiss-voice-notes') bucket from pg_class c where c.oid='storage.objects'::regclass;
commit;
