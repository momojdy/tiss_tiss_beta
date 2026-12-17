-- Small follow-up: scoped merchant publication controls and review audit.
create or replace function public.wantiss_general_get_draft(p_business_id uuid,p_draft_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare d wantiss_import_private.general_drafts%rowtype;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 select * into d from wantiss_import_private.general_drafts where business_id=p_business_id and id=p_draft_id;
 if not found then raise exception 'GENERAL_DRAFT_NOT_FOUND' using errcode='P0002'; end if;
 return wantiss_import_private.draft_view(d)||jsonb_build_object(
 'publication_enabled',(select catalogue_enabled from wantiss_import_private.settings where singleton),
 'product_id',(select id from wantiss_import_private.general_catalogue where draft_id=d.id),
 'review_reason',(select reason from wantiss_import_private.general_reviews where draft_id=d.id order by created_at desc,id desc limit 1));
end $$;
create function public.wantiss_general_reopen_approved(p_business_id uuid,p_draft_id uuid,p_revision bigint) returns bigint
language plpgsql security definer set search_path='' as $$
declare r bigint;
begin
 if not wantiss_import_private.general_member(p_business_id,auth.uid()) then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 update wantiss_import_private.general_drafts set status='draft',revision=revision+1,updated_at=now() where business_id=p_business_id and id=p_draft_id and revision=p_revision and status='approved' returning revision into r;
 if not found then raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001'; end if;
 return r;
end $$;
revoke all on function public.wantiss_general_reopen_approved(uuid,uuid,bigint) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_reopen_approved(uuid,uuid,bigint) to authenticated;

create or replace function public.wantiss_general_admin_decide(p_review_id uuid,p_decision text,p_reason text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r wantiss_import_private.general_reviews%rowtype; d wantiss_import_private.general_drafts%rowtype;
begin
 perform wantiss_import_private.require_admin('importer.moderation.review','manage');
 perform wantiss_import_private.require_reason(p_reason);
 if p_decision not in ('approved','rejected') or p_decision is null then raise exception 'GENERAL_INVALID_DECISION' using errcode='22023'; end if;
 select * into r from wantiss_import_private.general_reviews where id=p_review_id;
 if not found then raise exception 'GENERAL_REVIEW_NOT_FOUND' using errcode='P0002'; end if;
 select * into d from wantiss_import_private.general_drafts where id=r.draft_id for update;
 perform wantiss_import_private.require_other_business(d.business_id);
 select * into r from wantiss_import_private.general_reviews where id=p_review_id for update;
 if r.status=p_decision and r.reason=btrim(p_reason) then return jsonb_build_object('status',r.status); end if;
 if r.status<>'submitted' or d.status<>'submitted' or r.review_revision<>d.revision then raise exception 'GENERAL_REVISION_CONFLICT' using errcode='40001'; end if;
 update wantiss_import_private.general_reviews set status=p_decision,reviewed_by=auth.uid(),reason=btrim(p_reason),decided_at=now() where id=r.id;
 update wantiss_import_private.general_drafts set status=p_decision,revision=revision+1,updated_at=now() where id=d.id;
 insert into public.wantiss_admin_audit_log(actor_user_id,action,resource_type,resource_id,reason,before_state,after_state)
 values(auth.uid(),'general_product_reviewed','general_product_review',r.id::text,btrim(p_reason),jsonb_build_object('status',r.status,'revision',r.review_revision),jsonb_build_object('status',p_decision,'revision',r.review_revision));
 perform wantiss_import_private.notify_general_business(d.business_id,'general_product_review','General product review',case when p_decision='approved' then 'Your product was approved.' else 'Your product requires changes.' end);
 return jsonb_build_object('status',p_decision);
end $$;
