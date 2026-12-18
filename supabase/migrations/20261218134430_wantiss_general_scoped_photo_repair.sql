-- Internal one-time capabilities for bounded repairs of existing, rights-confirmed drafts.
-- Neither clients nor the worker can enqueue arbitrary URLs.
create table wantiss_import_private.general_photo_repairs (
 draft_id uuid not null references wantiss_import_private.general_drafts(id) on delete cascade,
 source_url text not null,
 ticket_hash bytea unique,
 expires_at timestamptz not null,
 request_id bigint,
 primary key(draft_id,source_url)
);
alter table wantiss_import_private.general_photo_repairs enable row level security;
revoke all on wantiss_import_private.general_photo_repairs from public,anon,authenticated,service_role;

create function public.wantiss_general_claim_photo_repair(p_ticket text)
 returns jsonb language plpgsql security definer set search_path='' as $$
declare task wantiss_import_private.general_photo_repairs%rowtype;
 d wantiss_import_private.general_drafts%rowtype;
 c jsonb;
begin
 if length(p_ticket)<>64 then return null; end if;
 update wantiss_import_private.general_photo_repairs
 set ticket_hash=null where ticket_hash=sha256(convert_to(p_ticket,'UTF8')) and expires_at>now()
 returning * into task;
 if not found then return null; end if;
 select * into d from wantiss_import_private.general_drafts where id=task.draft_id;
 if not found or d.status<>'draft' or d.platform is not null or d.market_id is null or d.rights_confirmed is not true
 or not wantiss_import_private.merchant_manager_allowed(d.created_by,d.business_id)
 or exists(select from wantiss_import_private.general_media where draft_id=d.id and source_url=task.source_url and state in ('reserved','ready'))
 then return null; end if;
 c:=public.wantiss_general_media_context(d.created_by,d.business_id,d.id);
 if (c->>'staged_source_upload_enabled')::boolean is not true or
  ((c->'gallery') ? task.source_url or (c->'description_images') ? task.source_url) is not true
 then return null; end if;
 return jsonb_build_object('p_actor',d.created_by,'p_business_id',d.business_id,'p_draft_id',d.id,'source',task.source_url);
end $$;
revoke all on function public.wantiss_general_claim_photo_repair(text) from public,anon,authenticated;
grant execute on function public.wantiss_general_claim_photo_repair(text) to service_role;

-- Only a database operator can initiate a bounded maintenance batch. The endpoint
-- is fixed and receives one expiring random ticket, no account token or source URL.
create function wantiss_import_private.dispatch_general_photo_repair(p_business uuid,p_draft uuid,p_group text,p_index int)
 returns bigint language plpgsql security invoker set search_path='' as $$
declare url text; ticket text; request bigint;
begin
 if p_group not in ('gallery','description_images') or p_index not between 0 and 199 then return null; end if;
 select s.apify_snapshot->p_group->>p_index into url
 from wantiss_import_private.general_drafts d join wantiss_import_private.merchant_manager_sources s
 on d.id=s.draft_id and d.business_id=s.business_id
 where d.id=p_draft and d.business_id=p_business and d.status='draft' and d.rights_confirmed
 and d.market_id is not null and d.platform is null and wantiss_import_private.merchant_manager_allowed(d.created_by,d.business_id);
 if url is null or exists(select from wantiss_import_private.general_media where draft_id=p_draft and source_url=url and state in ('ready','reserved'))
 or (select count(*) from wantiss_import_private.general_media where draft_id=p_draft and state in ('ready','reserved'))>=48 then return null; end if;
 ticket:=replace(gen_random_uuid()::text||gen_random_uuid()::text,'-','');
 insert into wantiss_import_private.general_photo_repairs as t(draft_id,source_url,ticket_hash,expires_at)
 values(p_draft,url,sha256(convert_to(ticket,'UTF8')),now()+interval '3 minutes')
 on conflict(draft_id,source_url) do update set ticket_hash=excluded.ticket_hash,expires_at=excluded.expires_at
 where t.expires_at<now();
 if not found then return null; end if;
 request:=net.http_post(url:='https://ycbirmgppwavorwudlrv.supabase.co/functions/v1/wantiss-general-photo-recovery',
  headers:=jsonb_build_object('Content-Type','application/json','x-repair-ticket',ticket),
  body:='{}'::jsonb,timeout_milliseconds:=45000);
 update wantiss_import_private.general_photo_repairs set request_id=request where draft_id=p_draft and source_url=url;
 return request;
end $$;
revoke all on function wantiss_import_private.dispatch_general_photo_repair(uuid,uuid,text,int) from public,anon,authenticated,service_role;
