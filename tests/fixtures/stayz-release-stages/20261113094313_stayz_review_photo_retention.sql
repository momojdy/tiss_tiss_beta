-- Storage bytes must be removed through the Storage API, never by deleting metadata in SQL.
create table public.stayz_photo_gc(name text primary key,claimed_at timestamptz not null default now());
alter table public.stayz_photo_gc enable row level security;
revoke all on public.stayz_photo_gc from anon,authenticated;
create or replace function public.stayz_validate_review()
returns trigger language plpgsql security definer set search_path='' as $$declare photo text;begin
 if auth.uid() is null or new.user_id is distinct from auth.uid() then raise exception 'auth';end if;
 if not exists(select 1 from public.stayz_reservations where id=new.reservation_id and user_id=auth.uid() and listing_id=new.listing_id and status='completed' and end_at<=now())then raise exception 'Review unavailable';end if;
 if new.rating is null or new.rating not between 1 and 5 or length(coalesce(new.text,''))>1000 or cardinality(new.photos)>5 then raise exception 'Invalid review';end if;
 if exists(select 1 from unnest(new.photos)p group by p having count(*)>1)then raise exception 'Duplicate photos';end if;
 for photo in select unnest(new.photos)order by 1 loop
  perform pg_advisory_xact_lock(hashtextextended(coalesce(photo,'')||':stayz-photo',0));
  if photo is null or photo not like new.user_id::text||'/'||new.reservation_id::text||'/%' or exists(select 1 from public.stayz_photo_gc where name=photo)
  or not exists(select 1 from storage.objects where bucket_id='stayz-review-photos' and name=photo)then raise exception 'Invalid review photo';end if;
 end loop;return new;
end $$;
revoke all on function public.stayz_validate_review() from public,anon,authenticated;
create function public.stayz_claim_abandoned_photos()
returns text[] language plpgsql security definer set search_path='' as $$declare path text;begin
 for path in select o.name from storage.objects o where o.bucket_id='stayz-review-photos' and o.created_at<now()-interval '7 days'
 and not exists(select 1 from public.stayz_reviews where o.name=any(photos)) order by o.name limit 100 loop
  perform pg_advisory_xact_lock(hashtextextended(path||':stayz-photo',0));
  if not exists(select 1 from public.stayz_reviews where path=any(photos))then insert into public.stayz_photo_gc(name)values(path)on conflict do nothing;end if;
 end loop;
 return array(select name from public.stayz_photo_gc order by claimed_at,name limit 100);
end $$;
create function public.stayz_finish_photo_cleanup(p_paths text[])
returns void language plpgsql security definer set search_path='' as $$begin
 if cardinality(p_paths)>100 then raise exception 'Batch too large';end if;
 delete from public.stayz_photo_gc where name=any(p_paths) and not exists(select 1 from storage.objects where bucket_id='stayz-review-photos' and storage.objects.name=stayz_photo_gc.name);
end $$;
create table public.stayz_maintenance_alerts(booking_id uuid primary key references public.stayz_reservations(id),reason text not null,updated_at timestamptz not null default now());
alter table public.stayz_maintenance_alerts enable row level security;
revoke all on public.stayz_maintenance_alerts from anon,authenticated;
create function public.stayz_admin_maintenance_alerts()
returns jsonb language plpgsql stable security definer set search_path='' as $$begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','view')then raise exception 'Not authorized';end if;
 return(select coalesce(jsonb_agg(to_jsonb(a)),'[]')from(select a.* from public.stayz_maintenance_alerts a join public.stayz_reservations r on r.id=a.booking_id where r.status='pending' order by a.updated_at desc limit 100)a);
end $$;
revoke all on function public.stayz_admin_maintenance_alerts()from public,anon;
grant execute on function public.stayz_admin_maintenance_alerts()to authenticated;
create function public.stayz_maintenance_refresh()
returns jsonb language plpgsql security definer set search_path='' as $$declare rid uuid;expired integer:=0;blocked integer:=0;begin
 -- A request cannot be accepted after check-in. Refund verified requests instead of leaving them paid indefinitely.
 for rid in select id from public.stayz_reservations where status='pending' and start_at<=now() and not exists(select 1 from public.stayz_maintenance_alerts where booking_id=id and updated_at>now()-interval '1 day') order by not exists(select 1 from public.wallet_transactions t where t.reference_id=stayz_reservations.id::text and t.user_id=stayz_reservations.user_id and t.feature_name='stayz' and t.activity_type='stayz_booking' and t.direction='debit' and t.status='completed'),start_at,id limit 100 for update skip locked loop
  begin
   perform stayz_private.refund(rid,true,'Request expired before property acceptance');
   delete from public.stayz_maintenance_alerts where booking_id=rid;
   expired:=expired+1;
  exception when others then
   insert into public.stayz_maintenance_alerts(booking_id,reason)values(rid,'Expired request needs payment reconciliation')on conflict(booking_id)do update set reason=excluded.reason,updated_at=now();
   blocked:=blocked+1;
  end;
 end loop;
 delete from public.stayz_checkout_quotes where reservation_id is null and expires_at<now()-interval '7 days';
 return jsonb_build_object('expired',expired,'blocked',blocked);
end $$;
revoke all on function public.stayz_claim_abandoned_photos(),public.stayz_finish_photo_cleanup(text[]),public.stayz_maintenance_refresh()from public,anon,authenticated;
grant execute on function public.stayz_claim_abandoned_photos(),public.stayz_finish_photo_cleanup(text[]),public.stayz_maintenance_refresh()to service_role;
notify pgrst,'reload schema';
