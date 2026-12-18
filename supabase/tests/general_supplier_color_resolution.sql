-- Pure regression checks. No catalogue writes.
do $test$
declare
 src jsonb:='[
  {"source_sku_id":"A","image_url":"front","option_values":{"color":"Black and White","size":"39"}},
  {"source_sku_id":"B","image_url":"side","option_values":{"color":"Black and White","size":"39"}}
 ]';
 labels jsonb:='[
  {"source_sku_id":"B","name":"Color: Black/White; Size: 39"},
  {"source_sku_id":"A","name":"Color: White/Black; Size: 39"}
 ]';
 resolved jsonb;
begin
 resolved:=wantiss_import_private.general_resolve_staged_options(src,labels);
 if resolved is distinct from jsonb_set(jsonb_set(src,'{0,option_values,color}','"White/Black"'),
    '{1,option_values,color}','"Black/White"') then
  raise exception 'Incorrect ID, order, options or provenance';
 end if;
 if wantiss_import_private.general_resolve_staged_options(src,labels-1) is distinct from src
 or wantiss_import_private.general_resolve_staged_options(src,jsonb_set(labels,'{0,name}','"Color: Black/White; Size: 40"')) is distinct from src
 or wantiss_import_private.general_resolve_staged_options(src,jsonb_set(labels,'{1,name}',labels->0->'name')) is distinct from src
 or wantiss_import_private.general_resolve_staged_options(resolved,labels) is distinct from resolved then
  raise exception 'Unsafe or unnecessary relabeling';
 end if;
end $test$;
