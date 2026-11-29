-- Photo reviews use a private bucket; unfinished uploads stay private to their owner.
alter table public.stayz_reviews
  add column if not exists photos text[] not null default '{}';
alter table public.stayz_reviews add constraint stayz_review_photo_limit
  check (cardinality(photos) <= 5 and (array_ndims(photos) is null or array_ndims(photos) = 1));

insert into storage.buckets(id, name, public, file_size_limit, allowed_mime_types)
values ('stayz-review-photos', 'stayz-review-photos', false, 5242880, array['image/jpeg'])
on conflict (id) do update set public=false, file_size_limit=5242880, allowed_mime_types=array['image/jpeg'];

create policy stayz_review_photo_upload on storage.objects for insert to authenticated
with check (
  bucket_id='stayz-review-photos'
  and (storage.foldername(name))[1]=(select auth.uid())::text
  and exists (
    select 1 from public.stayz_reservations r
    where r.id::text=(storage.foldername(name))[2] and r.user_id=(select auth.uid())
      and r.status='completed' and r.end_at <= now()
      and not exists(select 1 from public.stayz_reviews rv where rv.reservation_id=r.id and rv.user_id=(select auth.uid()))
  )
);
create policy stayz_review_photo_read on storage.objects for select to anon, authenticated
using (
  bucket_id='stayz-review-photos' and (
    (storage.foldername(name))[1]=(select auth.uid())::text
    or exists(select 1 from public.stayz_reviews rv where name=any(rv.photos))
  )
);
-- Draft files are removed by the retention worker, avoiding delete/submit races.

-- Ownership alone must never authorize fabricated reservations or reviews.
revoke insert on public.stayz_reservations from anon, authenticated;
drop policy if exists stayz_reservations_own_insert on public.stayz_reservations;
drop policy if exists stayz_reviews_own_insert on public.stayz_reviews;
create policy stayz_reviews_completed_insert on public.stayz_reviews for insert to authenticated
with check (
  user_id=(select auth.uid()) and exists (
    select 1 from public.stayz_reservations r where r.id=reservation_id
      and r.listing_id=stayz_reviews.listing_id and r.user_id=(select auth.uid())
      and r.status='completed' and r.end_at <= now()
  )
);

create or replace function public.stayz_validate_review()
returns trigger language plpgsql security invoker set search_path=public,pg_temp as $$
declare photo text;
begin
  if auth.uid() is null or new.user_id is distinct from auth.uid() then raise exception 'auth'; end if;
  if new.rating is null or new.rating not between 1 and 5 then raise exception 'Invalid rating'; end if;
  if length(coalesce(new.text,'')) > 1000 or cardinality(new.photos)>5 then raise exception 'Invalid review'; end if;
  if exists(select 1 from unnest(new.photos) p group by p having count(*)>1) then raise exception 'Duplicate photos'; end if;
  foreach photo in array new.photos loop
    if photo is null or photo not like new.user_id::text||'/'||new.reservation_id::text||'/%'
      or not exists(select 1 from storage.objects o where o.bucket_id='stayz-review-photos' and o.name=photo)
    then raise exception 'Invalid review photo'; end if;
  end loop;
  return new;
end $$;
revoke all on function public.stayz_validate_review() from public, anon, authenticated;
create trigger stayz_validate_review before insert or update on public.stayz_reviews
for each row execute function public.stayz_validate_review();

create or replace function public.stayz_submit_review(p_booking uuid, p_rating integer, p_body text, p_photos text[])
returns uuid language plpgsql security invoker set search_path=public,pg_temp as $$
declare v_listing uuid; v_review uuid;
begin
  if auth.uid() is null then raise exception 'auth'; end if;
  if p_rating is null or p_rating not between 1 and 5 then raise exception 'Invalid rating'; end if;
  if length(coalesce(p_body,''))>1000 or cardinality(p_photos)>5 then raise exception 'Invalid review'; end if;
  select listing_id into v_listing from public.stayz_reservations
    where id=p_booking and user_id=auth.uid() and status='completed' and end_at<=now();
  if v_listing is null then raise exception 'Only completed stays can be reviewed'; end if;
  insert into public.stayz_reviews(reservation_id,listing_id,user_id,rating,text,photos)
  values(p_booking,v_listing,auth.uid(),p_rating,nullif(trim(p_body),''),coalesce(p_photos,'{}')) returning id into v_review;
  return v_review;
end $$;
-- Keep old app versions compatible while applying the same eligibility checks.
create or replace function public.stayz_submit_review(p_booking uuid, p_rating integer, p_body text)
returns uuid language sql security invoker set search_path=public,pg_temp as $$
  select public.stayz_submit_review(p_booking,p_rating,p_body,'{}'::text[])
$$;
revoke all on function public.stayz_submit_review(uuid,integer,text,text[]) from public, anon;
grant execute on function public.stayz_submit_review(uuid,integer,text,text[]) to authenticated;

create or replace view public.stayz_reviews_view with (security_invoker=true) as
select r.id,r.reservation_id,r.listing_id,r.user_id,r.rating,r.text as body,r.created_at,'Guest'::text as author,r.photos
from public.stayz_reviews r;
notify pgrst, 'reload schema';
