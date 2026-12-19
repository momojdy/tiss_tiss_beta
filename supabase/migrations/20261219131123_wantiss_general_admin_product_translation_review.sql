-- Admin review and maintenance for product localization. Existing importer moderation permission
-- gates reads and writes; original catalogue publication, prices, inventory and business names are unchanged.
create table wantiss_import_private.general_product_localization_events (
 id bigint generated always as identity primary key,product_id uuid not null,locale text not null,
 actor uuid not null,reason text not null,previous jsonb,current jsonb not null,created_at timestamptz not null default now()
);
alter table wantiss_import_private.general_product_localization_events enable row level security;
revoke all on wantiss_import_private.general_product_localization_events from public,anon,authenticated,service_role;

create function public.wantiss_general_admin_translation_health() returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','view');
 return (with counts as (
 select c.id,count(l.product_id) as translated from wantiss_import_private.general_catalogue c
 left join wantiss_import_private.general_product_localizations l on l.product_id=c.id and l.source_title=c.title and l.source_description is not distinct from c.description
 where c.status='published' group by c.id
 )
 select jsonb_build_object('products',count(*),'complete_products',count(*) filter(where translated=5),
 'translation_rows',coalesce(sum(translated),0),'required_rows',count(*)*5,
 'categories',(select count(*) from wantiss_import_private.general_categories),
 'complete_categories',(select count(*) from wantiss_import_private.general_categories where name_fr is not null and name_ht is not null and name_es is not null and name_zh_hans is not null)) from counts);
end $$;
revoke all on function public.wantiss_general_admin_translation_health() from public,anon,authenticated;
grant execute on function public.wantiss_general_admin_translation_health() to authenticated;

create function public.wantiss_general_admin_translation_work(p_offset integer default 0,p_limit integer default 20,p_query text default null) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','view');
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 50 or length(coalesce(p_query,''))>160 then raise exception 'GENERAL_INVALID_TRANSLATION_PAGE' using errcode='22023'; end if;
 return coalesce((select jsonb_agg(to_jsonb(x) order by x.coverage,x.id) from (
 select c.id,c.title,c.description,c.category,b.name business_name,
 (select count(*) from wantiss_import_private.general_product_localizations l where l.product_id=c.id and l.source_title=c.title and l.source_description is not distinct from c.description) coverage,
 coalesce((select jsonb_object_agg(l.locale,jsonb_build_object('title',l.title,'description',l.description,'search_terms',l.search_terms,'origin',l.origin,'updated_at',l.updated_at))
 from wantiss_import_private.general_product_localizations l where l.product_id=c.id and l.source_title=c.title and l.source_description is not distinct from c.description),'{}'::jsonb) translations
 from wantiss_import_private.general_catalogue c join public.businesses b on b.id=c.business_id
 where c.status='published' and (nullif(btrim(p_query),'') is null or position(lower(btrim(p_query)) in lower(concat_ws(' ',c.title,c.category,b.name)))>0 or wantiss_import_private.general_localized_search_rank(c.id,c.title,c.description,p_query)>0)
 order by coverage,c.id offset p_offset limit p_limit
 )x),'[]'::jsonb);
end $$;
revoke all on function public.wantiss_general_admin_translation_work(integer,integer,text) from public,anon,authenticated;
grant execute on function public.wantiss_general_admin_translation_work(integer,integer,text) to authenticated;

create function public.wantiss_general_admin_save_translation(p_product_id uuid,p_source_title text,p_source_description text,p_locale text,p_title text,p_description text,p_search_terms text[],p_expected_updated_at timestamptz,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare row_source wantiss_import_private.general_catalogue%rowtype; old_row wantiss_import_private.general_product_localizations%rowtype; saved wantiss_import_private.general_product_localizations%rowtype;
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','manage');
 perform wantiss_import_private.require_reason(p_reason);
 select * into row_source from wantiss_import_private.general_catalogue where id=p_product_id for update;
 if not found or row_source.status<>'published' or row_source.title is distinct from p_source_title or row_source.description is distinct from p_source_description then raise exception 'GENERAL_TRANSLATION_SOURCE_CHANGED' using errcode='40001'; end if;
 if p_locale is null or p_locale not in ('en','fr','ht','es','zh-Hans') or p_title is null or length(btrim(p_title)) not between 1 and 500 or p_description is null or length(p_description)>20000
 or (length(btrim(coalesce(p_source_description,'')))>0 and length(btrim(p_description))=0)
 or p_search_terms is null or cardinality(p_search_terms)>24 or exists(select 1 from unnest(p_search_terms) term where term is null or length(btrim(term)) not between 1 and 96)
 then raise exception 'GENERAL_INVALID_TRANSLATION' using errcode='22023'; end if;
 select * into old_row from wantiss_import_private.general_product_localizations where product_id=p_product_id and locale=p_locale;
 if old_row.product_id is not null and old_row.source_title=p_source_title and old_row.source_description is not distinct from p_source_description then
 if old_row.updated_at is distinct from p_expected_updated_at then raise exception 'GENERAL_TRANSLATION_CONFLICT' using errcode='40001'; end if;
 elsif p_expected_updated_at is not null then raise exception 'GENERAL_TRANSLATION_CONFLICT' using errcode='40001'; end if;
 insert into wantiss_import_private.general_product_localizations(product_id,locale,source_title,source_description,title,description,search_terms,origin)
 values(p_product_id,p_locale,p_source_title,p_source_description,btrim(p_title),p_description,p_search_terms,'manual')
 on conflict(product_id,locale) do update set source_title=excluded.source_title,source_description=excluded.source_description,title=excluded.title,description=excluded.description,search_terms=excluded.search_terms,origin='manual',updated_at=now()
 returning * into saved;
 insert into wantiss_import_private.general_product_localization_events(product_id,locale,actor,reason,previous,current)
 values(p_product_id,p_locale,auth.uid(),btrim(p_reason),case when old_row.product_id is null then null else to_jsonb(old_row) end,to_jsonb(saved));
 return to_jsonb(saved);
end $$;
revoke all on function public.wantiss_general_admin_save_translation(uuid,text,text,text,text,text,text[],timestamptz,text) from public,anon,authenticated;
grant execute on function public.wantiss_general_admin_save_translation(uuid,text,text,text,text,text,text[],timestamptz,text) to authenticated;
