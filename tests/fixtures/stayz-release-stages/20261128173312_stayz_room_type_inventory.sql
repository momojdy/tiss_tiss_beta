-- Room types share one listing lock across booking, amendments and inventory edits.
create function stayz_private.stock_available(p_listing uuid,p_room text,p_count integer,p_start timestamptz,p_end timestamptz,p_exclude uuid default null)
returns boolean language plpgsql stable security invoker set search_path='' as $$
declare l public.stayz_listings%rowtype; room jsonb; capacity integer; used integer;
begin
 select * into strict l from public.stayz_listings where id=p_listing;
 if p_count is null or p_count not between 1 and 20 or p_start is null or p_end is null or p_end<=p_start then return false;end if;
 if p_room is null then
  if l.type in ('Hotel','Hotel room','Resort','Hostel')then return false;end if;
  return p_count=1 and not exists(select 1 from public.stayz_reservations r where r.listing_id=p_listing and r.id is distinct from p_exclude and r.status in('pending','confirmed','change_requested','extension_requested')and r.start_at<p_end and r.end_at>p_start);
 end if;
 select value into room from jsonb_array_elements(coalesce(l.details->'roomTypes','[]'))where value->>'id'=p_room and(value->>'active')::boolean;
 if room is null then return false;end if;capacity:=(room->>'qty')::integer;
 if exists(select 1 from public.stayz_reservations r where r.listing_id=p_listing and r.id is distinct from p_exclude and r.status in('pending','confirmed','change_requested','extension_requested')and r.start_at<p_end and r.end_at>p_start and r.metadata->>'roomId'is null)then return false;end if;
 select coalesce(max(occupied),0)into used from(
  select(select coalesce(sum(coalesce((r.metadata->>'roomCount')::integer,1)),0)from public.stayz_reservations r where r.listing_id=p_listing and r.id is distinct from p_exclude and r.metadata->>'roomId'=p_room and r.status in('pending','confirmed','change_requested','extension_requested')and r.start_at<=point and r.end_at>point)occupied
  from(select p_start as point union select r.start_at from public.stayz_reservations r where r.listing_id=p_listing and r.id is distinct from p_exclude and r.metadata->>'roomId'=p_room and r.start_at>p_start and r.start_at<p_end)points
 )usage;
 return used+p_count<=capacity;
end $$;
revoke all on function stayz_private.stock_available(uuid,text,integer,timestamptz,timestamptz,uuid)from public,anon,authenticated;


