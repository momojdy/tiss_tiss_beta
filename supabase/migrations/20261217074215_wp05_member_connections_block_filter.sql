begin;
-- Apply after the display-name migration. Filter before the page limit.
create or replace function private.wantiss_my_member_connections(
  p_kind text,
  p_after_at timestamptz,
  p_after_member uuid
)
returns table(member_id uuid, display_name text, avatar_url text, connected_at timestamptz)
language plpgsql stable security definer
set search_path = ''
as $$
declare
  viewer uuid := auth.uid();
begin
  if viewer is null or coalesce(auth.jwt()->>'is_anonymous','false')='true' then
    raise exception 'Sign in to view member connections' using errcode = '42501';
  end if;
  if p_kind is null or p_kind not in ('following', 'followers', 'friends')
    or (p_after_at is null) <> (p_after_member is null) then
    raise exception 'Invalid member connections request' using errcode = '22023';
  end if;

  return query
  with connections as (
    select f.followed_id as related_id, f.created_at as since
      from public.wantiss_follows f
      where p_kind = 'following' and f.follower_id = viewer
    union all
    select f.follower_id, f.created_at
      from public.wantiss_follows f
      where p_kind = 'followers' and f.followed_id = viewer
    union all
    select f.recipient_id, f.updated_at
      from public.user_friendships f
      where p_kind = 'friends' and f.requester_id = viewer and f.status = 'accepted'
    union all
    select f.requester_id, f.updated_at
      from public.user_friendships f
      where p_kind = 'friends' and f.recipient_id = viewer and f.status = 'accepted'
  ),
  page as (
    select c.related_id, c.since
    from connections c
    where c.related_id <> viewer
      and not exists (
        select 1 from public.user_friendships blocked
        where blocked.status = 'blocked'
          and ((blocked.requester_id = viewer and blocked.recipient_id = c.related_id)
            or (blocked.requester_id = c.related_id and blocked.recipient_id = viewer))
      )
      and (p_after_at is null or (c.since, c.related_id) < (p_after_at, p_after_member))
    order by c.since desc, c.related_id desc
    limit 31
  )
  select page.related_id, coalesce(nullif(btrim(p.profile_nickname), ''), nullif(btrim(p.full_name), ''), 'Wantiss member'),
    p.avatar_url, page.since
  from page
  left join public.profiles p on p.id = page.related_id
  order by page.since desc, page.related_id desc;
end;
$$;
commit;
