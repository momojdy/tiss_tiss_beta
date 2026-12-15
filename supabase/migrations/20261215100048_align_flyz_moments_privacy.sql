-- Both Flyz row and media policies call this function. A post may narrow the
-- account's Moments audience, and the contact exceptions apply to both surfaces.
create or replace function public.can_view_flyz_moment(p_owner uuid, p_visibility text)
returns boolean
language sql stable security definer
set search_path = ''
as $$
  select auth.uid() is not null and p_owner is not null and (
    auth.uid() = p_owner
    or (
      public.wantiss_can_view_moments(p_owner)
      and (
        p_visibility = 'public'
        or (p_visibility = 'friends' and exists (
          select 1 from public.user_friendships f
          where f.status = 'accepted' and (
            (f.requester_id = auth.uid() and f.recipient_id = p_owner)
            or (f.requester_id = p_owner and f.recipient_id = auth.uid())
          )
        ))
      )
    )
  );
$$;
