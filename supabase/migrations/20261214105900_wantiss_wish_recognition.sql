-- A projection of trusted wishlist fulfillment events for profile recognition.
create schema if not exists private;
grant usage on schema private to authenticated, service_role;

alter table public.user_profile_visibility
  add column show_wishes_granted boolean not null default false,
  add column show_wishes_came_true boolean not null default false;

create table private.wantiss_wish_fulfillments (
  gift_id uuid primary key,
  giver_id uuid not null references auth.users(id) on delete cascade,
  recipient_id uuid not null references auth.users(id) on delete cascade,
  event_version bigint not null check (event_version > 0),
  fulfillment_status text not null
    check (fulfillment_status in ('pending', 'delivered', 'cancelled', 'declined', 'refunded', 'returned', 'disputed')),
  verified_delivered_at timestamptz,
  delivery_reference text,
  check (giver_id <> recipient_id),
  check (
    (
      fulfillment_status = 'delivered'
      and verified_delivered_at is not null
      and delivery_reference is not null
      and char_length(btrim(delivery_reference)) between 1 and 200
    )
    or (
      fulfillment_status <> 'delivered'
      and verified_delivered_at is null
      and delivery_reference is null
    )
  )
);
alter table private.wantiss_wish_fulfillments enable row level security;
revoke all on table private.wantiss_wish_fulfillments from public, anon, authenticated, service_role;

create index wantiss_wishes_delivered_by_giver
  on private.wantiss_wish_fulfillments(giver_id) where fulfillment_status = 'delivered';
create index wantiss_wishes_delivered_to_recipient
  on private.wantiss_wish_fulfillments(recipient_id) where fulfillment_status = 'delivered';

-- Only a trusted fulfillment service can put a real wishlist gift into this projection.
-- Versions are monotonic per gift so a retry or late delivery event cannot undo a reversal.
create function private.record_wish_fulfillment(
  p_gift_id uuid, p_giver_id uuid, p_recipient_id uuid, p_event_version bigint,
  p_status text, p_verified_delivered_at timestamptz, p_delivery_reference text
)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  previous private.wantiss_wish_fulfillments%rowtype;
begin
  insert into private.wantiss_wish_fulfillments as stored (
    gift_id, giver_id, recipient_id, event_version, fulfillment_status, verified_delivered_at, delivery_reference
  ) values (
    p_gift_id, p_giver_id, p_recipient_id, p_event_version, p_status, p_verified_delivered_at, p_delivery_reference
  )
  on conflict (gift_id) do update set
    event_version = excluded.event_version,
    fulfillment_status = excluded.fulfillment_status,
    verified_delivered_at = excluded.verified_delivered_at,
    delivery_reference = excluded.delivery_reference
  where stored.event_version < excluded.event_version
    and stored.giver_id = excluded.giver_id
    and stored.recipient_id = excluded.recipient_id;
  if found then
    return true;
  end if;

  select * into strict previous from private.wantiss_wish_fulfillments where gift_id = p_gift_id;
  if (previous.giver_id, previous.recipient_id) is distinct from (p_giver_id, p_recipient_id) then
    raise exception 'Wish gift participants cannot change' using errcode = '22023';
  end if;
  if previous.event_version = p_event_version and
    (previous.fulfillment_status, previous.verified_delivered_at, previous.delivery_reference)
    is distinct from (p_status, p_verified_delivered_at, p_delivery_reference) then
    raise exception 'Conflicting wish gift event version' using errcode = '22023';
  end if;
  return false;
end;
$$;
revoke all on function private.record_wish_fulfillment(uuid,uuid,uuid,bigint,text,timestamptz,text)
  from public, anon, authenticated, service_role;
grant execute on function private.record_wish_fulfillment(uuid,uuid,uuid,bigint,text,timestamptz,text)
  to service_role;

create function public.wantiss_record_wish_fulfillment(
  p_gift_id uuid, p_giver_id uuid, p_recipient_id uuid, p_event_version bigint,
  p_status text, p_verified_delivered_at timestamptz default null, p_delivery_reference text default null
)
returns boolean language sql security invoker set search_path = '' as $$
  select private.record_wish_fulfillment(
    p_gift_id, p_giver_id, p_recipient_id, p_event_version, p_status, p_verified_delivered_at, p_delivery_reference
  );
$$;
revoke all on function public.wantiss_record_wish_fulfillment(uuid,uuid,uuid,bigint,text,timestamptz,text)
  from public, anon, authenticated, service_role;
grant execute on function public.wantiss_record_wish_fulfillment(uuid,uuid,uuid,bigint,text,timestamptz,text)
  to service_role;

-- Visitors only get opted-in counts. Keep private totals null and show the owner real zeroes.
create function private.wish_recognition_counts(p_person uuid)
returns table(granted bigint, received bigint)
language sql stable security definer set search_path = '' as $$
  select
    case when viewer.id = p_person or privacy.show_wishes_granted then
      (select count(*) from private.wantiss_wish_fulfillments gift
       where gift.giver_id = p_person and gift.fulfillment_status = 'delivered')
    end,
    case when viewer.id = p_person or privacy.show_wishes_came_true then
      (select count(*) from private.wantiss_wish_fulfillments gift
       where gift.recipient_id = p_person and gift.fulfillment_status = 'delivered')
    end
  from (select auth.uid() as id) viewer
  left join public.user_profile_visibility privacy on privacy.user_id = p_person
  where viewer.id is not null and p_person is not null
    and not exists (
      select 1 from public.user_friendships relationship
      where relationship.status = 'blocked'
        and ((relationship.requester_id = viewer.id and relationship.recipient_id = p_person)
          or (relationship.requester_id = p_person and relationship.recipient_id = viewer.id))
    );
$$;
revoke all on function private.wish_recognition_counts(uuid) from public, anon, authenticated;
grant execute on function private.wish_recognition_counts(uuid) to authenticated;

create function public.wantiss_wish_recognition_counts(p_person uuid)
returns table(granted bigint, received bigint)
language sql stable security invoker set search_path = '' as $$
  select * from private.wish_recognition_counts(p_person);
$$;
revoke all on function public.wantiss_wish_recognition_counts(uuid) from public, anon, authenticated;
grant execute on function public.wantiss_wish_recognition_counts(uuid) to authenticated;
