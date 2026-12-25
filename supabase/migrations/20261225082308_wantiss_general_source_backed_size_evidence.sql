-- Supplier size evidence: exact private source snapshot and validated, public-safe measurements.
-- No changes to published product, stock, media mappings, payments, or market authorization.
create table wantiss_import_private.general_product_size_evidence (
 product_id uuid not null references wantiss_import_private.general_catalogue(id) on delete cascade,
 supplier_product_id text not null,
 image_index integer not null check (image_index>=0),
 source_url text not null,
 source_sha256 text not null check (source_sha256 ~ '^[a-f0-9]{64}$'),
 part text not null check (part in ('garment','top','shorts')),
 presentation jsonb not null check (jsonb_typeof(presentation)='object' and presentation->>'part'=part and presentation->>'unit' in ('cm','unlabelled')),
 reviewed_at timestamptz not null default now(),
 primary key(product_id,image_index,part)
);
alter table wantiss_import_private.general_product_size_evidence enable row level security;
revoke all on wantiss_import_private.general_product_size_evidence from public,anon,authenticated,service_role;
create function wantiss_import_private.general_verified_size_evidence(p_product_id uuid) returns jsonb
language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(e.presentation order by e.image_index,e.part),'[]'::jsonb)
 from wantiss_import_private.general_product_size_evidence e
 join wantiss_import_private.general_catalogue c on c.id=e.product_id
 join wantiss_import_private.merchant_manager_sources s on s.draft_id=c.draft_id and s.business_id=c.business_id and s.product_id=e.supplier_product_id
 where e.product_id=p_product_id and c.status='published'
   and s.apify_snapshot->'description_images'->>e.image_index=e.source_url;
$$;
revoke all on function wantiss_import_private.general_verified_size_evidence(uuid) from public,anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.wantiss_general_product_service(p_market_id uuid, p_product_id uuid)
 RETURNS jsonb
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
 select jsonb_build_object('product_id',c.id,'size_evidence',wantiss_import_private.general_verified_size_evidence(c.id),'weight_grams',c.weight_grams,'return_window_days',policy.return_window_days,
   'delivery_available',wantiss_import_private.general_has_delivery_rate(c.business_id,p_market_id,c.currency),
   'pickup_available',exists(select 1 from wantiss_import_private.general_store_pickup x
     where x.business_id=c.business_id and x.market_id=p_market_id and x.enabled
       and wantiss_import_private.country_matches(m.country_code,b.country) and length(btrim(b.address))>0))
 from wantiss_import_private.general_catalogue c
 join public.businesses b on b.id=c.business_id
 join public.wantiss_shopping_markets m on m.market_id=p_market_id and m.is_listed
 left join wantiss_import_private.general_market_order_policy policy on policy.market_id=p_market_id
 where c.id=p_product_id and auth.uid() is not null and wantiss_import_private.account_allowed(auth.uid())
   and wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid());
$function$;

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
 wantiss_import_private.general_verified_size_evidence(c.id) size_evidence,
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

