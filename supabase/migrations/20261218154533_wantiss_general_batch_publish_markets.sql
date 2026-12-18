-- Atomically publish one selected draft to the explicitly selected markets.
-- The caller may repeat this RPC for a batch; a failed draft rolls back independently.
-- Never create one listing per country or bypass the established moderation/stock/media pipeline.
create function public.wantiss_general_publish_to_markets(
 p_business_id uuid,p_draft_id uuid,p_revision bigint,p_market_ids uuid[]
) returns uuid
language plpgsql security definer set search_path='' as $$
declare
 d wantiss_import_private.general_drafts%rowtype;
 pid uuid;
 extras uuid[];
 current_extras uuid[];
 published_revision bigint;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then
  raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
 end if;
 -- Keep the same lock order as the established publication RPC.
 perform 1 from wantiss_import_private.settings where singleton for update;
 select * into d from wantiss_import_private.general_drafts
  where id=p_draft_id and business_id=p_business_id for update;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 if p_market_ids is null or cardinality(p_market_ids) not between 1 and 250
  or d.market_id is null or not coalesce(d.market_id=any(p_market_ids),false)
  or exists(select 1 from unnest(p_market_ids) x(id)
   left join public.wantiss_shopping_markets m on m.market_id=x.id and m.is_listed
   where m.market_id is null or not wantiss_import_private.catalogue_publication_allowed(p_business_id,x.id,d.id,auth.uid()))
 then raise exception 'GENERAL_INVALID_MARKET_SELECTION' using errcode='22023'; end if;
 select coalesce(array_agg(distinct x order by x),'{}'::uuid[]) into extras
  from unnest(p_market_ids) x where x<>d.market_id;
 select coalesce(array_agg(market_id order by market_id),'{}'::uuid[]) into current_extras
  from wantiss_import_private.general_listing_markets where draft_id=d.id;
 -- Safe response to a lost network reply. Never modify an already published listing.
 if d.status='published' and d.revision in (p_revision+1,p_revision+2)
  and extras=current_extras then
  select id into pid from wantiss_import_private.general_catalogue
   where draft_id=d.id and business_id=p_business_id and status='published';
  if pid is not null then return pid; end if;
 end if;
 if d.revision is distinct from p_revision or d.status not in ('draft','submitted','approved') then
  raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001';
 end if;
 -- All existing review, permission, rights, photo, category and pricing
 -- validations run in the canonical publish RPC. Selection follows publication
 -- in the same transaction so the approved revision is not invalidated first.
 pid:=public.wantiss_general_publish(p_business_id,d.id,d.revision);
 select revision into published_revision from wantiss_import_private.general_drafts where id=d.id;
 perform public.wantiss_general_set_listing_markets(p_business_id,d.id,published_revision,extras);
 return pid;
end $$;
revoke all on function public.wantiss_general_publish_to_markets(uuid,uuid,bigint,uuid[]) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_publish_to_markets(uuid,uuid,bigint,uuid[]) to authenticated;
