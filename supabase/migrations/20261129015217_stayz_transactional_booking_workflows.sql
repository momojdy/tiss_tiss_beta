-- Coordinated app release: authoritative wallet quotes, serialized inventory,
-- idempotent booking, verified refunds, and customer/merchant notification inboxes.
create schema if not exists stayz_private;
revoke all on schema stayz_private from public,anon,authenticated;

create table public.stayz_checkout_quotes (
 id uuid primary key default gen_random_uuid(), user_id uuid not null references auth.users(id),
 listing_id uuid not null references public.stayz_listings(id), listing_version timestamptz,
 input jsonb not null, quote jsonb not null, expires_at timestamptz not null default now()+interval '15 minutes',
 reservation_id uuid references public.stayz_reservations(id), created_at timestamptz not null default now()
);
alter table public.stayz_checkout_quotes enable row level security;
revoke all on public.stayz_checkout_quotes from anon,authenticated;
create index stayz_reservation_inventory on public.stayz_reservations(listing_id,start_at,end_at)
 where status in ('pending','confirmed','change_requested','extension_requested');

alter table public.stayz_notices add column if not exists booking_id uuid references public.stayz_reservations(id);
alter table public.stayz_notices add column if not exists business_id uuid references public.businesses(id);
create index stayz_notice_inbox on public.stayz_notices(user_id,business_id,created_at desc,id desc);
create index stayz_wallet_receipt_lookup on public.wallet_transactions(user_id,reference_id)where feature_name='stayz'and status='completed';
drop policy if exists stayz_notices_own_all on public.stayz_notices;
create policy stayz_notice_authorized_read on public.stayz_notices for select to authenticated
 using(user_id=(select auth.uid()) and (business_id is null or public.is_business_member(business_id)));
create policy stayz_notice_authorized_update on public.stayz_notices for update to authenticated
 using(user_id=(select auth.uid()) and (business_id is null or public.is_business_member(business_id)))
 with check(user_id=(select auth.uid()) and (business_id is null or public.is_business_member(business_id)));
revoke insert,delete,update on public.stayz_notices from authenticated;
grant select,update(read) on public.stayz_notices to authenticated;
-- All reservation writes go through authorized transactions.
revoke insert,update,delete on public.stayz_reservations from anon,authenticated;
drop policy if exists stayz_reservations_own_insert on public.stayz_reservations;

