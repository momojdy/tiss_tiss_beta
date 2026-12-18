-- Bootstrap a checked General thread in one request, with business-only presence.
create table wantiss_import_private.general_shop_presence (
 business_id uuid primary key references public.businesses(id) on delete cascade,
 last_active_at timestamptz not null
);
alter table wantiss_import_private.general_shop_presence enable row level security;
revoke all on wantiss_import_private.general_shop_presence from public,anon,authenticated,service_role;

create index if not exists conversations_general_customer_business_idx
 on public.conversations(customer_id,business_id,updated_at desc,id)
 where feature='general' and status<>'closed';

create function public.wantiss_general_shop_heartbeat(p_business_id uuid)
returns void language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if not wantiss_import_private.account_allowed(actor) or not exists (
  select 1 from public.business_members bm where bm.business_id=p_business_id and bm.user_id=actor
 ) then
  raise exception 'GENERAL_SHOP_PRESENCE_FORBIDDEN' using errcode='42501';
 end if;
 -- Only selected workspaces with General catalogue products participate.
 if not exists(select 1 from wantiss_import_private.general_catalogue c where c.business_id=p_business_id) then return; end if;
 insert into wantiss_import_private.general_shop_presence as p(business_id,last_active_at)
 values(p_business_id,pg_catalog.clock_timestamp())
 on conflict(business_id) do update set last_active_at=excluded.last_active_at
 where p.last_active_at<excluded.last_active_at-interval '20 seconds';
end $$;

create function public.wantiss_general_shop_presence(p_conversation_id uuid)
returns timestamptz language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); seller uuid;
begin
 if not wantiss_import_private.account_allowed(actor) then
  raise exception 'GENERAL_SHOP_PRESENCE_FORBIDDEN' using errcode='42501';
 end if;
 select c.business_id into seller from public.conversations c
 where c.id=p_conversation_id and c.feature='general' and c.customer_id=actor and actor=any(c.participant_ids);
 if seller is null then raise exception 'GENERAL_SHOP_PRESENCE_FORBIDDEN' using errcode='42501'; end if;
 return (select p.last_active_at from wantiss_import_private.general_shop_presence p where p.business_id=seller);
end $$;

create function public.wantiss_general_open_shop_thread(p_market_id uuid,p_product_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
declare thread_id uuid; thread jsonb; history jsonb; preferences jsonb;
begin
 -- The existing RPC checks the account, market, listing, buyer role and lock.
 thread_id:=public.wantiss_general_start_shop_conversation(p_market_id,p_product_id);
 select jsonb_build_object('id',c.id,'title',c.title,'participant_ids',c.participant_ids,
  'updated_at',c.updated_at,'feature',c.feature,'ref_id',c.ref_id,
  'business_id',c.business_id,'customer_id',c.customer_id,'unread_customer',c.unread_customer)
 into thread from public.conversations c where c.id=thread_id;
 select coalesce(jsonb_agg(to_jsonb(m) order by m.created_at,m.id),'[]'::jsonb)
 into history from public.wantiss_secure_messages(thread_id) m;
 select jsonb_build_object('pinned',p.pinned,'muted',p.muted,'cleared_at',p.cleared_at,'blocked_peer_id',p.blocked_peer_id)
 into preferences from public.wantiss_conversation_preferences p where p.conversation_id=thread_id and p.user_id=auth.uid();
 return jsonb_build_object('conversation',thread,'messages',history,'preferences',preferences,
  'shop_last_active_at',public.wantiss_general_shop_presence(thread_id),'server_now',pg_catalog.clock_timestamp());
end $$;

revoke all on function public.wantiss_general_shop_heartbeat(uuid),public.wantiss_general_shop_presence(uuid),
 public.wantiss_general_open_shop_thread(uuid,uuid) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_shop_heartbeat(uuid),public.wantiss_general_shop_presence(uuid),
 public.wantiss_general_open_shop_thread(uuid,uuid) to authenticated;
