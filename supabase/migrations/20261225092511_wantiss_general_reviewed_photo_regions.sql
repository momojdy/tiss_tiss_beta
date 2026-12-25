-- Supports multiple reviewed supplier-text regions on the same original photo.
-- No storage, stock, pricing, market or merchant authorization changes.
create function wantiss_import_private.valid_reviewed_photo_regions(p_regions jsonb,p_width integer,p_height integer)
returns boolean language plpgsql immutable set search_path='' as $$
declare r jsonb; loc text; coord text;
begin
 if p_width is null or p_height is null or p_width<1 or p_height<1 or p_regions is null or jsonb_typeof(p_regions)<>'array' then return false; end if;
 if jsonb_array_length(p_regions) not between 1 and 64 then return false; end if;
 for r in select value from jsonb_array_elements(p_regions) loop
  if jsonb_typeof(r)<>'object' or coalesce(r->>'tone','') not in ('light','dark') or jsonb_typeof(r->'copy') is distinct from 'object' then return false; end if;
  foreach coord in array array['x','y','w','h'] loop
   if jsonb_typeof(r->coord) is distinct from 'number' or coalesce(r->>coord,'') !~ '^[0-9]{1,9}$' then return false; end if;
  end loop;
  if (r->>'w')::bigint<1 or (r->>'h')::bigint<1 or (r->>'x')::bigint+(r->>'w')::bigint>p_width or (r->>'y')::bigint+(r->>'h')::bigint>p_height then return false; end if;
  foreach loc in array array['en','fr','ht','es'] loop
   if jsonb_typeof(r->'copy'->loc) is distinct from 'string' or length(btrim(r->'copy'->>loc)) not between 1 and 600 then return false; end if;
  end loop;
 end loop;
 return true;
end $$;
revoke all on function wantiss_import_private.valid_reviewed_photo_regions(jsonb,integer,integer) from public,anon,authenticated,service_role;

alter table wantiss_import_private.general_media_text_labels add column regions jsonb;
alter table wantiss_import_private.general_media_text_labels drop constraint general_media_text_labels_kind_check;
alter table wantiss_import_private.general_media_text_labels add constraint general_media_text_labels_kind_check
 check ((kind in ('supplier_china_stock','two_piece_set') and regions is null) or
        (kind='reviewed_regions' and regions is not null and wantiss_import_private.valid_reviewed_photo_regions(regions,2147483647,2147483647)));

create or replace view wantiss_import_private.general_reviewed_media_labels with (security_invoker=true) as
 select l.product_id,l.media_id,l.kind,l.x,l.y,l.w,l.h,m.width,m.height,l.regions
 from wantiss_import_private.general_media_text_labels l
 join wantiss_import_private.general_catalogue c on c.id=l.product_id and c.status='published'
 join wantiss_import_private.general_drafts d on d.id=c.draft_id and d.business_id=c.business_id and d.status='published' and d.rights_confirmed
 join wantiss_import_private.general_catalogue_media cm on cm.product_id=c.id and cm.media_id=l.media_id
 join wantiss_import_private.general_media m on m.id=cm.media_id and m.draft_id=d.id and m.state='ready' and m.sha256=l.source_sha256
 where l.x+l.w<=m.width and l.y+l.h<=m.height
 and (l.kind<>'reviewed_regions' or wantiss_import_private.valid_reviewed_photo_regions(l.regions,m.width,m.height));
revoke all on wantiss_import_private.general_reviewed_media_labels from public,anon,authenticated,service_role;

create or replace function public.wantiss_general_buyer_media_text_labels(p_actor uuid,p_market_id uuid,p_media_ids uuid[])
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_object_agg(l.media_id::text,
 case when l.kind='reviewed_regions' then jsonb_build_object('version',2,'width',l.width,'height',l.height,'regions',l.regions)
 else jsonb_build_object('version',1,'kind',l.kind,'x',l.x,'y',l.y,'w',l.w,'h',l.h,'width',l.width,'height',l.height) end),'{}'::jsonb)
 from wantiss_import_private.general_reviewed_media_labels l
 where cardinality(p_media_ids) between 1 and 60 and l.media_id=any(p_media_ids)
 and wantiss_import_private.account_allowed(p_actor)
 and wantiss_import_private.catalogue_visible(l.product_id,p_market_id,p_actor);
$$;
revoke all on function public.wantiss_general_buyer_media_text_labels(uuid,uuid,uuid[]) from public,anon,authenticated;
grant execute on function public.wantiss_general_buyer_media_text_labels(uuid,uuid,uuid[]) to service_role;