create function stayz_private.price(p_listing uuid,p_mode text,p_start timestamptz,p_end timestamptz,p_guests integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare l public.stayz_listings%rowtype; units numeric; base numeric; cleaning numeric; tax numeric; total numeric;
begin
 select * into l from public.stayz_listings where id=p_listing and published;
 if not found or l.business_id is null then raise exception 'Stay unavailable'; end if;
 if l.currency is distinct from 'USD' then raise exception 'Unsupported settlement currency'; end if;
 if p_mode is null or p_mode not in ('hourly','dayuse','overnight','extended') or p_start is null or p_end is null
   or p_start<now() or p_end<=p_start or p_end>p_start+interval '366 days'
   or p_guests is null or p_guests not between 1 and 2 then raise exception 'Invalid stay'; end if;
 -- The legacy listing contract has capacity=2 and no room inventory. Fail closed.
 units:=case when p_mode='hourly' then ceil(extract(epoch from(p_end-p_start))/3600)
   when p_mode='extended' then ceil(extract(epoch from(p_end-p_start))/604800)
   else ceil(extract(epoch from(p_end-p_start))/86400) end;
 if p_mode in ('hourly','dayuse') and p_end>p_start+interval '1 day' then raise exception 'Invalid stay duration'; end if;
 base:=round((case p_mode when 'hourly' then l.hourly_price when 'dayuse' then l.day_price
   when 'extended' then l.extended_price else l.overnight_price end)*units,2);
 if base is null or base<=0 or coalesce(l.tax_percent,0) not between 0 and 100
   or coalesce(l.cleaning_fee_percent,0) not between 0 and 100 then raise exception 'Invalid price'; end if;
 cleaning:=round(base*coalesce(l.cleaning_fee_percent,0)/100,2);
 tax:=round((base+cleaning)*coalesce(l.tax_percent,0)/100,2); total:=base+cleaning+tax;
 return jsonb_build_object('base',base,'breakfast',0,'cleaning',cleaning,'discount',0,'total',total,'tax',tax,'deposit',0,'currency','USD',
   'lines',jsonb_build_array(jsonb_build_object('label','Stay','amount',base),jsonb_build_object('label','Cleaning fee','amount',cleaning),jsonb_build_object('label','Tax','amount',tax)));
end $$;

create function public.stayz_prepare_quote(p_listing uuid,p_mode text,p_start timestamptz,p_end timestamptz,p_guests integer,p_room text,p_breakfast boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare q jsonb; qid uuid; version timestamptz;
begin
 if auth.uid() is null then raise exception 'auth'; end if;
 if p_room is not null or coalesce(p_breakfast,false) then raise exception 'Unsupported stay option'; end if;
 select updated_at into version from public.stayz_listings where id=p_listing;
 q:=stayz_private.price(p_listing,p_mode,p_start,p_end,p_guests);
 insert into public.stayz_checkout_quotes(user_id,listing_id,listing_version,input,quote)
 values(auth.uid(),p_listing,version,jsonb_build_object('mode',p_mode,'start',p_start,'end',p_end,'guests',p_guests),q) returning id into qid;
 return q||jsonb_build_object('id',qid,'expiresAt',now()+interval '15 minutes');
end $$;

create function stayz_private.notify_booking(p_id uuid,p_title text,p_body text,p_merchant boolean)
returns void language plpgsql security invoker set search_path='' as $$
declare r public.stayz_reservations%rowtype; b uuid;
begin
 select * into strict r from public.stayz_reservations where id=p_id;
 select business_id into b from public.stayz_listings where id=r.listing_id;
 if p_merchant then
   insert into public.stayz_notices(user_id,business_id,booking_id,title,body)
   select bm.user_id,b,p_id,p_title,p_body from public.business_members bm where bm.business_id=b;
 else
   insert into public.stayz_notices(user_id,booking_id,title,body) values(r.user_id,p_id,p_title,p_body);
 end if;
end $$;

create function public.stayz_book_quote(p_quote uuid,p_special text default '')
returns jsonb language plpgsql security definer set search_path='' as $$
declare q public.stayz_checkout_quotes%rowtype; l public.stayz_listings%rowtype;
 balance numeric; rid uuid; total numeric; special text:=nullif(trim(p_special),'');
begin
 if auth.uid() is null then return jsonb_build_object('ok',false,'reason','auth'); end if;
 if length(coalesce(special,''))>300 then raise exception 'Request too long'; end if;
 select * into q from public.stayz_checkout_quotes where id=p_quote and user_id=auth.uid() for update;
 if not found then return jsonb_build_object('ok',false,'reason','unavailable'); end if;
 if coalesce(q.input->>'kind','booking')<>'booking' then return jsonb_build_object('ok',false,'reason','unavailable'); end if;
 -- A quote is the idempotency key. Recovery returns the original booking after expiry too.
 if q.reservation_id is not null then return jsonb_build_object('ok',true,'booking',jsonb_build_object('id',q.reservation_id)); end if;
 if q.expires_at<=now() then return jsonb_build_object('ok',false,'reason','unavailable'); end if;
 select * into l from public.stayz_listings where id=q.listing_id for update;
 perform 1 from public.businesses where id=l.business_id and verification='verified' for share;
 if not found then return jsonb_build_object('ok',false,'reason','unavailable');end if;
 if not l.published or l.updated_at is distinct from q.listing_version or l.currency is distinct from 'USD'
   or (q.input->>'start')::timestamptz<=now() then return jsonb_build_object('ok',false,'reason','unavailable'); end if;
 if exists(select 1 from public.stayz_reservations r where r.listing_id=l.id
   and r.status in ('confirmed','pending','change_requested','extension_requested')
   and r.start_at<(q.input->>'end')::timestamptz and r.end_at>(q.input->>'start')::timestamptz)
 then return jsonb_build_object('ok',false,'reason','unavailable'); end if;
 total:=(q.quote->>'total')::numeric;
 select w.balance into balance from public.wallets w where w.user_id=auth.uid() for update;
 if balance is null or balance<total then return jsonb_build_object('ok',false,'reason','insufficient_balance','needed',total-coalesce(balance,0)); end if;
 insert into public.stayz_reservations(listing_id,user_id,mode,start_at,end_at,guests,subtotal,tax,cleaning_fee,discount,total,currency,status,metadata)
 values(l.id,auth.uid(),case q.input->>'mode' when 'dayuse' then 'day_use' else q.input->>'mode' end,
 (q.input->>'start')::timestamptz,(q.input->>'end')::timestamptz,(q.input->>'guests')::integer,
 (q.quote->>'base')::numeric,(q.quote->>'tax')::numeric,(q.quote->>'cleaning')::numeric,coalesce((q.quote->>'discount')::numeric,0),total,'USD','pending',
 jsonb_build_object('source','Stayz','quoteId',q.id,'special',special,'specialStatus',case when special is not null then 'pending' end,
 'paymentLabel','Wallet','hostFeePercent',l.host_fee_percent,'timeZone',coalesce(q.quote->>'timeZone','America/Port-au-Prince'),'cxAllowed',true,'cxFree',48,'cxLate',0,'policyVersion','legacy-48h-v1','extOn',false)) returning id into rid;
 if q.input->>'promoId' is not null then perform stayz_private.claim_promo(q.id,rid);end if;
 update public.wallets set balance=wallets.balance-total,updated_at=now() where user_id=auth.uid();
 insert into public.wallet_transactions(user_id,amount,direction,status,description,feature_name,activity_type,reference_id,metadata)
 values(auth.uid(),total,'debit','completed','Stayz booking: '||l.name,'stayz','stayz_booking',rid::text,jsonb_build_object('quote_id',q.id));
 update public.stayz_checkout_quotes set reservation_id=rid where id=q.id;
 perform stayz_private.notify_booking(rid,'Stay requested','Your booking request was sent.',false);
 perform stayz_private.notify_booking(rid,'New Stayz booking',coalesce('Special request: '||special,'Review the booking request.')||case when special is not null then ' Subject to availability. Not guaranteed.' else '' end,true);
 return jsonb_build_object('ok',true,'booking',jsonb_build_object('id',rid));
end $$;

-- Stop old clients from bypassing the accepted quote contract.
create or replace function public.stayz_create_booking(p_listing uuid,p_mode text,p_start timestamptz,p_end timestamptz,p_guests integer,p_room text,p_breakfast boolean,p_special text,p_method text)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin return jsonb_build_object('ok',false,'reason','unavailable'); end $$;

create function stayz_private.refund(p_id uuid,p_full boolean,p_reason text)
returns void language plpgsql security invoker set search_path='' as $$
declare r public.stayz_reservations%rowtype; amount numeric; pct numeric;
begin
 select * into strict r from public.stayz_reservations where id=p_id for update;
 if r.status='cancelled' then return; end if;
 if r.status not in ('pending','confirmed','change_requested','extension_requested') or (r.start_at<=now() and r.status<>'pending') then raise exception 'Booking cannot be cancelled'; end if;
 -- Never refund a fabricated/legacy unpaid reservation.
 if not exists(select 1 from public.wallet_transactions t where t.user_id=r.user_id and t.reference_id=r.id::text
   and t.feature_name='stayz' and t.activity_type='stayz_booking' and t.direction='debit' and t.status='completed')
 or (select coalesce(sum(case payment.direction when 'debit' then payment.amount else -payment.amount end),0) from public.wallet_transactions payment where payment.user_id=r.user_id and payment.reference_id=r.id::text and payment.feature_name='stayz' and payment.status='completed')<>r.total
 then raise exception 'Verified payment required'; end if;
 pct:=case when p_full or r.status='pending' then 100
   when coalesce((r.metadata->>'cxAllowed')::boolean,true)=false then 0
   when r.start_at>=now()+make_interval(hours=>coalesce((r.metadata->>'cxFree')::integer,48)) then 100
   else least(100,greatest(0,coalesce((r.metadata->>'cxLate')::numeric,0))) end;
 amount:=round(r.total*pct/100,2);
 if amount>0 then
   perform 1 from public.wallets where user_id=r.user_id for update;
   if not found then raise exception 'Wallet unavailable'; end if;
   update public.wallets set balance=balance+amount,updated_at=now() where user_id=r.user_id;
   insert into public.wallet_transactions(user_id,amount,direction,status,description,feature_name,activity_type,reference_id,metadata)
   values(r.user_id,amount,'credit','completed','Stayz refund','stayz','stayz_refund',r.id::text,jsonb_build_object('reason',p_reason));
 end if;
 update public.stayz_reservations set status='cancelled',updated_at=now(),metadata=coalesce(metadata,'{}')||
 jsonb_build_object('refund',jsonb_build_object('amount',amount,'status','paid','at',now()),'cancellationReason',p_reason)
 ||case when r.metadata#>>'{change,status}'='pending' then jsonb_build_object('change',(r.metadata->'change')||'{"status":"cancelled"}'::jsonb)else '{}'::jsonb end
 ||case when r.metadata#>>'{extension,status}'='pending' then jsonb_build_object('extension',(r.metadata->'extension')||'{"status":"cancelled"}'::jsonb)else '{}'::jsonb end where id=r.id;
 perform stayz_private.notify_booking(r.id,'Booking cancelled','Wallet refund: USD '||amount::text,false);
 perform stayz_private.notify_booking(r.id,'Booking cancelled',p_reason,true);
end $$;

create or replace function public.stayz_cancel_booking(p_id uuid)
returns jsonb language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'auth'; end if;
 if not exists(select 1 from public.stayz_reservations where id=p_id and user_id=auth.uid()) then raise exception 'Booking unavailable'; end if;
 perform stayz_private.refund(p_id,false,'Cancelled by guest');
 return public.stayz_booking(p_id);
end $$;

revoke all on function public.stayz_cancel_booking(uuid)from public,anon;
grant execute on function public.stayz_cancel_booking(uuid)to authenticated;

create function public.stayz_merchant_action(p_id uuid,p_action text)
returns void language plpgsql security definer set search_path='' as $$
declare r public.stayz_reservations%rowtype; b uuid;
begin
 if auth.uid() is null then raise exception 'auth'; end if;
 select l.business_id into b from public.stayz_reservations reservation join public.stayz_listings l on l.id=reservation.listing_id where reservation.id=p_id;
 if not coalesce(public.is_business_member(b),false) then raise exception 'Not authorized'; end if;
 select * into strict r from public.stayz_reservations where id=p_id for update;
 if (p_action='accept' and r.status='confirmed') or(p_action='decline' and r.status='cancelled')or(p_action='check_in' and r.metadata->>'checkedInAt' is not null)or(p_action='complete' and r.status='completed')then return;end if;
 if p_action='accept' and not exists(select 1 from public.businesses where id=b and verification='verified')then raise exception 'Business unavailable';end if;
 if p_action='accept' and r.status='pending' and r.start_at>now() then
   update public.stayz_reservations set status='confirmed',updated_at=now() where id=p_id;
 elsif p_action='decline' and r.status='pending' then
   perform stayz_private.refund(p_id,true,'Declined by property'); return;
 elsif p_action in ('request_available','request_unavailable') and r.status in ('pending','confirmed') and nullif(r.metadata->>'special','') is not null then
   update public.stayz_reservations set metadata=metadata||jsonb_build_object('specialStatus',case p_action when 'request_available' then 'available' else 'unavailable' end),updated_at=now() where id=p_id;
 elsif p_action='check_in' and r.status='confirmed' and now()>=r.start_at and now()<r.end_at then
   update public.stayz_reservations set metadata=metadata||jsonb_build_object('checkedInAt',now()),updated_at=now() where id=p_id;
 elsif p_action='complete' and r.status='confirmed' and now()>=r.end_at and r.metadata->>'checkedInAt' is not null then
   update public.stayz_reservations set status='completed',metadata=metadata||jsonb_build_object('completedAt',now()),updated_at=now() where id=p_id;
 else raise exception 'Action unavailable'; end if;
 perform stayz_private.notify_booking(p_id,case p_action when 'accept' then 'Booking accepted' when 'request_available' then 'Special request available' when 'request_unavailable' then 'Special request unavailable' when 'check_in' then 'Checked in' else 'Stay completed' end,
 case when p_action like 'request_%' then 'Special requests remain subject to availability.' else 'Open your booking for details.' end,false);
end $$;

create function public.stayz_merchant_bookings(p_business uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.is_business_member(p_business),false) then raise exception 'Not authorized'; end if;
 return(select coalesce(jsonb_agg(jsonb_build_object('id',r.id,'listingId',r.listing_id,'title',l.name,'start',r.start_at,'end',r.end_at,'guests',r.guests,'mode',r.mode,'status',r.status,'total',r.total,'currency',r.currency,'special',r.metadata->>'special','specialStatus',r.metadata->>'specialStatus','checkedInAt',r.metadata->>'checkedInAt','change',r.metadata->'change','extension',r.metadata->'extension','refund',r.metadata->'refund') order by r.created_at desc),'[]')
 from public.stayz_reservations r join public.stayz_listings l on l.id=r.listing_id where l.business_id=p_business);
end $$;

create function public.stayz_merchant_notices(p_business uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.is_business_member(p_business),false) then raise exception 'Not authorized'; end if;
 return(select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'body',body,'bookingId',booking_id,'read',read,'createdAt',created_at) order by created_at desc),'[]') from public.stayz_notices where business_id=p_business and user_id=auth.uid());
