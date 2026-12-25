CREATE OR REPLACE FUNCTION public.wantiss_general_order_media(p_business_id uuid, p_draft_id uuid, p_revision bigint, p_media_ids uuid[])
 RETURNS bigint
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
  draft wantiss_import_private.general_drafts%rowtype;
  listing wantiss_import_private.general_catalogue%rowtype;
  approved_ids uuid[];
begin
  if auth.uid() is null or not coalesce(wantiss_import_private.general_member(p_business_id,auth.uid()),false) then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
  select * into draft from wantiss_import_private.general_drafts
    where id=p_draft_id and business_id=p_business_id for update;
  if not found or draft.revision is distinct from p_revision
    or draft.status not in ('draft','rejected','published') then
    raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';
  end if;
  -- Published-only compatibility for a connector that truncates arrays at 24.
  -- Never remove items, add unapproved media, or relax member/revision/rights checks.
  -- Preserve the omitted approved tail in its existing relative order, then run
  -- the original complete-set validation on the reconstructed full gallery.
  if draft.status='published' and draft.rights_confirmed and cardinality(p_media_ids)=24 then
    select * into listing from wantiss_import_private.general_catalogue
      where draft_id=draft.id and business_id=p_business_id for update;
    if found and listing.status='published' then
      select array_agg(cm.media_id order by cm.position) into approved_ids
        from wantiss_import_private.general_catalogue_media cm where cm.product_id=listing.id;
      if cardinality(approved_ids) between 25 and 48
        and cardinality(p_media_ids)=(select count(distinct u.id) from unnest(p_media_ids) u(id))
        and not exists(select 1 from unnest(p_media_ids) u(id) where not (u.id=any(approved_ids)))
        and array(select unnest(approved_ids) order by 1)=array(
          select gm.id from wantiss_import_private.general_media gm
          where gm.draft_id=draft.id and gm.state='ready' order by gm.id
        ) then
        p_media_ids:=p_media_ids||array(
          select u.id from unnest(approved_ids) with ordinality u(id,pos)
          where not (u.id=any(p_media_ids)) order by u.pos
        );
      end if;
    end if;
  end if;
  if p_media_ids is null or cardinality(p_media_ids)>48
    or cardinality(p_media_ids)<>(select count(distinct supplied.id) from unnest(p_media_ids) supplied(id))
    or array(select id from unnest(p_media_ids) supplied(id) order by id) <> array(
      select id from wantiss_import_private.general_media
      where draft_id=draft.id and state='ready' order by id
    ) then
    -- Diagnostic counts only; do not log media identifiers or weaken set equality.
    raise log 'GENERAL_MEDIA_ORDER_VALIDATION supplied %, ready %, distinct %, matched %',
      cardinality(p_media_ids),
      (select count(*) from wantiss_import_private.general_media gm where gm.draft_id=draft.id and gm.state='ready'),
      (select count(distinct supplied.id) from unnest(p_media_ids) supplied(id)),
      (select count(*) from wantiss_import_private.general_media gm where gm.draft_id=draft.id and gm.state='ready' and gm.id=any(p_media_ids));
    raise exception 'GENERAL_INVALID_MEDIA_ORDER' using errcode='22023';
  end if;
  if draft.status='published' then
    select * into listing from wantiss_import_private.general_catalogue
      where draft_id=draft.id and business_id=p_business_id for update;
    if not found or listing.status<>'published' or not draft.rights_confirmed
      or cardinality(p_media_ids)=0
      or array(select id from unnest(p_media_ids) supplied(id) order by id) <> array(
        select media_id from wantiss_import_private.general_catalogue_media
        where product_id=listing.id order by media_id
      ) then
      raise exception 'GENERAL_INVALID_MEDIA_ORDER' using errcode='22023';
    end if;
    if p_media_ids=draft.photo_order and p_media_ids=array(
      select media_id from wantiss_import_private.general_catalogue_media
      where product_id=listing.id order by position
    ) then return draft.revision; end if;
    update wantiss_import_private.general_catalogue_media as media
      set position=ordered.pos::integer
      from unnest(p_media_ids) with ordinality as ordered(id,pos)
      where media.product_id=listing.id and media.media_id=ordered.id
        and media.position<>ordered.pos;
    update wantiss_import_private.general_catalogue set updated_at=now() where id=listing.id;
  elsif p_media_ids=draft.photo_order then
    return draft.revision;
  end if;
  update wantiss_import_private.general_drafts
    set photo_order=p_media_ids,revision=revision+1,updated_at=now()
    where id=draft.id returning revision into draft.revision;
  return draft.revision;
end $function$;
