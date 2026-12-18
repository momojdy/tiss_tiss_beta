-- Narrow to category candidates before the existing market authorization check.
create or replace function public.wantiss_general_category_products(p_market_id uuid,p_category_id text,p_offset integer default 0,p_limit integer default 30) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare ids uuid[];
begin
 if auth.uid() is null or not wantiss_import_private.account_allowed(auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_market_id is null or not exists(select 1 from public.wantiss_shopping_markets where market_id=p_market_id and is_listed)
 or p_offset is null or p_offset not between 0 and 100000 or p_limit is null or p_limit not between 1 and 100
 or not exists(with recursive lineage as (select id,parent_id,active from wantiss_import_private.general_categories where id=p_category_id union all select p.id,p.parent_id,p.active from wantiss_import_private.general_categories p join lineage l on p.id=l.parent_id) select 1 from lineage where parent_id is null and not exists(select 1 from lineage where not active))
 then raise exception 'GENERAL_INVALID_CATEGORY_PAGE' using errcode='22023'; end if;
 with recursive branch as (
  select id from wantiss_import_private.general_categories where id=p_category_id
  union all
  select c.id from wantiss_import_private.general_categories c join branch b on c.parent_id=b.id where c.active
 ), candidates as materialized (
   select c.id,c.published_at from wantiss_import_private.general_catalogue c
   join branch b on b.id=c.taxonomy_category_id where c.status='published'
 )
 select array_agg(z.id order by z.published_at desc,z.id) into ids from (
  select c.id,c.published_at from candidates c
  where wantiss_import_private.catalogue_visible(c.id,p_market_id,auth.uid())
  order by c.published_at desc,c.id offset p_offset limit p_limit
 ) z;
 if ids is null then return '[]'::jsonb; end if;
 -- Reuse existing price, inventory, permission and product-card serialization.
 return public.wantiss_general_product_cards(p_market_id,ids);
end $$;
revoke all on function public.wantiss_general_category_products(uuid,text,integer,integer) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_category_products(uuid,text,integer,integer) to authenticated;