end $$;

create or replace function public.stayz_notices()
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'body',body,'bookingId',booking_id,'read',read,'createdAt',created_at) order by created_at desc),'[]') from public.stayz_notices where user_id=auth.uid() and business_id is null
$$;

-- No internal helper may be invoked directly by API roles.
revoke all on all functions in schema stayz_private from public,anon,authenticated;
revoke all on function public.stayz_prepare_quote(uuid,text,timestamptz,timestamptz,integer,text,boolean) from public,anon;
revoke all on function public.stayz_book_quote(uuid,text) from public,anon;
revoke all on function public.stayz_merchant_action(uuid,text) from public,anon;
revoke all on function public.stayz_merchant_bookings(uuid) from public,anon;
revoke all on function public.stayz_merchant_notices(uuid) from public,anon;
grant execute on function public.stayz_prepare_quote(uuid,text,timestamptz,timestamptz,integer,text,boolean),public.stayz_book_quote(uuid,text),public.stayz_merchant_action(uuid,text),public.stayz_merchant_bookings(uuid),public.stayz_merchant_notices(uuid) to authenticated;
notify pgrst,'reload schema';

create function stayz_private.booking_json(p_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',r.id,'listingId',r.listing_id,'title',l.name,'city',split_part(coalesce(l.location,''),',',1),
 'photo',l.photos->>0,'mode',case r.mode when 'day_use' then 'dayuse' else r.mode end,'start',r.start_at,'end',r.end_at,'guests',r.guests,
 'total',r.total,'currency',r.currency,'status',case r.status when 'cancelled' then 'Cancelled' when 'completed' then 'Completed'
 when 'pending' then 'Requested' else case when r.metadata->>'checkedInAt' is not null then 'Checked in' else 'Upcoming' end end,
 'doorCodeConfigured',nullif(r.metadata->>'doorCode','') is not null,'doorCode',case when r.status='confirmed' and now()>=r.start_at-interval '2 hours' and now()<r.end_at then r.metadata->>'doorCode' end,
 'cxAllowed',coalesce((r.metadata->>'cxAllowed')::boolean,true),'cxFree',coalesce((r.metadata->>'cxFree')::integer,48),
 'cxLate',coalesce((r.metadata->>'cxLate')::numeric,0),'extOn',false,'extPrice',null,'extension',r.metadata->'extension','change',r.metadata->'change',
 'reviewed',exists(select 1 from public.stayz_reviews rv where rv.reservation_id=r.id and rv.user_id=r.user_id),
 'breakfastAmount',0,'cleaning',r.cleaning_fee,'discount',r.discount,'paymentLabel',coalesce(r.metadata->>'paymentLabel','Wallet'),
 'deposit',0,'special',r.metadata->>'special','specialStatus',r.metadata->>'specialStatus','refund',r.metadata->'refund')
 from public.stayz_reservations r join public.stayz_listings l on l.id=r.listing_id where r.id=p_id
