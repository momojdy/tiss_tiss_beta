-- Opt-in Android inbox alerts. Only random, short-lived job IDs go to pg_net.
begin;
set local lock_timeout = '3s';
create table private.preview_inbox_gateway (
  singleton boolean primary key default true check(singleton),
  public_anon_jwt text not null
);
alter table private.preview_inbox_gateway enable row level security;
revoke all on private.preview_inbox_gateway from public, anon, authenticated, service_role;
create table private.preview_inbox_phone (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  user_id uuid not null,
  token text unique not null,
  last_event timestamptz
);
create index preview_inbox_owner on private.preview_inbox_phone(user_id);
create table private.preview_inbox_job (
  id uuid primary key default gen_random_uuid(),
  session_id uuid references private.preview_inbox_phone on delete cascade not null,
  kind text not null check(kind in ('message','notice')),
  expires timestamptz not null default now() + interval '2 minutes'
);
create index preview_inbox_expiry on private.preview_inbox_job(expires);
alter table private.preview_inbox_phone enable row level security;
alter table private.preview_inbox_job enable row level security;
revoke all on private.preview_inbox_phone, private.preview_inbox_job from public, anon, authenticated, service_role;

create table private.preview_inbox_pending (
  session_id uuid primary key references auth.sessions(id) on delete cascade,
  user_id uuid not null,
  token text unique not null,
  code text not null default upper(left(gen_random_uuid()::text,6)),
  job uuid unique default gen_random_uuid(),
  created_at timestamptz not null default now()
);
alter table private.preview_inbox_pending enable row level security;
revoke all on private.preview_inbox_pending from public,anon,authenticated,service_role;

create function public.preview_inbox_phone(p_action text, p_token text default null)
returns boolean language plpgsql security definer set search_path='' as $$
declare
  sid uuid := (auth.jwt()->>'session_id')::uuid;
  uid uuid := auth.uid();
  challenge private.preview_inbox_pending;
begin
  if not exists(select from auth.sessions where id=sid and user_id=uid and (not_after is null or not_after>now()))
    then raise exception 'Active sign-in required'; end if;
  if p_action='enable' then
    if p_token is null or p_token !~ '^(Expo|Exponent)PushToken\[[A-Za-z0-9_-]{10,200}\]$'
      then raise exception 'Invalid phone registration'; end if;
    delete from private.preview_inbox_pending where created_at<now()-interval '5 minutes';
    if exists(select from private.preview_inbox_pending where (user_id=uid or token=p_token) and created_at>now()-interval '1 minute')
      then raise exception 'Wait before requesting another code'; end if;
    delete from private.preview_inbox_pending where session_id=sid or token=p_token;
    insert into private.preview_inbox_pending(session_id,user_id,token) values(sid,uid,p_token) returning * into challenge;
    perform net.http_post(url:='https://ycbirmgppwavorwudlrv.supabase.co/functions/v1/preview-inbox',
      headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select public_anon_jwt from private.preview_inbox_gateway)),
      body:=jsonb_build_object('job',challenge.job),timeout_milliseconds:=10000);
    return false;
  elsif p_action='confirm' then
    select * into challenge from private.preview_inbox_pending where session_id=sid and user_id=uid for update;
    if not found or challenge.created_at<now()-interval '5 minutes' or challenge.job is not null then return false; end if;
    -- One guess per challenge, keeping the resend throttle after a wrong guess.
    if challenge.code is distinct from upper(p_token) then
      update private.preview_inbox_pending set code='' where session_id=sid;
      return false;
    end if;
    if challenge.code='' then return false; end if;
    delete from private.preview_inbox_pending where session_id=sid;
    delete from private.preview_inbox_phone where session_id=sid or token=challenge.token;
    insert into private.preview_inbox_phone(session_id,user_id,token) values(sid,uid,challenge.token);
  elsif p_action='disable' then
    delete from private.preview_inbox_pending where session_id=sid;
    delete from private.preview_inbox_phone where session_id=sid;
  elsif p_action is distinct from 'status' then raise exception 'Unknown action';
  end if;
  return exists(select from private.preview_inbox_phone where session_id=sid and user_id=uid);
