begin;

create table private.wantiss_creator_preferences (
  user_id uuid primary key references auth.users(id) on delete cascade,
  private_work boolean not null
);
alter table private.wantiss_creator_preferences enable row level security;
revoke all on private.wantiss_creator_preferences from public, anon, authenticated;

create function private.wantiss_default_work_privacy()
returns boolean language plpgsql stable security definer set search_path='' as $$
declare actor uuid := private.wantiss_profile_activity_actor(auth.uid());
begin
  return coalesce((select private_work from private.wantiss_creator_preferences where user_id=actor),true);
end;
$$;

create function private.wantiss_save_work_with_privacy(
  p_owner uuid,p_id uuid,p_request uuid,p_expected uuid,p_edit boolean,p_caption text,p_media_path text,
  p_private boolean,p_sign boolean,p_signature_choice text,p_signature_color text
)
returns jsonb language plpgsql security definer set search_path='' as $$
declare
  actor uuid := private.wantiss_profile_activity_actor(p_owner);
  saved jsonb;
  already_saved boolean;
begin
  perform pg_advisory_xact_lock(hashtextextended('wantiss-work-privacy:'||actor::text,0));
  perform 1 from private.wantiss_profile_targets where id=p_id and work_owner=actor for update;
  select exists(select 1 from private.wantiss_profile_works where id=p_id and user_id=actor and edit_version=p_request)
    into already_saved;
  saved := private.wantiss_save_work_artwork(p_owner,p_id,p_request,p_expected,p_edit,p_caption,p_media_path,
    p_private,p_sign,p_signature_choice,p_signature_color);
  if not already_saved then
    insert into private.wantiss_creator_preferences(user_id,private_work) values(actor,p_private)
      on conflict(user_id) do update set private_work=excluded.private_work;
  end if;
  return saved;
end;
$$;

create function public.wantiss_default_work_privacy()
returns boolean language sql stable security invoker set search_path='' as $$
  select private.wantiss_default_work_privacy();
$$;
create function public.wantiss_save_work_with_privacy(
  p_owner uuid,p_id uuid,p_request uuid,p_expected uuid,p_edit boolean,p_caption text,p_media_path text,
  p_private boolean,p_sign boolean,p_signature_choice text,p_signature_color text
)
returns jsonb language sql security invoker set search_path='' as $$
  select private.wantiss_save_work_with_privacy(p_owner,p_id,p_request,p_expected,p_edit,p_caption,p_media_path,
    p_private,p_sign,p_signature_choice,p_signature_color);
$$;

create index wantiss_work_selections_activity on private.wantiss_profile_selections(target_id,kind,updated_at)
  where selected;