$$;
revoke all on function stayz_private.booking_json(uuid) from public,anon,authenticated;
create or replace function public.stayz_booking(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'auth'; end if;
 if not exists(select 1 from public.stayz_reservations where id=p_id and user_id=auth.uid()) then raise exception 'Booking unavailable'; end if;
 return stayz_private.booking_json(p_id);
end $$;
create or replace function public.stayz_my_bookings()
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'auth'; end if;
 return(select coalesce(jsonb_agg(stayz_private.booking_json(r.id) order by r.start_at desc),'[]') from public.stayz_reservations r where r.user_id=auth.uid());
end $$;
revoke all on function public.stayz_booking(uuid),public.stayz_my_bookings() from public,anon;
grant execute on function public.stayz_booking(uuid),public.stayz_my_bookings() to authenticated;

create function public.stayz_admin_dashboard(p_before timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','view') then raise exception 'Not authorized'; end if;
 select jsonb_build_object(
 'stats',jsonb_build_object('properties',(select count(*) from public.stayz_listings),'bookings',(select count(*) from public.stayz_reservations),'pending',(select count(*) from public.stayz_reservations where status='pending')),
 'properties',(select coalesce(jsonb_agg(to_jsonb(l)),'[]') from (select id,business_id,name,type,location,published,currency,overnight_price,updated_at from public.stayz_listings order by updated_at desc limit 200)l),
 'bookings',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from (select reservation.id,reservation.listing_id,l.business_id,l.name as title,reservation.start_at,reservation.end_at,reservation.status,reservation.mode,reservation.guests,reservation.total,reservation.currency,reservation.metadata->>'special' as special,reservation.metadata->>'specialStatus' as special_status,reservation.metadata->'refund' as refund,reservation.created_at
 from public.stayz_reservations reservation join public.stayz_listings l on l.id=reservation.listing_id where p_before is null or reservation.created_at<p_before order by reservation.created_at desc limit 50)r)) into result;
 return result;
end $$;
revoke all on function public.stayz_admin_dashboard(timestamptz) from public,anon;
grant execute on function public.stayz_admin_dashboard(timestamptz) to authenticated;

create or replace function public.stayz_mark_notices_read()
returns void language sql security invoker set search_path='' as $$
 update public.stayz_notices set read=true where user_id=auth.uid() and business_id is null
$$;

-- Raw reservation metadata must not bypass timed door-code release in the RPC.
revoke select on public.stayz_reservations from anon,authenticated;
grant select(id,listing_id,user_id,status,start_at,end_at,guests) on public.stayz_reservations to authenticated;
