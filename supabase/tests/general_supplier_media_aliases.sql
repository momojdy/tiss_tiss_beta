-- Regression checks for the supplier media alias and composite kit migration.
-- No catalogue rows are written. Run after migration 20261224184044.
do $test$
declare src jsonb:='[
 {"source_sku_id":"B","options":["supplier configuration B"],"option_values":null,"image_url":"B"},
 {"source_sku_id":"A","options":["supplier configuration A"],"option_values":null,"image_url":"A"}
]';
 rows jsonb:='[
 {"source_sku_id":"A","name":"Design: Type I; Kit: Bare tool"},
 {"source_sku_id":"B","name":"Design: Type T; Kit: 1 battery + 1 charger"}
]';
 resolved jsonb; known jsonb;
begin
 resolved:=wantiss_import_private.general_resolve_staged_kit_options(src,rows);
 if resolved is distinct from jsonb_set(jsonb_set(src,'{0,option_values}','{"design":"Type T","kit":"1 battery + 1 charger"}'),'{1,option_values}','{"design":"Type I","kit":"Bare tool"}') then
  raise exception 'Kit options must preserve source SKU identity, order and image';
 end if;
 if wantiss_import_private.general_resolve_staged_kit_options(src,rows-1) is distinct from src
 or wantiss_import_private.general_resolve_staged_kit_options(src,jsonb_set(rows,'{0,source_sku_id}','"B"')) is distinct from src
 or wantiss_import_private.general_resolve_staged_kit_options(src,jsonb_set(rows,'{0,name}',rows->1->'name')) is distinct from src
 or wantiss_import_private.general_resolve_staged_kit_options(src,jsonb_set(rows,'{0,name}','"Kit: Bare tool; Packaging: Carton"')) is distinct from src
 or wantiss_import_private.general_resolve_staged_kit_options(src,jsonb_set(rows,'{0,name}','"Design: ; Kit: Bare tool"')) is distinct from src
 or wantiss_import_private.general_resolve_staged_kit_options(src,jsonb_set(rows,'{0,name}','"Design: Type I; Kit: Bare tool; Extra: Unverified"')) is distinct from src then
  raise exception 'Invalid, incomplete, mixed or duplicate kit group accepted';
 end if;
 known:=jsonb_set(src,'{0,option_values}','{"color":"Blue","size":"M"}');
 if wantiss_import_private.general_resolve_staged_kit_options(known,rows) is distinct from known then raise exception 'Provider groups overridden'; end if;
 if not (select relrowsecurity from pg_class where oid='wantiss_import_private.general_media_source_aliases'::regclass) then raise exception 'Alias RLS disabled'; end if;
 if exists(select 1 from pg_roles where rolname in ('anon','authenticated','service_role')
   and (has_table_privilege(rolname,'wantiss_import_private.general_media_source_aliases','SELECT,INSERT,UPDATE,DELETE')
    or has_function_privilege(rolname,'wantiss_import_private.general_ready_media_sources(uuid)','EXECUTE'))) then raise exception 'Direct alias access leaked'; end if;
end $test$;
