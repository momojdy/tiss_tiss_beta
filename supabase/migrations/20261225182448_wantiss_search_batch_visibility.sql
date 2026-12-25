-- Batch the identical market/actor visibility predicate. catalogue_visible
-- already delegates to this same function with a singleton product ID.
-- Do not change search terms, filters, ranking, market or permissions.
do $$
declare f regprocedure; source text; old_pred constant text:='wantiss_import_private.catalogue_visible(c.id,p_market_id,u)'; new_pred constant text:='c.id in (select v.id from wantiss_import_private.general_visible_catalogue_ids(p_market_id,u,null,null) v)';
begin
 foreach f in array array[
 'wantiss_search_private.market_search_v5(uuid,text,text,text,text,text,boolean,boolean,integer,integer,boolean,jsonb,bigint,bigint,text)'::regprocedure,
 'wantiss_search_private.market_search_v6(uuid,text,text,text,text,text,boolean,boolean,integer,integer,boolean,jsonb,bigint,bigint,text,uuid)'::regprocedure
 ] loop
  source:=pg_get_functiondef(f);
  if (length(source)-length(replace(source,old_pred,'')))/length(old_pred)<>1 then raise exception 'SEARCH_VISIBILITY_PATCH_CONTEXT_CHANGED';end if;
  execute replace(source,old_pred,new_pred);
 end loop;
end $$;
