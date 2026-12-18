-- Actionable classification queue for old or imported listings; no product is reclassified automatically.
create function public.wantiss_general_list_category_work(p_business_id uuid,p_offset integer default 0,p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';end if;
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023';end if;
 return coalesce((select jsonb_agg(jsonb_build_object('id',d.id,'title',d.title,'status',d.status,'platform',coalesce(d.platform,s.platform),'revision',d.revision,'job_id',d.job_id,'updated_at',d.updated_at,'category',d.category,'taxonomy_category_id',d.taxonomy_category_id) order by d.updated_at desc,d.id)
 from (select d.* from wantiss_import_private.general_drafts d where d.business_id=p_business_id
  and (d.taxonomy_category_id is null or exists(select 1 from wantiss_import_private.general_categories c where c.parent_id=d.taxonomy_category_id))
  order by d.updated_at desc,d.id offset p_offset limit p_limit) d
 left join wantiss_import_private.merchant_manager_sources s on d.platform is null and s.draft_id=d.id and s.business_id=d.business_id and s.apify_snapshot is not null),'[]'::jsonb);
end $$;
revoke all on function public.wantiss_general_list_category_work(uuid,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_list_category_work(uuid,integer,integer) to authenticated;

-- Staff review sees only the relevant business, product title, category and workflow status.
create function public.wantiss_general_admin_category_work(p_offset integer default 0,p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','view');
 if p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100 then raise exception 'GENERAL_INVALID_PAGE' using errcode='22023';end if;
 return coalesce((select jsonb_agg(to_jsonb(z) order by z.missing desc,z.updated_at desc,z.id) from (
 select d.id,d.title,d.status,d.category,d.taxonomy_category_id,d.updated_at,d.taxonomy_category_id is null missing,b.name business_name
 from wantiss_import_private.general_drafts d join public.businesses b on b.id=d.business_id
 where d.taxonomy_category_id is null or exists(select 1 from wantiss_import_private.general_categories c where c.parent_id=d.taxonomy_category_id)
 order by missing desc,d.updated_at desc,d.id offset p_offset limit p_limit
 ) z),'[]'::jsonb);
end $$;
revoke all on function public.wantiss_general_admin_category_work(integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_admin_category_work(integer,integer) to authenticated;