create function private.wantiss_creator_insights(p_work uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare actor uuid := private.wantiss_profile_activity_actor(auth.uid());
begin
  if p_work is not null then
    perform private.wantiss_discussion_owner('work',p_work);
  end if;
  return (
    with owned as (
      select id,caption,media_path,created_at from private.wantiss_profile_works
      where user_id=actor and (p_work is null or id=p_work)
    ), events as (
      select s.target_id as work_id,s.kind,s.updated_at at time zone 'UTC' as happened
      from private.wantiss_profile_selections s join owned w on w.id=s.target_id
      where s.selected and s.user_id<>actor and private.wantiss_discussion_unblocked(actor,s.user_id)
      union all
      select c.work_id,'commented',c.created_at at time zone 'UTC'
      from private.wantiss_content_comments c join owned w on w.id=c.work_id
      where c.author_id<>actor and private.wantiss_discussion_unblocked(actor,c.author_id)
    ), totals as (
      select work_id,count(*) filter(where kind='liked') as likes,count(*) filter(where kind='collected') as collections,
        count(*) filter(where kind='reacted') as reactions,count(*) filter(where kind='commented') as comments
      from events group by work_id
    ), daily as (
      select happened::date as day,count(*) as total from events
      where happened >= (now() at time zone 'UTC')::date-29
      group by happened::date
    ), calendar as (
      select (now() at time zone 'UTC')::date-offset_days as day from generate_series(0,29) offset_days
    )
    select jsonb_build_object(
      'works',coalesce((select jsonb_agg(jsonb_build_object(
        'id',w.id,'caption',w.caption,'media_path',w.media_path,
        'likes',coalesce(t.likes,0),'collections',coalesce(t.collections,0),
        'comments',coalesce(t.comments,0),'reactions',coalesce(t.reactions,0)
      ) order by w.created_at desc,w.id) from owned w left join totals t on t.work_id=w.id),'[]'::jsonb),
      'days',(select jsonb_agg(jsonb_build_object('day',c.day,'total',coalesce(d.total,0)) order by c.day)
        from calendar c left join daily d on d.day=c.day),
      'preview',(select jsonb_build_object('id',w.id,'caption',w.caption,'media_path',w.media_path,'signature',w.creator_signature)
        from private.wantiss_profile_works w where w.id=p_work),
      'owner_view',p_work is null or exists(select 1 from owned)
    )
  );
end;
$$;
create function public.wantiss_creator_insights(p_work uuid default null)
returns jsonb language sql stable security invoker set search_path='' as $$
  select private.wantiss_creator_insights(p_work);
$$;

-- The two notification screens read the same notification ID. A collection
-- notification contains an aggregate and never carries the collector's ID.
create function private.wantiss_write_work_notice(
  p_recipient uuid,p_work uuid,p_kind text,p_key uuid,p_sender uuid,p_total bigint default null,p_unread boolean default true
)
returns void language plpgsql set search_path='' as $$
declare notice_id uuid := md5('creator-activity:'||p_recipient::text||':'||p_work::text||':'||p_kind||':'||p_key::text)::uuid;
begin
  if p_recipient is null or p_recipient=p_sender then return; end if;
  if p_total=0 then delete from public.notifications where id=notice_id and user_id=p_recipient; return; end if;
  if not p_unread then
    update public.notifications set metadata=jsonb_build_object('work_id',p_work,'count',p_total)
      where id=notice_id and user_id=p_recipient;
    return;
  end if;
  insert into public.notifications(id,user_id,vendor_id,title,body,feature_name,notification_type,destination,metadata,read)
  values(notice_id,p_recipient,null,
    case p_kind when 'creator_work_collected' then 'Work collected' when 'creator_work_liked' then 'New Work like'
      when 'creator_work_comment' then 'New Work comment' else 'New comment like' end,
    null,'creator',p_kind,'creator_work',
    jsonb_strip_nulls(jsonb_build_object('work_id',p_work,'count',p_total,'sender_id',p_sender)),false)
  on conflict(id) do update set read=false, metadata=excluded.metadata, created_at=now();
end;
$$;

create function private.wantiss_notice_work_selection()
returns trigger language plpgsql security definer set search_path='' as $$
declare owner_id uuid; total bigint;
begin
  if new.kind not in ('liked','collected') or (tg_op='UPDATE' and old.selected=new.selected) then return new; end if;
  select user_id into owner_id from private.wantiss_profile_works where id=new.target_id;
  if owner_id is null or owner_id=new.user_id or not private.wantiss_discussion_unblocked(owner_id,new.user_id) then return new; end if;
  if new.kind='liked' then
    if new.selected then perform private.wantiss_write_work_notice(owner_id,new.target_id,'creator_work_liked',new.user_id,new.user_id); end if;
  else
    perform pg_advisory_xact_lock(hashtextextended('wantiss-work-collect:'||new.target_id::text,0));
    select count(*) into total from private.wantiss_profile_selections s
      where s.target_id=new.target_id and s.kind='collected' and s.selected and s.user_id<>owner_id
        and private.wantiss_discussion_unblocked(owner_id,s.user_id);
    perform private.wantiss_write_work_notice(owner_id,new.target_id,'creator_work_collected',new.target_id,null,total,new.selected);
  end if;
  return new;
end;
$$;
create trigger wantiss_notify_work_selection after insert or update of selected on private.wantiss_profile_selections
  for each row execute function private.wantiss_notice_work_selection();

create function private.wantiss_notice_work_comment()
returns trigger language plpgsql security definer set search_path='' as $$
declare owner_id uuid;
begin
  if new.work_id is not null then
    select user_id into owner_id from private.wantiss_profile_works where id=new.work_id;
    perform private.wantiss_write_work_notice(owner_id,new.work_id,'creator_work_comment',new.id,new.author_id);
  end if;
  return new;
end;
$$;
create trigger wantiss_notify_work_comment after insert on private.wantiss_content_comments
  for each row execute function private.wantiss_notice_work_comment();

create table private.wantiss_work_comment_likes (
  comment_id uuid references private.wantiss_content_comments(id) on delete cascade,
  user_id uuid references auth.users(id) on delete cascade,
  primary key(comment_id,user_id)
);
alter table private.wantiss_work_comment_likes enable row level security;
revoke all on private.wantiss_work_comment_likes from public, anon, authenticated;

create function private.wantiss_like_work_comment(p_work uuid,p_comment uuid,p_liked boolean)
returns boolean language plpgsql security definer set search_path='' as $$
declare viewer uuid := auth.uid(); author_id uuid; work_owner uuid;
begin
  work_owner := private.wantiss_discussion_owner('work',p_work);
  select c.author_id into author_id from private.wantiss_content_comments c
    where c.id=p_comment and c.work_id=p_work and private.wantiss_discussion_unblocked(viewer,c.author_id)
      and private.wantiss_discussion_unblocked(work_owner,c.author_id);
  if author_id is null or p_liked is null then raise exception 'Comment unavailable' using errcode='22023'; end if;
  if p_liked then
    insert into private.wantiss_work_comment_likes values(p_comment,viewer) on conflict do nothing;
    if found then
      perform private.wantiss_write_work_notice(author_id,p_work,'creator_work_comment_liked',
        md5(p_comment::text||viewer::text)::uuid,viewer);
    end if;
  else
    delete from private.wantiss_work_comment_likes where comment_id=p_comment and user_id=viewer;
  end if;
  return p_liked;
end;
$$;
create function public.wantiss_like_work_comment(p_work uuid,p_comment uuid,p_liked boolean)
returns boolean language sql security invoker set search_path='' as $$
  select private.wantiss_like_work_comment(p_work,p_comment,p_liked);
$$;

revoke all on function private.wantiss_write_work_notice(uuid,uuid,text,uuid,uuid,bigint,boolean),
  private.wantiss_notice_work_selection(),private.wantiss_notice_work_comment() from public, anon, authenticated;
revoke all on function private.wantiss_default_work_privacy(),public.wantiss_default_work_privacy(),
  private.wantiss_save_work_with_privacy(uuid,uuid,uuid,uuid,boolean,text,text,boolean,boolean,text,text),
  public.wantiss_save_work_with_privacy(uuid,uuid,uuid,uuid,boolean,text,text,boolean,boolean,text,text),
  private.wantiss_creator_insights(uuid),public.wantiss_creator_insights(uuid),
  private.wantiss_like_work_comment(uuid,uuid,boolean),public.wantiss_like_work_comment(uuid,uuid,boolean)
from public, anon;
grant execute on function private.wantiss_default_work_privacy(),public.wantiss_default_work_privacy(),
  private.wantiss_save_work_with_privacy(uuid,uuid,uuid,uuid,boolean,text,text,boolean,boolean,text,text),
  public.wantiss_save_work_with_privacy(uuid,uuid,uuid,uuid,boolean,text,text,boolean,boolean,text,text),
  private.wantiss_creator_insights(uuid),public.wantiss_creator_insights(uuid),
  private.wantiss_like_work_comment(uuid,uuid,boolean),public.wantiss_like_work_comment(uuid,uuid,boolean)
to authenticated;

alter table public.flyz_moments add column duration_ms integer;
create function private.wantiss_limit_flyz_video_duration()
returns trigger language plpgsql set search_path='' as $$
begin
  if tg_op='UPDATE' and new.media_type=old.media_type and new.media_url=old.media_url
    and new.duration_ms is not distinct from old.duration_ms then return new; end if;
  if new.media_type='video' and (new.duration_ms is null or new.duration_ms not between 1 and 45000) then
    raise exception 'Choose a video that is 45 seconds or shorter.' using errcode='22023';
  end if;
  return new;
end;
$$;
create trigger wantiss_limit_flyz_video_duration before insert or update on public.flyz_moments
  for each row execute function private.wantiss_limit_flyz_video_duration();
revoke all on function private.wantiss_limit_flyz_video_duration() from public, anon, authenticated;

create or replace function private.wantiss_content_comments_read(p_kind text, p_target uuid, p_before timestamptz, p_before_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare viewer uuid := auth.uid(); owner_id uuid;
begin
  owner_id := private.wantiss_discussion_owner(p_kind, p_target);
  return coalesce((select jsonb_agg(to_jsonb(page) order by page.created_at desc, page.id desc)
    from (
      select c.id, c.created_at, c.body, c.author_id,
        coalesce(nullif(btrim(p.profile_nickname), ''), nullif(btrim(p.full_name), '')) as name,
        p.avatar_url, (c.author_id = viewer or owner_id = viewer) as can_delete,
        (select count(*) from private.wantiss_work_comment_likes l where l.comment_id=c.id
          and private.wantiss_discussion_unblocked(viewer,l.user_id)) as likes,
        exists(select 1 from private.wantiss_work_comment_likes l where l.comment_id=c.id and l.user_id=viewer) as liked
      from private.wantiss_content_comments c
      join public.profiles p on p.id = c.author_id
      where ((p_kind = 'work' and c.work_id = p_target)
         or (p_kind = 'moment' and c.moment_id = p_target)
         or (p_kind = 'flyz_moment' and c.flyz_moment_id = p_target))
        and (p_before is null or (c.created_at, c.id) < (p_before, p_before_id))
        and private.wantiss_discussion_unblocked(viewer, c.author_id)
        and private.wantiss_discussion_unblocked(owner_id, c.author_id)
      order by c.created_at desc, c.id desc limit 21
    ) page), '[]'::jsonb);
end;
$$;

create or replace function private.wantiss_creator_header(p_works uuid[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare viewer uuid := auth.uid();
begin
  if viewer is null or coalesce(auth.jwt()->>'is_anonymous','false') = 'true' then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  return (
    with photos as (
      select w.id from private.wantiss_profile_works w
      where w.id = any(p_works[1:2]) and w.user_id = viewer and w.media_path is not null
    ), candidate_comments as (
      select c.*, p.id as target from photos p
      cross join lateral (
        select c.id, c.author_id, c.body, c.created_at from private.wantiss_content_comments c
        join public.profiles profile on profile.id = c.author_id
        where c.work_id = p.id and private.wantiss_discussion_unblocked(viewer, c.author_id)
        order by c.created_at desc, c.id desc limit 60
      ) c
    ), picked as (
      select c.id, c.author_id, c.body, c.target,
        coalesce(nullif(btrim(p.profile_nickname), ''), nullif(btrim(p.full_name), '')) as name, p.avatar_url
      from candidate_comments c join public.profiles p on p.id = c.author_id
      order by random() limit 5
    ), emoji_counts as (
      select s.target_id as target, coalesce(s.reaction, 'thumbs_up') as reaction, count(*) as total
      from private.wantiss_profile_selections s join photos p on p.id = s.target_id
      where s.kind = 'reacted' and s.selected and private.wantiss_discussion_unblocked(viewer, s.user_id)
      group by s.target_id, coalesce(s.reaction, 'thumbs_up')
    )
    select jsonb_build_object(
      'comments', coalesce((select jsonb_agg(to_jsonb(p)) from picked p), '[]'::jsonb),
      'reactions', coalesce((select jsonb_agg(to_jsonb(e) order by e.total desc, e.reaction) from emoji_counts e), '[]'::jsonb),
      'likes', (select count(*) from private.wantiss_profile_selections s join private.wantiss_profile_works w on w.id = s.target_id
        where w.user_id = viewer and s.kind = 'liked' and s.selected and private.wantiss_discussion_unblocked(viewer, s.user_id))
    )
  );
end;
$$;

create or replace function public.wantiss_connection_notifications(p_offset integer default 0, p_include_items boolean default true)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with connection_events as (
    select n.id, n.created_at, n.read, n.notification_type,
      case when n.metadata->>'sender_id' ~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
        then (n.metadata->>'sender_id')::uuid end as actor_id,
      n.metadata->>'work_id' as work_id, n.metadata->'count' as work_count
    from public.notifications n where n.user_id = auth.uid() and coalesce(auth.jwt()->>'is_anonymous','false')<>'true'
      and ((n.feature_name = 'messages' and n.notification_type in ('friend_request', 'friend_accepted'))
        or (n.vendor_id is null and n.feature_name = 'connections' and n.notification_type = 'connection_follow')
        or (n.vendor_id is null and n.feature_name = 'creator' and n.notification_type in
          ('creator_work_liked','creator_work_collected','creator_work_comment','creator_work_comment_liked')))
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

create index if not exists wantiss_creator_notices_by_owner
  on public.notifications(user_id,created_at desc)
  where vendor_id is null and feature_name='creator';

create index if not exists wantiss_friendship_recipient_status
  on public.user_friendships(recipient_id,status,requester_id);

create or replace function public.wantiss_connections(p_kind text, p_person uuid default null, p_offset integer default 0)
returns jsonb
language sql stable security definer set search_path = '' as $$
  with viewer as (select auth.uid() as id where auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','false')<>'true'),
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
    where p_kind = 'person' and n.metadata->>'sender_id' = p_person::text
      and ((n.feature_name = 'messages' and n.notification_type in ('friend_request', 'friend_accepted'))
        or (n.vendor_id is null and n.feature_name = 'connections' and n.notification_type = 'connection_follow'))
  ), grouped as (
    select e.person as id,bool_or(e.kind='following') as following,bool_or(e.kind='followers') as follower,
      case when bool_or(e.kind='friends') then 'friends' when bool_or(e.kind='received') then 'received'
        when bool_or(e.kind='sent') then 'sent' else 'none' end as friendship,
      max(e.created_at) filter(where e.kind=p_kind or p_kind='person') as sort_at
    from edges e group by e.person having not bool_or(e.kind='blocked')
  ), page as (
    select * from grouped where sort_at is not null and (p_kind<>'person' or id=p_person)
    order by sort_at desc,id limit 40 offset greatest(coalesce(p_offset,0),0)
  ), people as (
    select page.*,
      coalesce(nullif(btrim(p.profile_nickname),''),nullif(btrim(p.full_name),'')) as name,
      p.avatar_url,p.profile_bio as bio,
      case when coalesce(v.discover_wantiss_id,true) then p.wantiss_number end as wantiss_number,
      case when v.membership_visibility='public' and v.membership_visibility_confirmed then p.membership_tier end as membership_tier
    from page join public.profiles p on p.id=page.id
    left join public.user_profile_visibility v on v.user_id=page.id
  )
  select jsonb_build_object(
    'counts',jsonb_build_object('following',count(*) filter(where following),
      'followers',count(*) filter(where follower),'friends',count(*) filter(where friendship='friends')),
    'people',coalesce((select jsonb_agg(to_jsonb(p)-'sort_at' order by p.sort_at desc,p.id) from people p),'[]'::jsonb)
  ) from grouped;
$$;

commit;
