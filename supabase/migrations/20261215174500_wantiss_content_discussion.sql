begin;

create table private.wantiss_content_comments (
  id uuid primary key,
  author_id uuid not null references auth.users(id) on delete cascade,
  work_id uuid references private.wantiss_profile_works(id) on delete cascade,
  moment_id uuid references public.wantiss_moments(id) on delete cascade,
  flyz_moment_id uuid references public.flyz_moments(id) on delete cascade,
  body text not null check (char_length(body) between 1 and 600 and body ~ '[^[:space:]]'),
  created_at timestamptz not null default now(),
  check (num_nonnulls(work_id, moment_id, flyz_moment_id) = 1)
);
alter table private.wantiss_content_comments enable row level security;
revoke all on private.wantiss_content_comments from public, anon, authenticated;

create index wantiss_comments_by_work on private.wantiss_content_comments (work_id, created_at desc, id desc) where work_id is not null;
create index wantiss_comments_by_moment on private.wantiss_content_comments (moment_id, created_at desc, id desc) where moment_id is not null;
create index wantiss_comments_by_flyz on private.wantiss_content_comments (flyz_moment_id, created_at desc, id desc) where flyz_moment_id is not null;
create index wantiss_comments_by_author on private.wantiss_content_comments (author_id, created_at desc);

create function private.wantiss_discussion_unblocked(p_viewer uuid, p_person uuid)
returns boolean language sql stable set search_path = '' as $$
  select not exists (
    select 1 from public.user_friendships f where f.status = 'blocked'
      and ((f.requester_id = p_viewer and f.recipient_id = p_person) or
        (f.requester_id = p_person and f.recipient_id = p_viewer))
  );
$$;

-- Resolve the owner only after the same audience checks used by the content.
create function private.wantiss_discussion_owner(p_kind text, p_target uuid)
returns uuid language plpgsql stable set search_path = '' as $$
declare viewer uuid := auth.uid(); owner_id uuid;
begin
  if viewer is null or coalesce(auth.jwt()->>'is_anonymous','false') = 'true' then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  case p_kind
    when 'work' then
      select w.user_id into owner_id from private.wantiss_profile_works w
        where w.id = p_target and private.wantiss_profile_work_is_visible(w.user_id, w.private_work);
    when 'moment' then
      select m.user_id into owner_id from public.wantiss_moments m
        where m.id = p_target and public.wantiss_can_view_moments(m.user_id);
    when 'flyz_moment' then
      select m.user_id into owner_id from public.flyz_moments m
        where m.id = p_target and public.can_view_flyz_moment(m.user_id, m.visibility);
    else
      raise exception 'Content unavailable' using errcode = '22023';
  end case;
  if owner_id is null or not private.wantiss_discussion_unblocked(viewer, owner_id) then
    raise exception 'Content unavailable' using errcode = '22023';
  end if;
  return owner_id;
end;
$$;

