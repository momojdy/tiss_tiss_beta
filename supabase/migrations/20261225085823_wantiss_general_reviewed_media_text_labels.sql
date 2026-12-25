-- Display-only localization of reviewed supplier text regions. Never replaces
-- the approved photo, storage path, SKU link, image order or merchant stock.
create table wantiss_import_private.general_media_text_labels (
 product_id uuid not null references wantiss_import_private.general_catalogue(id) on delete cascade,
 media_id uuid not null references wantiss_import_private.general_media(id) on delete cascade,
 source_sha256 text not null check(source_sha256 ~ '^[a-f0-9]{64}$'),
 kind text not null check(kind in ('supplier_china_stock','two_piece_set')),
 x integer not null check (x>=0), y integer not null check (y>=0),
 w integer not null check(w>0), h integer not null check(h>0),
 reviewed_at timestamptz not null default now(),
 primary key(product_id,media_id)
);
alter table wantiss_import_private.general_media_text_labels enable row level security;
revoke all on wantiss_import_private.general_media_text_labels from public,anon,authenticated,service_role;
-- Private view exposes only currently approved, same-draft, same-hash labels.
create view wantiss_import_private.general_reviewed_media_labels with (security_invoker=true) as
 select l.product_id,l.media_id,l.kind,l.x,l.y,l.w,l.h,m.width,m.height
 from wantiss_import_private.general_media_text_labels l
 join wantiss_import_private.general_catalogue c on c.id=l.product_id and c.status='published'
 join wantiss_import_private.general_drafts d on d.id=c.draft_id and d.business_id=c.business_id and d.status='published' and d.rights_confirmed
 join wantiss_import_private.general_catalogue_media cm on cm.product_id=c.id and cm.media_id=l.media_id
 join wantiss_import_private.general_media m on m.id=cm.media_id and m.draft_id=d.id and m.state='ready' and m.sha256=l.source_sha256
 where l.x+l.w<=m.width and l.y+l.h<=m.height;
revoke all on wantiss_import_private.general_reviewed_media_labels from public,anon,authenticated,service_role;
-- Called only by already-authenticated media edge functions, and rechecks the
-- same account and market visibility rules before returning safe display data.
create function public.wantiss_general_buyer_media_text_labels(p_actor uuid,p_market_id uuid,p_media_ids uuid[])
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(l.media_id::text,
   jsonb_build_object('version',1,'kind',l.kind,'x',l.x,'y',l.y,'w',l.w,'h',l.h,'width',l.width,'height',l.height)),'{}'::jsonb)
 from wantiss_import_private.general_reviewed_media_labels l
 where cardinality(p_media_ids) between 1 and 60 and l.media_id=any(p_media_ids)
 and wantiss_import_private.account_allowed(p_actor)
 and wantiss_import_private.catalogue_visible(l.product_id,p_market_id,p_actor);
$$;
revoke all on function public.wantiss_general_buyer_media_text_labels(uuid,uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.wantiss_general_buyer_media_text_labels(uuid,uuid,uuid[]) to service_role;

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
 (select count(*) from wantiss_import_private.general_reviewed_media_labels l where l.product_id=c.id) localized_photo_count,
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
