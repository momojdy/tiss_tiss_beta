-- Keep original catalogue fields for edit checks and expose only display names from the linked active category.
CREATE OR REPLACE FUNCTION public.wantiss_general_admin_translation_work(p_offset integer DEFAULT 0, p_limit integer DEFAULT 20, p_query text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','view');
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 50 or length(coalesce(p_query,''))>160 then raise exception 'GENERAL_INVALID_TRANSLATION_PAGE' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.coverage,x.id) from (
 select c.id,c.title,c.description,c.category,b.name business_name,
 case when g.id is not null then jsonb_build_object('name_en',g.name_en,'name_fr',g.name_fr,
   'name_ht',g.name_ht,'name_es',g.name_es,'name_zh_hans',g.name_zh_hans) end category_names,
 (select count(*) from wantiss_import_private.general_product_localizations l where l.product_id=c.id and l.source_title=c.title and l.source_description is not distinct from c.description) coverage,
 coalesce((select jsonb_object_agg(l.locale,jsonb_build_object('title',l.title,'description',l.description,'search_terms',l.search_terms,'origin',l.origin,'updated_at',l.updated_at))
 from wantiss_import_private.general_product_localizations l where l.product_id=c.id and l.source_title=c.title and l.source_description is not distinct from c.description),'{}'::jsonb) translations
 from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id
 left join wantiss_import_private.general_categories g on g.id=c.taxonomy_category_id and g.active
 where c.status='published' and (nullif(btrim(p_query),'') is null or position(lower(btrim(p_query)) in lower(concat_ws(' ',c.title,c.category,b.name,g.name_en,g.name_fr,g.name_ht,g.name_es,g.name_zh_hans)))>0 or wantiss_import_private.general_localized_search_rank(c.id,c.title,c.description,p_query)>0)
 order by coverage,c.id offset p_offset limit p_limit
 )x),'[]'::jsonb);
end $function$;