create function private.wantiss_content_comments_read(p_kind text, p_target uuid, p_before timestamptz, p_before_id uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare viewer uuid := auth.uid(); owner_id uuid;
begin
  owner_id := private.wantiss_discussion_owner(p_kind, p_target);
  return coalesce((select jsonb_agg(to_jsonb(page) order by page.created_at desc, page.id desc)
    from (
      select c.id, c.created_at, c.body, c.author_id,
        coalesce(nullif(btrim(p.profile_nickname), ''), nullif(btrim(p.full_name), '')) as name,
        p.avatar_url, (c.author_id = viewer or owner_id = viewer) as can_delete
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

create function private.wantiss_content_comment_post(p_kind text, p_target uuid, p_id uuid, p_body text)
returns uuid language plpgsql security definer set search_path = '' as $$
declare viewer uuid := auth.uid(); message text := btrim(p_body); existing private.wantiss_content_comments%rowtype;
begin
  perform private.wantiss_discussion_owner(p_kind, p_target);
  if p_id is null or message is null or char_length(message) > 600 or message !~ '[^[:space:]]' then
    raise exception 'Invalid comment' using errcode = '22023';
  end if;
  perform pg_advisory_xact_lock(hashtextextended('wantiss-comment:' || viewer::text, 0));
  select * into existing from private.wantiss_content_comments c where c.id = p_id;
  if found then
    if existing.author_id = viewer and existing.body = message and
       ((p_kind = 'work' and existing.work_id = p_target)
         or (p_kind = 'moment' and existing.moment_id = p_target)
         or (p_kind = 'flyz_moment' and existing.flyz_moment_id = p_target)) then
      return p_id;
    end if;
    raise exception 'Invalid comment' using errcode = '22023';
  end if;
  if (select count(*) from private.wantiss_content_comments c where c.author_id = viewer
      and c.created_at >= now() - interval '1 minute') >= 12 then
    raise exception 'Please wait before posting again' using errcode = 'P0001';
  end if;
  insert into private.wantiss_content_comments (id, author_id, body, work_id, moment_id, flyz_moment_id)
    values (p_id, viewer, message,
      case when p_kind = 'work' then p_target end,
      case when p_kind = 'moment' then p_target end,
      case when p_kind = 'flyz_moment' then p_target end);
  return p_id;
end;
$$;

create function private.wantiss_content_comment_delete(p_kind text, p_target uuid, p_id uuid)
returns boolean language plpgsql security definer set search_path = '' as $$
declare viewer uuid := auth.uid(); owner_id uuid;
begin
  owner_id := private.wantiss_discussion_owner(p_kind, p_target);
  delete from private.wantiss_content_comments c where c.id = p_id and
    (viewer = owner_id or viewer = c.author_id) and
    ((p_kind = 'work' and c.work_id = p_target)
      or (p_kind = 'moment' and c.moment_id = p_target)
      or (p_kind = 'flyz_moment' and c.flyz_moment_id = p_target));
  return found;
end;
$$;

create function private.wantiss_creator_header(p_works uuid[])
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare viewer uuid := auth.uid();
begin
  if viewer is null or coalesce(auth.jwt()->>'is_anonymous','false') = 'true' then
    raise exception 'Sign in required' using errcode = '42501';
  end if;
  return (
    with photos as (
      select w.id from private.wantiss_profile_works w
      where w.id = any(p_works[1:2]) and w.user_id = viewer and not w.private_work and w.media_path is not null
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

create function public.wantiss_content_comments_read(p_kind text, p_target uuid, p_before timestamptz default null, p_before_id uuid default null)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.wantiss_content_comments_read(p_kind, p_target, p_before, p_before_id);
$$;
create function public.wantiss_content_comment_post(p_kind text, p_target uuid, p_id uuid, p_body text)
returns uuid language sql security invoker set search_path = '' as $$
  select private.wantiss_content_comment_post(p_kind, p_target, p_id, p_body);
$$;
create function public.wantiss_content_comment_delete(p_kind text, p_target uuid, p_id uuid)
returns boolean language sql security invoker set search_path = '' as $$
  select private.wantiss_content_comment_delete(p_kind, p_target, p_id);
$$;
create function public.wantiss_creator_header(p_works uuid[])
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.wantiss_creator_header(p_works);
$$;

revoke all on function private.wantiss_discussion_unblocked(uuid, uuid), private.wantiss_discussion_owner(text, uuid)
  from public, anon, authenticated;
revoke all on function private.wantiss_content_comments_read(text, uuid, timestamptz, uuid),
  private.wantiss_content_comment_post(text, uuid, uuid, text), private.wantiss_content_comment_delete(text, uuid, uuid),
  private.wantiss_creator_header(uuid[]), public.wantiss_content_comments_read(text, uuid, timestamptz, uuid),
  public.wantiss_content_comment_post(text, uuid, uuid, text), public.wantiss_content_comment_delete(text, uuid, uuid),
  public.wantiss_creator_header(uuid[]) from public, anon;
grant execute on function private.wantiss_content_comments_read(text, uuid, timestamptz, uuid),
  private.wantiss_content_comment_post(text, uuid, uuid, text), private.wantiss_content_comment_delete(text, uuid, uuid),
  private.wantiss_creator_header(uuid[]), public.wantiss_content_comments_read(text, uuid, timestamptz, uuid),
  public.wantiss_content_comment_post(text, uuid, uuid, text), public.wantiss_content_comment_delete(text, uuid, uuid),
  public.wantiss_creator_header(uuid[]) to authenticated;

-- Existing verified reviews stay anonymous unless their author enables profile links.
alter table public.user_profile_visibility add column show_profile_on_goodies_reviews boolean not null default false;

create function private.wantiss_goodies_review_profiles(p_store text, p_orders uuid[])
returns table(order_id uuid, author_id uuid, name text, avatar_url text)
language sql stable security definer set search_path = '' as $$
  select r.order_id, r.customer_id,
    coalesce(nullif(btrim(p.profile_nickname), ''), nullif(btrim(p.full_name), '')),
    p.avatar_url
  from public.goodies_order_reviews r
  join public.goodies_store_schedules s on s.business_id = r.business_id
  join public.user_profile_visibility v on v.user_id = r.customer_id and v.show_profile_on_goodies_reviews
  join public.profiles p on p.id = r.customer_id
  where auth.uid() is not null and coalesce(auth.jwt()->>'is_anonymous','false') <> 'true'
    and s.store_id = p_store and s.is_live
    and r.review_target = 'store' and r.review_status = 'approved'
    and r.order_id = any(p_orders[1:20])
    and private.wantiss_discussion_unblocked(auth.uid(), r.customer_id);
$$;

create function public.wantiss_goodies_review_profiles(p_store text, p_orders uuid[])
returns table(order_id uuid, author_id uuid, name text, avatar_url text)
language sql stable security invoker set search_path = '' as $$
  select * from private.wantiss_goodies_review_profiles(p_store,p_orders);
$$;
revoke all on function private.wantiss_goodies_review_profiles(text,uuid[]),
  public.wantiss_goodies_review_profiles(text,uuid[]) from public, anon;
grant execute on function private.wantiss_goodies_review_profiles(text,uuid[]),
  public.wantiss_goodies_review_profiles(text,uuid[]) to authenticated;

commit;