end $$;
revoke all on function public.preview_inbox_phone(text,text) from public,anon,service_role;
grant execute on function public.preview_inbox_phone(text,text) to authenticated;

create function private.queue_preview_inbox() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  recipients uuid[];
  job uuid;
  phone uuid;
  kind text;
begin
  if not exists(select from private.preview_inbox_phone) then return new; end if;
  if tg_table_name='messages' then
    if new.read_at is not null then return new; end if;
    kind := 'message';
    select array_agg(u.id) into recipients
      from public.conversations c cross join lateral unnest(c.participant_ids) u(id)
      where c.id=new.conversation_id and u.id<>new.sender_id
        and (c.business_id is null or u.id=c.customer_id)
        and not exists(select from public.message_participant_state s where s.conversation_id=c.id and s.user_id=u.id and (s.muted or s.archived))
        and not exists(select from public.wantiss_conversation_preferences p where p.conversation_id=c.id
          and ((p.user_id=u.id and (p.muted or p.blocked_peer_id=new.sender_id)) or (p.user_id=new.sender_id and p.blocked_peer_id=u.id)))
        and not exists(select from public.message_business_preferences b where b.business_id=c.business_id and b.user_id=u.id and b.muted);
  else
    if new.read is distinct from false or new.user_id is null then return new; end if;
    -- Only allow known customer notice types with an explicit preference category.
    if new.notification_type in ('friend_request','friend_accepted') then kind := 'account';
    elsif new.vendor_id is null and new.notification_type='goodies_order' then kind := 'orders';
    elsif new.vendor_id is null and new.notification_type='general' then kind := 'promotions';
    else return new; end if;
    if exists(select from public.user_settings s where s.user_id=new.user_id
       and (s.notification_preferences->>kind)='false') then return new; end if;
    recipients := array[new.user_id];
    kind := 'notice';
  end if;
  for phone in
    update private.preview_inbox_phone set last_event=clock_timestamp()
    where user_id=any(recipients) and (last_event is null or last_event<clock_timestamp()-interval '15 seconds')
    returning session_id
  loop
    delete from private.preview_inbox_job where expires<=now();
    insert into private.preview_inbox_job(session_id,kind) values(phone,kind) returning id into job;
    perform net.http_post(url:='https://ycbirmgppwavorwudlrv.supabase.co/functions/v1/preview-inbox',
      headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||(select public_anon_jwt from private.preview_inbox_gateway)),
      body:=jsonb_build_object('job',job), timeout_milliseconds:=10000);
  end loop;
  return new;
exception when others then
  -- Delivery is best effort. Never include tokens, identities or customer text in logs.
  raise warning 'Preview inbox enqueue failed (%)',sqlstate;
  return new;
end $$;
revoke all on function private.queue_preview_inbox() from public, anon, authenticated, service_role;
create trigger preview_inbox_messages after insert on public.messages for each row execute function private.queue_preview_inbox();
create trigger preview_inbox_notifications after insert on public.notifications for each row execute function private.queue_preview_inbox();

create function public.claim_preview_inbox(p_job uuid) returns table(token text,kind text,code text)
language sql security definer set search_path='' as $$
  with verification as (
    update private.preview_inbox_pending set job=null where job=p_job and created_at>now()-interval '2 minutes'
    returning *
  ), job as (delete from private.preview_inbox_job where id=p_job returning *)
  select v.token,'verify'::text,v.code from verification v join auth.sessions a on a.id=v.session_id and a.user_id=v.user_id
  where a.not_after is null or a.not_after>now()
  union all
  select d.token,j.kind,null::text from job j join private.preview_inbox_phone d using(session_id)
  join auth.sessions s on s.id=d.session_id and s.user_id=d.user_id
  where j.expires>now() and (s.not_after is null or s.not_after>now());
$$;
revoke all on function public.claim_preview_inbox(uuid) from public,anon,authenticated;
grant execute on function public.claim_preview_inbox(uuid) to service_role;
commit;
