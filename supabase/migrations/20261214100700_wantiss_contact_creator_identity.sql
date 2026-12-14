-- The contact Moments composer uses a different table from Flyz.
alter table public.wantiss_moments
  add column include_creator_signature boolean not null default false,
  add column creator_signature text;

grant insert (include_creator_signature) on public.wantiss_moments to authenticated;

create trigger snapshot_contact_moment_creator_signature before insert or update of include_creator_signature, creator_signature
  on public.wantiss_moments for each row execute function public.snapshot_moment_creator_signature();

-- Use the existing Moments reader for audience and contact visibility.
create function public.wantiss_get_signed_person_moments(p_user_id uuid)
returns table (id uuid, body text, image_url text, created_at timestamptz, media_path text, creator_signature text)
language sql stable security definer set search_path = ''
as $$
  select visible.id, visible.body, visible.image_url, visible.created_at, visible.media_path, moment.creator_signature
  from public.wantiss_get_person_moments(p_user_id) visible
  join public.wantiss_moments moment on moment.id = visible.id and moment.user_id = p_user_id
  where (select auth.uid()) is not null
  order by visible.created_at desc;
$$;

revoke all on function public.wantiss_get_signed_person_moments(uuid) from public, anon;
grant execute on function public.wantiss_get_signed_person_moments(uuid) to authenticated;

-- Contact and Connections profiles receive only the label the owner shared.
create function public.wantiss_contact_gender_badge(p_person uuid)
returns table (gender text, gender_choice text)
language sql stable security definer set search_path = ''
as $$
  with viewer as (select auth.uid() as id)
  select p.profile_gender, p.profile_gender_choice
  from public.profiles p cross join viewer v
  where v.id is not null and p.id = p_person
    and p.profile_gender = p.profile_gender_shared_label
    and not exists (
      select 1 from public.user_friendships f
      where f.status = 'blocked'
        and ((f.requester_id = v.id and f.recipient_id = p.id) or (f.requester_id = p.id and f.recipient_id = v.id))
    )
    and (
      p.id = v.id or exists (
        select 1 from public.user_friendships f
        where f.status in ('pending', 'accepted')
          and ((f.requester_id = v.id and f.recipient_id = p.id) or (f.requester_id = p.id and f.recipient_id = v.id))
      ) or exists (
        select 1 from public.wantiss_follows f
        where (f.follower_id = v.id and f.followed_id = p.id) or (f.follower_id = p.id and f.followed_id = v.id)
      )
    );
$$;

revoke all on function public.wantiss_contact_gender_badge(uuid) from public, anon;
grant execute on function public.wantiss_contact_gender_badge(uuid) to authenticated;
