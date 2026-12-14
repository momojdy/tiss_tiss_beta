begin;

create schema if not exists private;

create index if not exists wantiss_follows_by_recipient
  on public.wantiss_follows (followed_id, created_at desc, follower_id);

-- Friendships grant reciprocal follows once, at the transition to accepted.
-- Existing friends and people who have unfollowed keep their chosen feed state.
create function private.wantiss_follow_new_friend()
returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.status <> 'accepted' or (tg_op = 'UPDATE' and old.status = 'accepted') then
    return new;
  end if;

  insert into public.wantiss_follows (follower_id, followed_id)
  values (new.requester_id, new.recipient_id), (new.recipient_id, new.requester_id)
  on conflict (follower_id, followed_id) do nothing;
  return new;
end;
$$;
revoke all on function private.wantiss_follow_new_friend() from public, anon, authenticated;

create trigger wantiss_follow_new_friend
after insert or update of status on public.user_friendships
for each row execute function private.wantiss_follow_new_friend();

create function private.wantiss_notify_new_follower()
returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  sender_name text;
begin
  -- The existing friend-request and acceptance notices cover automatic follows.
  if pg_trigger_depth() > 1 then return new; end if;

  select coalesce(nullif(btrim(p.profile_nickname), ''), nullif(btrim(p.full_name), ''))
    into sender_name from public.profiles p where p.id = new.follower_id;
  insert into public.notifications (user_id, title, body, feature_name, notification_type, destination, metadata, read)
  select p.id, 'New follower', coalesce(sender_name, 'Wantiss member') || ' followed you.',
    'connections', 'connection_follow', 'connections', jsonb_build_object('sender_id', new.follower_id), false
  from public.profiles p where p.id = new.followed_id;
  return new;
end;
$$;
revoke all on function private.wantiss_notify_new_follower() from public, anon, authenticated;

create trigger wantiss_notify_new_follower
after insert on public.wantiss_follows for each row execute function private.wantiss_notify_new_follower();

-- Keep the accepted/contact state independent from either directed follow edge.
-- The caller only supplies the peer, never the acting user.
create function public.wantiss_connection_action(p_person uuid, p_action text)
returns void
language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := auth.uid();
  active_request public.user_friendships%rowtype;
begin
  if viewer is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if p_person is null or p_person = viewer or p_action is null
    or p_action not in ('follow', 'unfollow', 'request', 'accept', 'decline', 'cancel') then
    raise exception 'Invalid connection action' using errcode = '22023';
  end if;

  perform pg_advisory_xact_lock(hashtextextended(least(viewer, p_person)::text || greatest(viewer, p_person)::text, 0));
  if not exists (select 1 from public.profiles where id = p_person) then
    raise exception 'Profile unavailable' using errcode = '22023';
  end if;

  if p_action = 'unfollow' then
    delete from public.wantiss_follows where follower_id = viewer and followed_id = p_person;
    return;
  end if;

  if exists (
    select 1 from public.user_friendships f where f.status = 'blocked'
      and ((f.requester_id = viewer and f.recipient_id = p_person) or (f.requester_id = p_person and f.recipient_id = viewer))
  ) then raise exception 'Connection unavailable' using errcode = '42501'; end if;

  if p_action = 'follow' then
    insert into public.wantiss_follows (follower_id, followed_id) values (viewer, p_person)
      on conflict (follower_id, followed_id) do nothing;
    return;
  end if;

  if p_action = 'request' then
    if exists (select 1 from public.user_friendships f where f.status in ('pending', 'accepted')
      and ((f.requester_id = viewer and f.recipient_id = p_person) or (f.requester_id = p_person and f.recipient_id = viewer))) then
      return;
    end if;
    delete from public.user_friendships where requester_id = viewer and recipient_id = p_person and status = 'declined';
    insert into public.user_friendships (requester_id, recipient_id, status) values (viewer, p_person, 'pending')
      on conflict (requester_id, recipient_id) do nothing;
    return;
  end if;

  if p_action = 'cancel' then
    delete from public.user_friendships where requester_id = viewer and recipient_id = p_person and status = 'pending';
    return;
  end if;

  select f.* into active_request from public.user_friendships f
    where f.requester_id = p_person and f.recipient_id = viewer and f.status = 'pending' for update;
  if found then
    update public.user_friendships
      set status = case when p_action = 'accept' then 'accepted' else 'declined' end, updated_at = now()
      where id = active_request.id;
  end if;
end;
$$;
revoke all on function public.wantiss_connection_action(uuid, text) from public, anon;
grant execute on function public.wantiss_connection_action(uuid, text) to authenticated;

