-- Monitor actual active catalogue variant display coverage using the existing moderation permission.
create or replace function public.wantiss_general_admin_translation_health() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','view');
 return (with counts as (
 select c.id,count(l.product_id) as translated from wantiss_import_private.general_catalogue c
 left join wantiss_import_private.general_product_localizations l on l.product_id=c.id and l.source_title=c.title and l.source_description is not distinct from c.description
 where c.status='published' group by c.id
 ), options as (
 select e.key dimension,e.value source_value,count(*) sku_count
 from wantiss_import_private.general_buyer_skus k join wantiss_import_private.general_catalogue c on c.id=k.product_id
 cross join lateral jsonb_each_text(case when jsonb_typeof(k.option_values)='object' then k.option_values else '{}'::jsonb end) e
 where c.status='published' and k.active group by e.key,e.value
 ), coverage as (
 select o.*,l.source_value is not null complete from options o
 left join wantiss_import_private.general_option_localizations l on l.dimension=o.dimension and l.source_value=o.source_value
 )
 select jsonb_build_object('products',count(*),'complete_products',count(*) filter(where translated=5),
 'translation_rows',coalesce(sum(translated),0),'required_rows',count(*)*5,
 'categories',(select count(*) from wantiss_import_private.general_categories where active),
 'complete_categories',(select count(*) from wantiss_import_private.general_categories where active and nullif(btrim(name_fr),'') is not null and nullif(btrim(name_ht),'') is not null and nullif(btrim(name_es),'') is not null and nullif(btrim(name_zh_hans),'') is not null),
 'option_values',(select count(*) from coverage),'complete_option_values',(select count(*) from coverage where complete),
 'untranslated_options',coalesce((select jsonb_agg(to_jsonb(z)) from (select dimension,source_value,sku_count from coverage where not complete order by sku_count desc,dimension,source_value limit 50) z),'[]'::jsonb)) from counts);
end $$;
revoke all on function public.wantiss_general_admin_translation_health() from public,anon,authenticated;
grant execute on function public.wantiss_general_admin_translation_health() to authenticated;