create or replace function stayz_private.room_price(p_listing uuid,p_mode text,p_start timestamptz,p_end timestamptz,p_guests integer,p_room text,p_count integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare l public.stayz_listings%rowtype; units numeric; base numeric; cleaning numeric; tax numeric; total numeric; nights integer; zone text; room jsonb;
begin
 select * into l from public.stayz_listings where id=p_listing and published and exists(select 1 from public.businesses where id=business_id and verification='verified');
 if not found or l.business_id is null then raise exception 'Stay unavailable'; end if;
 if p_room is null then return stayz_private.price(p_listing,p_mode,p_start,p_end,p_guests);end if;
 select value into room from jsonb_array_elements(coalesce(l.details->'roomTypes','[]'))where value->>'id'=p_room and(value->>'active')::boolean;
 if room is null or p_count is null or p_count not between 1 and 20 or p_count>(room->>'qty')::integer then raise exception 'Room unavailable';end if;
 l.hourly_price:=(room->>'hourlyPrice')::numeric;l.day_price:=(room->>'dayPrice')::numeric;l.overnight_price:=(room->>'price')::numeric;l.extended_price:=(room->>'extendedPrice')::numeric;
 l.details:=l.details||jsonb_build_object('guests',(room->>'sleeps')::integer*p_count);

 if l.currency is distinct from 'USD' then raise exception 'Unsupported settlement currency'; end if;
 if p_mode is null or p_mode not in ('hourly','dayuse','overnight','extended') or p_start is null or p_end is null
   or p_start<now() or p_end<=p_start or p_end>p_start+interval '366 days'
   or p_guests is null or p_guests not between 1 and coalesce((l.details->>'guests')::integer,2) then raise exception 'Invalid stay'; end if;
 -- A listing is one exclusive bookable space; unsupported room options fail closed.
 zone:=coalesce(l.details->>'timezone','America/Port-au-Prince');
 nights:=greatest(1,(p_end at time zone zone)::date-(p_start at time zone zone)::date);
 if p_mode in ('overnight','extended') and (nights<coalesce((l.details->>'minNights')::integer,1) or nights>coalesce((l.details->>'maxNights')::integer,366)) then raise exception 'Stay length unavailable'; end if;
 if exists(select 1 from jsonb_array_elements_text(coalesce(l.details->'blocked','[]')) d where d::date>=(p_start at time zone zone)::date and d::date<case when p_mode in ('overnight','extended') then (p_end at time zone zone)::date else (p_start at time zone zone)::date+1 end) then raise exception 'Dates unavailable'; end if;
 if p_mode in ('overnight','extended') and (to_char(p_start at time zone zone,'HH24:MI')<>coalesce(l.details->>'checkin','15:00') or to_char(p_end at time zone zone,'HH24:MI')<>coalesce(l.details->>'checkout','11:00')) then raise exception 'Invalid check-in or check-out time'; end if;
 if p_mode='dayuse' and (to_char(p_start at time zone zone,'HH24:MI')<>'09:00' or to_char(p_end at time zone zone,'HH24:MI')<>'17:00' or (p_start at time zone zone)::date<>(p_end at time zone zone)::date) then raise exception 'Invalid day-use window'; end if;
 if p_mode='hourly' and (extract(epoch from(p_end-p_start))/3600 not in (1,2,3,6,8) or extract(minute from(p_start at time zone zone))<>0 or extract(second from(p_start at time zone zone))<>0 or (p_start at time zone zone)::time<'08:00'::time or (p_end at time zone zone)::time>'22:00'::time or (p_start at time zone zone)::date<>(p_end at time zone zone)::date) then raise exception 'Invalid hourly window'; end if;
 units:=case when p_mode='hourly' then ceil(extract(epoch from(p_end-p_start))/3600)
   when p_mode='extended' then ceil(nights/7.0)
   when p_mode='overnight' then nights else 1 end;
 if p_mode in ('hourly','dayuse') and p_end>p_start+interval '1 day' then raise exception 'Invalid stay duration'; end if;
 base:=round(p_count*(case p_mode when 'hourly' then l.hourly_price when 'dayuse' then l.day_price
   when 'extended' then l.extended_price else l.overnight_price end)*units,2);
 if base is null or base::text in ('NaN','Infinity','-Infinity') or base<=0 or coalesce(l.tax_percent,0) not between 0 and 100
   or coalesce(l.cleaning_fee_percent,0) not between 0 and 100 then raise exception 'Invalid price'; end if;
 cleaning:=case when l.details?'cleaning' then coalesce((l.details->>'cleaning')::numeric,0) else round(base*coalesce(l.cleaning_fee_percent,0)/100,2) end;
 if cleaning::text in ('NaN','Infinity','-Infinity') or cleaning<0 then raise exception 'Invalid cleaning fee'; end if;
 tax:=round((base+cleaning)*coalesce(l.tax_percent,0)/100,2); total:=base+cleaning+tax;
 return jsonb_build_object('base',base,'breakfast',0,'cleaning',cleaning,'discount',0,'total',total,'tax',tax,'deposit',0,'currency','USD','timeZone',zone,'roomId',p_room,'roomCount',p_count,'roomName',room->>'name',
   'lines',jsonb_build_array(jsonb_build_object('label','Stay','amount',base),jsonb_build_object('label','Cleaning fee','amount',cleaning),jsonb_build_object('label','Tax','amount',tax)));
end $$;
revoke all on function stayz_private.room_price(uuid,text,timestamptz,timestamptz,integer,text,integer)from public,anon,authenticated;

create or replace function public.stayz_book_quote(p_quote uuid,p_special text default '')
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
 if not stayz_private.stock_available(l.id,q.input->>'roomId',coalesce((q.input->>'roomCount')::integer,1),(q.input->>'start')::timestamptz,(q.input->>'end')::timestamptz)then return jsonb_build_object('ok',false,'reason','unavailable');end if;
 total:=(q.quote->>'total')::numeric;
 select w.balance into balance from public.wallets w where w.user_id=auth.uid() for update;
 if balance is null or balance<total then return jsonb_build_object('ok',false,'reason','insufficient_balance','needed',total-coalesce(balance,0)); end if;
 insert into public.stayz_reservations(listing_id,user_id,mode,start_at,end_at,guests,subtotal,tax,cleaning_fee,discount,total,currency,status,metadata)
 values(l.id,auth.uid(),case q.input->>'mode' when 'dayuse' then 'day_use' else q.input->>'mode' end,
 (q.input->>'start')::timestamptz,(q.input->>'end')::timestamptz,(q.input->>'guests')::integer,
 (q.quote->>'base')::numeric,(q.quote->>'tax')::numeric,(q.quote->>'cleaning')::numeric,coalesce((q.quote->>'discount')::numeric,0),total,'USD','pending',
 jsonb_build_object('source','Stayz','roomId',q.input->>'roomId','roomName',q.quote->>'roomName','roomCount',coalesce((q.input->>'roomCount')::integer,1),'quoteId',q.id,'special',special,'specialStatus',case when special is not null then 'pending' end,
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

create or replace function public.stayz_prepare_change(p_id uuid,p_start timestamptz,p_end timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.stayz_reservations%rowtype; l public.stayz_listings%rowtype; q jsonb; qid uuid;
begin
 select * into r from public.stayz_reservations where id=p_id and user_id=auth.uid();
 if auth.uid() is null or r.id is null or r.status<>'confirmed' or r.start_at<=now() or r.metadata#>>'{change,status}'='pending' or r.metadata#>>'{extension,status}'='pending' then raise exception 'Change unavailable'; end if;
 select * into strict l from public.stayz_listings where id=r.listing_id;
 q:=stayz_private.room_price(l.id,case r.mode when 'day_use' then 'dayuse' else r.mode end,p_start,p_end,r.guests,r.metadata->>'roomId',coalesce((r.metadata->>'roomCount')::integer,1));
 if not stayz_private.stock_available(l.id,r.metadata->>'roomId',coalesce((r.metadata->>'roomCount')::integer,1),p_start,p_end,r.id)then raise exception 'Dates unavailable';end if;
 q:=q||jsonb_build_object('difference',(q->>'total')::numeric-r.total);
 insert into public.stayz_checkout_quotes(user_id,listing_id,listing_version,input,quote)
 values(auth.uid(),l.id,l.updated_at,jsonb_build_object('kind','change','bookingId',r.id,'start',p_start,'end',p_end,'originalStart',r.start_at,'originalEnd',r.end_at,'originalTotal',r.total),q) returning id into qid;
 return q||jsonb_build_object('id',qid);
end $$;

create or replace function public.stayz_prepare_extension(p_id uuid,p_units integer)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.stayz_reservations%rowtype; l public.stayz_listings%rowtype; rate numeric; base numeric; tax numeric; q jsonb; qid uuid; zone text; new_end timestamptz; unit text;
begin
 select * into r from public.stayz_reservations where id=p_id and user_id=auth.uid();
 if auth.uid() is null or r.id is null or r.status<>'confirmed' or r.end_at<=now() or r.metadata#>>'{extension,status}'='pending' or r.metadata#>>'{change,status}'='pending' then raise exception 'Extension unavailable'; end if;
 if p_units is null or p_units<1 or p_units>(case when r.mode='hourly' then 8 else 30 end) or r.mode='day_use' then raise exception 'Invalid extension'; end if;
 select * into strict l from public.stayz_listings where id=r.listing_id and published and exists(select 1 from public.businesses where id=business_id and verification='verified');
 zone:=coalesce(l.details->>'timezone','America/Port-au-Prince');unit:=case when r.mode='hourly' then 'hour' else 'night' end;
 rate:=nullif(l.details->>case when r.mode='hourly' then 'hourlyExtensionPrice' else 'nightExtensionPrice' end,'')::numeric;
 if rate is null or rate<=0 or l.currency is distinct from 'USD' then raise exception 'Extension unavailable'; end if;
 new_end:=case when r.mode='hourly' then r.end_at+make_interval(hours=>p_units) else ((r.end_at at time zone zone)+make_interval(days=>p_units)) at time zone zone end;
 if new_end>r.start_at+interval '366 days' or(r.mode<>'hourly' and (new_end at time zone zone)::date-(r.start_at at time zone zone)::date>coalesce((l.details->>'maxNights')::integer,366))then raise exception 'Stay length unavailable';end if;
 if r.mode='hourly' and ((new_end at time zone zone)::time>'22:00'::time or (new_end at time zone zone)::date<>(r.start_at at time zone zone)::date) then raise exception 'Extension exceeds opening hours'; end if;
 if exists(select 1 from jsonb_array_elements_text(coalesce(l.details->'blocked','[]'))d where d::date>=(r.end_at at time zone zone)::date and d::date<(new_end at time zone zone)::date+case when r.mode='hourly' then 1 else 0 end) then raise exception 'Dates unavailable'; end if;
 if not stayz_private.stock_available(l.id,r.metadata->>'roomId',coalesce((r.metadata->>'roomCount')::integer,1),r.start_at,new_end,r.id)then raise exception 'Dates unavailable';end if;
 base:=round(rate*p_units*coalesce((r.metadata->>'roomCount')::integer,1),2);tax:=round(base*coalesce(l.tax_percent,0)/100,2);
 q:=jsonb_build_object('base',base,'tax',tax,'cleaning',0,'breakfast',0,'discount',0,'deposit',0,'total',base+tax,'currency','USD','units',p_units,'unit',unit,'newEnd',new_end,
 'lines',jsonb_build_array(jsonb_build_object('label','Extension','amount',base),jsonb_build_object('label','Tax','amount',tax)));
 insert into public.stayz_checkout_quotes(user_id,listing_id,listing_version,input,quote)
 values(auth.uid(),l.id,l.updated_at,jsonb_build_object('kind','extension','bookingId',r.id,'start',r.start_at,'end',new_end,'originalStart',r.start_at,'originalEnd',r.end_at,'originalTotal',r.total),q) returning id into qid;
 return q||jsonb_build_object('id',qid);
end $$;

create or replace function public.stayz_decide_adjustment(p_id uuid,p_kind text,p_approve boolean)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.stayz_reservations%rowtype; q public.stayz_checkout_quotes%rowtype; l public.stayz_listings%rowtype; qid uuid; delta numeric; balance numeric; v_new_start timestamptz; v_new_end timestamptz; status text;
begin
 if auth.uid() is null or p_kind is null or p_kind not in ('change','extension') or p_approve is null then raise exception 'Not authorized'; end if;
 select * into r from public.stayz_reservations where id=p_id;
 select * into l from public.stayz_listings where id=r.listing_id;
 if r.id is null or not coalesce(public.is_business_member(l.business_id),false) then raise exception 'Not authorized'; end if;
 qid:=nullif(r.metadata#>>array[p_kind,'quoteId'],'')::uuid;
 select * into q from public.stayz_checkout_quotes where id=qid for update;
 if not found or q.reservation_id is distinct from r.id or q.input->>'kind' is distinct from p_kind then raise exception 'Request unavailable'; end if;
 select * into l from public.stayz_listings where id=r.listing_id for update;
 select * into r from public.stayz_reservations where id=p_id for update;
 if r.metadata#>>array[p_kind,'quoteId'] is distinct from q.id::text then raise exception 'Request replaced'; end if;
 status:=r.metadata#>>array[p_kind,'status'];
 if status=(case when p_approve then 'approved' else 'declined' end) then return jsonb_build_object('ok',true); end if;
 if status is distinct from 'pending' or r.status<>'confirmed' then raise exception 'Request unavailable'; end if;
 if not p_approve then
   update public.stayz_reservations set metadata=jsonb_set(metadata,array[p_kind,'status'],'"declined"'),updated_at=now() where id=r.id;
   perform stayz_private.notify_booking(r.id,'Request declined','Your original booking is unchanged.',false);return jsonb_build_object('ok',true);
 end if;
 if r.start_at is distinct from(q.input->>'originalStart')::timestamptz or r.end_at is distinct from(q.input->>'originalEnd')::timestamptz or r.total is distinct from(q.input->>'originalTotal')::numeric or l.updated_at is distinct from q.listing_version
 then raise exception 'A new quote is required'; end if;
 perform 1 from public.businesses where id=l.business_id and verification='verified' for share;
 if not found then raise exception 'Business unavailable';end if;
 v_new_start:=(q.input->>'start')::timestamptz;v_new_end:=(q.input->>'end')::timestamptz;
 if (p_kind='change' and (r.start_at<=now() or v_new_start<=now())) or(p_kind='extension' and r.end_at<=now()) then raise exception 'Request expired'; end if;
 if not stayz_private.stock_available(l.id,r.metadata->>'roomId',coalesce((r.metadata->>'roomCount')::integer,1),v_new_start,v_new_end,r.id)then raise exception 'Dates unavailable';end if;
 if not exists(select 1 from public.wallet_transactions payment where payment.user_id=r.user_id and payment.reference_id=r.id::text and payment.feature_name='stayz' and payment.activity_type='stayz_booking' and payment.direction='debit' and payment.status='completed')
 or (select coalesce(sum(case payment.direction when 'debit' then payment.amount else -payment.amount end),0) from public.wallet_transactions payment where payment.user_id=r.user_id and payment.reference_id=r.id::text and payment.feature_name='stayz' and payment.status='completed')<>r.total then raise exception 'Verified payment required'; end if;
 delta:=case p_kind when 'change' then (q.quote->>'total')::numeric-r.total else(q.quote->>'total')::numeric end;
 select w.balance into balance from public.wallets w where user_id=r.user_id for update;
 if balance is null then raise exception 'Wallet unavailable'; end if;
 if delta>balance then
   if not coalesce((q.quote->>'fundsNoticeSent')::boolean,false) then
     perform stayz_private.notify_booking(r.id,'Wallet top-up needed','Add USD '||(delta-balance)::text||' for the property to approve your request.',false);
     update public.stayz_checkout_quotes set quote=quote||'{"fundsNoticeSent":true}'::jsonb where id=q.id;
   end if;
   return jsonb_build_object('ok',false,'reason','insufficient_balance');
 end if;
 if delta<>0 then
   update public.wallets set balance=wallets.balance-delta,updated_at=now() where user_id=r.user_id;
   insert into public.wallet_transactions(user_id,amount,direction,status,description,feature_name,activity_type,reference_id,metadata)
   values(r.user_id,abs(delta),case when delta>0 then 'debit' else 'credit' end,'completed','Stayz '||p_kind,'stayz','stayz_'||p_kind,r.id::text,jsonb_build_object('quote_id',q.id));
 end if;
 update public.stayz_reservations set start_at=v_new_start,end_at=v_new_end,
 subtotal=case p_kind when 'change' then(q.quote->>'base')::numeric else subtotal+(q.quote->>'base')::numeric end,
 tax=case p_kind when 'change' then(q.quote->>'tax')::numeric else tax+(q.quote->>'tax')::numeric end,
 cleaning_fee=case p_kind when 'change' then(q.quote->>'cleaning')::numeric else cleaning_fee end,
 discount=case p_kind when 'change' then 0 else discount end,
 total=total+delta,metadata=jsonb_set(metadata,array[p_kind,'status'],'"approved"'),updated_at=now() where id=r.id;
 perform stayz_private.notify_booking(r.id,'Request approved',case when delta>0 then 'Charged USD '||delta::text when delta<0 then 'Returned USD '||abs(delta)::text else 'No wallet charge.' end,false);
 return jsonb_build_object('ok',true);
end $$;

create or replace view public.stayz_listings_view with(security_invoker=true) as
select l.id,l.business_id,l.name as title,l.description,l.photos,coalesce(l.published,false) as published,
 coalesce((select avg(r.rating) from public.stayz_reviews r where r.listing_id=l.id),0)::numeric as rating,
 (select count(*)::integer from public.stayz_reviews r where r.listing_id=l.id) as review_count,
 0::integer as stays,null::text as promo,coalesce(l.overnight_price,0)::numeric as price,
 jsonb_build_object('ptype',case l.type when 'Hotel room' then 'Hotel' else l.type end,'address',coalesce(l.details->>'address',l.location),'city',coalesce(l.details->>'city',split_part(l.location,',',1)), 'country',coalesce(l.details->>'country','Haiti'),
 'lat',l.latitude,'lng',l.longitude,'timeZone',coalesce(l.details->>'timezone','America/Port-au-Prince'),'photoCats','[]'::jsonb,
 'modes',to_jsonb(array_remove(array[case when l.hourly_price>0 then 'Hourly' end,case when l.day_price>0 then 'Day use' end,case when l.overnight_price>0 then 'Overnight' end,case when l.extended_price>0 then 'Extended' end],null)),
 'guests',coalesce((l.details->>'guests')::integer,2),'bedrooms',coalesce((l.details->>'bedrooms')::integer,1),'baths',coalesce((l.details->>'baths')::numeric,1),'amenities',coalesce(l.amenities,'[]'), 'rooms',coalesce((select jsonb_agg(value)from jsonb_array_elements(coalesce(l.details->'roomTypes','[]'))where(value->>'active')::boolean),'[]'::jsonb),
 'hourly',case when l.hourly_price>0 then (select jsonb_agg(jsonb_build_object('hours',h,'price',l.hourly_price*h)) from unnest(array[1,2,3,6,8])h) else '[]'::jsonb end,
 'hrFrom','08:00','hrUntil','22:00','dayUse',case when l.day_price>0 then jsonb_build_array(jsonb_build_object('from','09:00','until','17:00','price',l.day_price)) else '[]'::jsonb end,
 'price',coalesce(l.overnight_price,0),'weekend',null,'weekly',null,'monthly',null,'minNights',coalesce((l.details->>'minNights')::integer,1),'maxNights',nullif(l.details->>'maxNights','')::integer,'breakfast',null,'deposit',null,
 'cxAllowed',true,'cxFree',48,'cxLate',0,'extOn',(coalesce((l.details->>'hourlyExtensionPrice')::numeric,0)>0 or coalesce((l.details->>'nightExtensionPrice')::numeric,0)>0),'extPrice',null,'checkin',coalesce(l.details->>'checkin','15:00'),'checkout',coalesce(l.details->>'checkout','11:00'),'rules',coalesce(l.details->'rules',l.rules),'instant',false,'taxPercent',l.tax_percent,'cleaningFlat',nullif(l.details->>'cleaning','')::numeric,'cleaningPercent',l.cleaning_fee_percent,'extendedWeekly',l.extended_price) as attributes
from public.stayz_listings l where l.published=true and public.stayz_listing_is_bookable(l.id);

alter function public.stayz_save_property(uuid,uuid,jsonb,boolean)rename to stayz_save_property_base;
revoke all on function public.stayz_save_property_base(uuid,uuid,jsonb,boolean)from public,anon,authenticated;
create function public.stayz_save_property(p_id uuid,p_business uuid,p_fields jsonb,p_submit boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$declare existing jsonb;lid uuid;begin
 if p_id is not null then select details->'roomTypes'into existing from public.stayz_listings where id=p_id for update;end if;
 if p_fields->>'ptype'='Hotel'then p_fields:=p_fields||'{"ptype":"Hotel room"}'::jsonb;end if;
 lid:=public.stayz_save_property_base(p_id,p_business,p_fields,p_submit);
 if existing is not null then update public.stayz_listings set details=details||jsonb_build_object('roomTypes',existing)where id=lid;end if;return lid;
end $$;
revoke all on function public.stayz_save_property(uuid,uuid,jsonb,boolean)from public,anon;
grant execute on function public.stayz_save_property(uuid,uuid,jsonb,boolean)to authenticated;


create function public.stayz_room_types(p_listing uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$declare l public.stayz_listings%rowtype;begin
 select * into strict l from public.stayz_listings where id=p_listing;
 if auth.uid()is null or not(coalesce(public.is_business_member(l.business_id),false)or public.wantiss_has_permission('ecosystem','view'))then raise exception 'Not authorized';end if;
 return coalesce(l.details->'roomTypes','[]');end $$;
create function public.stayz_save_room_type(p_listing uuid,p_room jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare l public.stayz_listings%rowtype;rid text:=coalesce(nullif(p_room->>'id',''),gen_random_uuid()::text);item jsonb;rooms jsonb;key text;amount numeric;occupied integer;begin
 select * into strict l from public.stayz_listings where id=p_listing for update;
 if auth.uid()is null or not(exists(select 1 from public.business_members where business_id=l.business_id and user_id=auth.uid()and role in('owner','admin'))or public.wantiss_has_permission('ecosystem','edit'))then raise exception 'Not authorized';end if;
 if exists(select 1 from public.businesses where id=l.business_id and verification='restricted')then raise exception 'Business restricted';end if;
 if p_room is null or jsonb_typeof(p_room)<>'object'or length(p_room::text)>4000 or length(trim(coalesce(p_room->>'name','')))not between 1 and 100 or coalesce((p_room->>'qty')::integer,0) not between 1 and 1000 or coalesce((p_room->>'sleeps')::integer,0) not between 1 and 50 or p_room->>'active'is null then raise exception 'Invalid room';end if;
 perform rid::uuid;
 if p_room->>'id'is not null and not exists(select 1 from jsonb_array_elements(coalesce(l.details->'roomTypes','[]'))where value->>'id'=rid)then raise exception 'Room unavailable';end if;
 item:=jsonb_build_object('id',rid,'name',trim(p_room->>'name'),'qty',(p_room->>'qty')::integer,'sleeps',(p_room->>'sleeps')::integer,'active',(p_room->>'active')::boolean,'photos','[]'::jsonb);
 foreach key in array array['price','hourlyPrice','dayPrice','extendedPrice']loop
  amount:=coalesce(nullif(p_room->>key,'')::numeric,0);
  if amount::text in('NaN','Infinity','-Infinity')or amount<0 or amount>1000000 or(key='price'and amount<=0)then raise exception 'Invalid room price';end if;
  item:=item||jsonb_build_object(key,amount);
 end loop;
 if exists(select 1 from public.stayz_reservations r where r.listing_id=l.id and r.metadata->>'roomId'=rid and r.status in('pending','confirmed','change_requested','extension_requested')and r.end_at>now()and(not(item->>'active')::boolean or r.guests>(item->>'sleeps')::integer*coalesce((r.metadata->>'roomCount')::integer,1)))then raise exception 'Room conflicts with an existing booking';end if;
 select coalesce(max(n),0)into occupied from(select(select sum(coalesce((r.metadata->>'roomCount')::integer,1))from public.stayz_reservations r where r.listing_id=l.id and r.metadata->>'roomId'=rid and r.status in('pending','confirmed','change_requested','extension_requested')and r.start_at<=point and r.end_at>point)n from(select greatest(now(),r.start_at)point from public.stayz_reservations r where r.listing_id=l.id and r.metadata->>'roomId'=rid and r.end_at>now())points)usage;
 if occupied>(item->>'qty')::integer then raise exception 'Quantity conflicts with an existing booking';end if;
 select coalesce(jsonb_agg(value),'[]')into rooms from jsonb_array_elements(coalesce(l.details->'roomTypes','[]'))where value->>'id'<>rid;
 if jsonb_array_length(rooms)>=100 then raise exception 'Too many room types';end if;
 rooms:=rooms||jsonb_build_array(item);
 update public.stayz_listings set details=details||jsonb_build_object('roomTypes',rooms),published=false,moderation_status='draft',updated_at=now()where id=l.id;
 insert into public.stayz_operations_audit(actor,action,record_id,details)values(auth.uid(),'room_type_saved',l.id,item);
 insert into public.stayz_notices(user_id,business_id,title,body)select user_id,l.business_id,'Room inventory updated',l.name||' room types were updated. Submit the property for approval.'from public.business_members where business_id=l.business_id;
 return rooms;end $$;
revoke all on function public.stayz_room_types(uuid),public.stayz_save_room_type(uuid,jsonb)from public,anon;
grant execute on function public.stayz_room_types(uuid),public.stayz_save_room_type(uuid,jsonb)to authenticated;

create function stayz_private.require_hotel_rooms()
returns trigger language plpgsql security invoker set search_path='' as $$begin
 if new.published and new.type in('Hotel','Hotel room','Resort','Hostel')and not exists(select 1 from jsonb_array_elements(coalesce(new.details->'roomTypes','[]'))where(value->>'active')::boolean and(value->>'qty')::integer>0)then raise exception 'Add room types before publishing';end if;
 return new;end $$;
revoke all on function stayz_private.require_hotel_rooms()from public,anon,authenticated;
create trigger stayz_hotel_room_publication before insert or update on public.stayz_listings for each row execute function stayz_private.require_hotel_rooms();

create function public.stayz_prepare_room_quote(p_listing uuid,p_mode text,p_start timestamptz,p_end timestamptz,p_guests integer,p_room text,p_rooms integer,p_promo text default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare l public.stayz_listings%rowtype;result jsonb;qid uuid;p public.stayz_promotions%rowtype;discount numeric;tax numeric;begin
 if auth.uid()is null then raise exception 'auth';end if;
 select * into strict l from public.stayz_listings where id=p_listing for share;
 if p_room is null then
  if l.type in('Hotel','Hotel room','Resort','Hostel')or p_rooms is distinct from 1 then raise exception 'Select a room type';end if;
  return public.stayz_prepare_quote(p_listing,p_mode,p_start,p_end,p_guests,null,false,p_promo);
 end if;
 result:=stayz_private.room_price(p_listing,p_mode,p_start,p_end,p_guests,p_room,p_rooms);
 if not stayz_private.stock_available(l.id,p_room,p_rooms,p_start,p_end)then raise exception 'Rooms unavailable';end if;
 if nullif(trim(p_promo),'')is not null then
  select * into p from public.stayz_promotions where code=upper(trim(p_promo))and active and now()>=starts_at and now()<ends_at and(listing_id is null or listing_id=p_listing);
  if not found or exists(select 1 from public.stayz_promo_redemptions where promo_id=p.id and user_id=auth.uid())or(select count(*)from public.stayz_promo_redemptions where promo_id=p.id)>=p.max_uses then raise exception 'Promotion unavailable';end if;
  discount:=round((result->>'base')::numeric*p.percent/100,2);tax:=round(((result->>'base')::numeric-discount+(result->>'cleaning')::numeric)*l.tax_percent/100,2);
  result:=result||jsonb_build_object('discount',discount,'tax',tax,'total',(result->>'base')::numeric-discount+(result->>'cleaning')::numeric+tax,'promoCode',p.code);
 end if;
 if(result->>'total')::numeric<=0 then raise exception 'Invalid payable amount';end if;
 result:=result||jsonb_build_object('lines',jsonb_build_array(jsonb_build_object('label',p_rooms||' × '||(result->>'roomName'),'amount',result->'base'),jsonb_build_object('label','Promotion','amount',-coalesce(discount,0),'negative',true),jsonb_build_object('label','Cleaning fee','amount',result->'cleaning'),jsonb_build_object('label','Tax','amount',result->'tax')));
 insert into public.stayz_checkout_quotes(user_id,listing_id,listing_version,input,quote)values(auth.uid(),l.id,l.updated_at,jsonb_build_object('mode',p_mode,'start',p_start,'end',p_end,'guests',p_guests,'roomId',p_room,'roomCount',p_rooms)||case when p.id is null then '{}'else jsonb_build_object('promoId',p.id,'promoVersion',p.updated_at)end,result)returning id into qid;
 return result||jsonb_build_object('id',qid,'expiresAt',now()+interval '15 minutes');end $$;
revoke all on function public.stayz_prepare_room_quote(uuid,text,timestamptz,timestamptz,integer,text,integer,text)from public,anon;
grant execute on function public.stayz_prepare_room_quote(uuid,text,timestamptz,timestamptz,integer,text,integer,text)to authenticated;

create or replace function public.stayz_unavailable_dates(p_listing uuid,p_mode text)
returns text[] language plpgsql stable security definer set search_path='' as $$
declare l public.stayz_listings%rowtype; zone text;
begin
 if auth.uid() is null then raise exception 'auth'; end if;
 select * into l from public.stayz_listings where id=p_listing and published and exists(select 1 from public.businesses where id=business_id and verification='verified');
 if not found then raise exception 'Property unavailable'; end if;
 zone:=coalesce(l.details->>'timezone','America/Port-au-Prince');
 return(select coalesce(array_agg(distinct blocked order by blocked),'{}') from (
   select jsonb_array_elements_text(coalesce(l.details->'blocked','[]')) as blocked
   union
   select d::date::text from public.stayz_reservations r
   cross join lateral generate_series((r.start_at at time zone zone)::date::timestamp,(r.end_at at time zone zone)::date::timestamp,interval '1 day')d
   where jsonb_array_length(coalesce(l.details->'roomTypes','[]'))=0 and r.listing_id=p_listing and r.status in ('pending','confirmed','change_requested','extension_requested')
   and p_mode in ('overnight','extended')
   and r.start_at<(((d::date+1)::text||' '||coalesce(l.details->>'checkout','11:00'))::timestamp at time zone zone)
   and r.end_at>((d::date::text||' '||coalesce(l.details->>'checkin','15:00'))::timestamp at time zone zone)
 )dates);
end $$;

create or replace function public.stayz_busy_hours(p_listing uuid,p_date date)
returns text[] language plpgsql stable security definer set search_path='' as $$
declare l public.stayz_listings%rowtype; zone text;
begin
 if auth.uid() is null then raise exception 'auth'; end if;
 select * into l from public.stayz_listings where id=p_listing and published and exists(select 1 from public.businesses where id=business_id and verification='verified');
 if not found then raise exception 'Property unavailable'; end if;
 zone:=coalesce(l.details->>'timezone','America/Port-au-Prince');
 return(select coalesce(array_agg(distinct to_char(t at time zone zone,'HH24:MI')),'{}')
 from generate_series(p_date::timestamp at time zone zone,((p_date+1)::timestamp at time zone zone)-interval '1 hour',interval '1 hour')t
 where exists(select 1 from public.stayz_reservations r where jsonb_array_length(coalesce(l.details->'roomTypes','[]'))=0 and r.listing_id=p_listing and r.status in ('pending','confirmed','change_requested','extension_requested') and r.start_at<t+interval '1 hour' and r.end_at>t)
 or coalesce(l.details->'blocked','[]')?p_date::text);
end $$;

create or replace function public.stayz_unavailable_listings(p_mode text,p_start date,p_end date)
returns uuid[] language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'auth'; end if;
 return(select coalesce(array_agg(distinct l.id),'{}') from public.stayz_listings l
 where l.published and (
 exists(select 1 from jsonb_array_elements_text(coalesce(l.details->'blocked','[]'))d where d::date>=p_start and d::date<case when p_mode in ('overnight','extended') then p_end else p_start+1 end)
 or (jsonb_array_length(coalesce(l.details->'roomTypes','[]'))=0 and p_mode<>'hourly' and exists(select 1 from public.stayz_reservations r where r.listing_id=l.id and r.status in ('pending','confirmed','change_requested','extension_requested')
 and r.start_at<(((case when p_mode='dayuse' then p_start else p_end end)::text||' '||case when p_mode='dayuse' then '17:00' else coalesce(l.details->>'checkout','11:00') end)::timestamp at time zone coalesce(l.details->>'timezone','America/Port-au-Prince'))
 and r.end_at>((p_start::text||' '||case when p_mode='dayuse' then '09:00' else coalesce(l.details->>'checkin','15:00') end)::timestamp at time zone coalesce(l.details->>'timezone','America/Port-au-Prince'))))
 ));
end $$;

alter function stayz_private.booking_json(uuid)rename to booking_json_before_rooms;
create function stayz_private.booking_json(p_id uuid)returns jsonb language sql stable security invoker set search_path='' as $$
 select stayz_private.booking_json_before_rooms(p_id)||jsonb_build_object('roomId',metadata->>'roomId','roomName',metadata->>'roomName','roomCount',coalesce((metadata->>'roomCount')::integer,1),'title',concat_ws(' · ',stayz_private.booking_json_before_rooms(p_id)->>'title',case when metadata->>'roomId'is not null then(metadata->>'roomCount')||' × '||(metadata->>'roomName')end))from public.stayz_reservations where id=p_id
$$;
revoke all on function stayz_private.booking_json(uuid),stayz_private.booking_json_before_rooms(uuid)from public,anon,authenticated;
notify pgrst,'reload schema';

-- A room snapshot must be visible on all operational booking surfaces.
create or replace function stayz_private.merchant_booking_json(p_booking public.stayz_reservations,p_title text)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',(p_booking).id,'listingId',(p_booking).listing_id,'title',concat_ws(' · ',p_title,case when(p_booking).metadata->>'roomId'is not null then((p_booking).metadata->>'roomCount')||' × '||((p_booking).metadata->>'roomName')end),'start',(p_booking).start_at,'end',(p_booking).end_at,
 'guests',(p_booking).guests,'mode',(p_booking).mode,'status',(p_booking).status,'total',(p_booking).total,'currency',(p_booking).currency,
 'roomId',(p_booking).metadata->>'roomId','roomName',(p_booking).metadata->>'roomName','roomCount',(p_booking).metadata->'roomCount',
 'special',(p_booking).metadata->>'special','specialStatus',(p_booking).metadata->>'specialStatus','checkedInAt',(p_booking).metadata->>'checkedInAt',
 'change',(p_booking).metadata->'change','extension',(p_booking).metadata->'extension','refund',(p_booking).metadata->'refund','created_at',(p_booking).created_at)
$$;
create index stayz_room_occupancy on public.stayz_reservations(listing_id,(metadata->>'roomId'),start_at,end_at)where status in('pending','confirmed','change_requested','extension_requested');

create or replace function public.stayz_admin_booking_page(p_before timestamptz,p_cursor uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','view') then raise exception 'Not authorized'; end if;
 if (p_before is null)<>(p_cursor is null) then raise exception 'Invalid cursor'; end if;
 return(select coalesce(jsonb_agg(to_jsonb(page)order by page.created_at desc,page.id desc),'[]')from(
  select r.id,r.listing_id,l.business_id,concat_ws(' · ',l.name,case when r.metadata->>'roomId'is not null then(r.metadata->>'roomCount')||' × '||(r.metadata->>'roomName')end)as title,r.start_at,r.end_at,r.status,r.mode,r.guests,r.total,r.currency,
   r.metadata->>'special' as special,r.metadata->>'specialStatus' as special_status,r.metadata->'refund' as refund,
   r.metadata->'change' as change,r.metadata->'extension' as extension,r.created_at
  from public.stayz_reservations r join public.stayz_listings l on l.id=r.listing_id
  where p_before is null or (r.created_at,r.id)<(p_before,p_cursor)
  order by r.created_at desc,r.id desc limit 51
 )page);
end $$;

create function stayz_private.room_listing_defaults()
returns trigger language plpgsql security invoker set search_path='' as $$begin
 if jsonb_array_length(coalesce(new.details->'roomTypes','[]'))>0 then
  select coalesce(min((room->>'price')::numeric)filter(where(room->>'price')::numeric>0),0),coalesce(min((room->>'hourlyPrice')::numeric)filter(where(room->>'hourlyPrice')::numeric>0),0),coalesce(min((room->>'dayPrice')::numeric)filter(where(room->>'dayPrice')::numeric>0),0),coalesce(min((room->>'extendedPrice')::numeric)filter(where(room->>'extendedPrice')::numeric>0),0)
   into new.overnight_price,new.hourly_price,new.day_price,new.extended_price from jsonb_array_elements(new.details->'roomTypes')room where(room->>'active')::boolean;
  new.details:=new.details||jsonb_build_object('guests',(select least(50,coalesce(max((room->>'sleeps')::integer*least((room->>'qty')::integer,20)),1))from jsonb_array_elements(new.details->'roomTypes')room where(room->>'active')::boolean));
 end if;return new;end $$;
revoke all on function stayz_private.room_listing_defaults()from public,anon,authenticated;
create trigger stayz_room_defaults before insert or update on public.stayz_listings for each row execute function stayz_private.room_listing_defaults();

-- Owner confirmed these six original seed listings and their unpaid requests are placeholders.
-- Preserve records for audit; never refund or alter a record with any payment evidence.
update public.stayz_reservations r set status='cancelled',metadata=metadata||'{"retiredPlaceholder":true}'::jsonb,updated_at=now()
where r.status='pending'and r.listing_id in(select id from public.stayz_listings where business_id is null and id in('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000006'))
and not exists(select 1 from public.wallet_transactions t where t.reference_id=r.id::text);
update public.stayz_listings set published=false,moderation_status='paused',details=details||'{"retiredPlaceholder":true}'::jsonb,updated_at=now()
where business_id is null and id in('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002','00000000-0000-4000-8000-000000000003','00000000-0000-4000-8000-000000000004','00000000-0000-4000-8000-000000000005','00000000-0000-4000-8000-000000000006');
notify pgrst,'reload schema';