create function public.wantiss_connections(p_kind text, p_person uuid default null, p_offset integer default 0)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with viewer as (select auth.uid() as id where auth.uid() is not null),
  edges as (
    select f.followed_id as person, 'following' as kind, f.created_at from public.wantiss_follows f join viewer v on f.follower_id = v.id
    union all
    select f.follower_id, 'followers', f.created_at from public.wantiss_follows f join viewer v on f.followed_id = v.id
    union all
    select case when f.requester_id = v.id then f.recipient_id else f.requester_id end,
      case when f.status = 'accepted' then 'friends' when f.status = 'blocked' then 'blocked'
        when f.requester_id = v.id then 'sent' else 'received' end, f.updated_at
    from public.user_friendships f join viewer v on v.id in (f.requester_id, f.recipient_id)
    where f.status in ('accepted', 'pending', 'blocked')
    union all
    select p_person, 'activity', n.created_at from public.notifications n join viewer v on v.id = n.user_id
    where p_kind = 'person' and n.vendor_id is null and n.metadata->>'sender_id' = p_person::text
      and ((n.feature_name = 'messages' and n.notification_type in ('friend_request', 'friend_accepted'))
        or (n.feature_name = 'connections' and n.notification_type = 'connection_follow'))
  ), people as (
    select p.id,
      coalesce(nullif(btrim(p.profile_nickname), ''), nullif(btrim(p.full_name), '')) as name,
      p.avatar_url, p.profile_bio as bio,
      case when coalesce(pv.discover_wantiss_id, true) then p.wantiss_number end as wantiss_number,
      case when pv.membership_visibility = 'public' and pv.membership_visibility_confirmed then p.membership_tier end as membership_tier,
      bool_or(e.kind = 'following') as following, bool_or(e.kind = 'followers') as follower,
      case when bool_or(e.kind = 'friends') then 'friends' when bool_or(e.kind = 'received') then 'received'
        when bool_or(e.kind = 'sent') then 'sent' else 'none' end as friendship,
      max(e.created_at) filter (where e.kind = p_kind or p_kind = 'person') as sort_at
    from edges e join public.profiles p on p.id = e.person
    left join public.user_profile_visibility pv on pv.user_id = p.id
    group by p.id, pv.discover_wantiss_id, pv.membership_visibility, pv.membership_visibility_confirmed
    having not bool_or(e.kind = 'blocked')
  )
  select jsonb_build_object(
    'counts', jsonb_build_object('following', count(*) filter (where following),
      'followers', count(*) filter (where follower), 'friends', count(*) filter (where friendship = 'friends')),
    'people', coalesce((
      select jsonb_agg(to_jsonb(page) - 'sort_at' order by page.sort_at desc nulls last, page.id)
      from (select * from people where sort_at is not null and (p_kind <> 'person' or id = p_person)
        order by sort_at desc nulls last, id limit 40 offset greatest(coalesce(p_offset, 0), 0)) page
    ), '[]'::jsonb)
  ) from people;
$$;
revoke all on function public.wantiss_connections(text, uuid, integer) from public, anon;
grant execute on function public.wantiss_connections(text, uuid, integer) to authenticated;

-- Following controls feed delivery. The existing Moments read also enforces
-- public/friends-only visibility and each participant's hide settings.
create function public.wantiss_connections_feed(p_offset integer default 0)
returns table (id uuid, author_id uuid, author_name text, body text, media_path text, created_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select m.id, f.followed_id, coalesce(nullif(btrim(p.profile_nickname), ''), nullif(btrim(p.full_name), '')),
    m.body, m.media_path, m.created_at
  from public.wantiss_follows f
  join public.profiles p on p.id = f.followed_id
  cross join lateral public.wantiss_get_person_moments(f.followed_id) m
  where f.follower_id = auth.uid()
    and not exists (select 1 from public.user_friendships b where b.status = 'blocked'
      and ((b.requester_id = f.follower_id and b.recipient_id = f.followed_id)
        or (b.recipient_id = f.follower_id and b.requester_id = f.followed_id)))
  order by m.created_at desc, m.id
  limit 40 offset greatest(coalesce(p_offset, 0), 0);
$$;
revoke all on function public.wantiss_connections_feed(integer) from public, anon;
grant execute on function public.wantiss_connections_feed(integer) to authenticated;

create function public.wantiss_connection_notifications(p_offset integer default 0, p_include_items boolean default true)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with connection_events as (
    select n.id, n.created_at, n.read, n.notification_type,
      case when n.metadata->>'sender_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        then (n.metadata->>'sender_id')::uuid end as actor_id
    from public.notifications n where n.user_id = auth.uid() and n.vendor_id is null
      and ((n.feature_name = 'messages' and n.notification_type in ('friend_request', 'friend_accepted'))
        or (n.feature_name = 'connections' and n.notification_type = 'connection_follow'))
  )
  select jsonb_build_object('unread', count(*) filter (where read is not true), 'items', coalesce((
    select jsonb_agg(to_jsonb(item) order by item.created_at desc, item.id)
    from (
      select n.*, coalesce(nullif(btrim(p.profile_nickname), ''), nullif(btrim(p.full_name), '')) as actor_name
      from connection_events n left join public.profiles p on p.id = n.actor_id
      where p_include_items
      order by n.created_at desc, n.id limit 40 offset greatest(coalesce(p_offset, 0), 0)
    ) item
  ), '[]'::jsonb))
  from connection_events;
$$;
revoke all on function public.wantiss_connection_notifications(integer, boolean) from public, anon;
grant execute on function public.wantiss_connection_notifications(integer, boolean) to authenticated;

commit;
