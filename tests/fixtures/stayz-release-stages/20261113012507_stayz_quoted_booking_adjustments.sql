-- Date changes and extensions use accepted server quotes; money moves only on approval.
create function public.stayz_prepare_change(p_id uuid,p_start timestamptz,p_end timestamptz)
returns jsonb language plpgsql security definer set search_path='' as $$
declare r public.stayz_reservations%rowtype; l public.stayz_listings%rowtype; q jsonb; qid uuid;
begin
 select * into r from public.stayz_reservations where id=p_id and user_id=auth.uid();
 if auth.uid() is null or r.id is null or r.status<>'confirmed' or r.start_at<=now() or r.metadata#>>'{change,status}'='pending' or r.metadata#>>'{extension,status}'='pending' then raise exception 'Change unavailable'; end if;
 select * into strict l from public.stayz_listings where id=r.listing_id;
 q:=stayz_private.price(l.id,case r.mode when 'day_use' then 'dayuse' else r.mode end,p_start,p_end,r.guests);
 if exists(select 1 from public.stayz_reservations other where other.listing_id=l.id and other.id<>r.id and other.status in ('pending','confirmed','change_requested','extension_requested') and other.start_at<p_end and other.end_at>p_start) then raise exception 'Dates unavailable'; end if;
 q:=q||jsonb_build_object('difference',(q->>'total')::numeric-r.total);
 insert into public.stayz_checkout_quotes(user_id,listing_id,listing_version,input,quote)
 values(auth.uid(),l.id,l.updated_at,jsonb_build_object('kind','change','bookingId',r.id,'start',p_start,'end',p_end,'originalStart',r.start_at,'originalEnd',r.end_at,'originalTotal',r.total),q) returning id into qid;
 return q||jsonb_build_object('id',qid);
end $$;

create function public.stayz_prepare_extension(p_id uuid,p_units integer)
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
 if exists(select 1 from public.stayz_reservations other where other.id<>r.id and other.listing_id=l.id and other.status in ('pending','confirmed','change_requested','extension_requested') and other.start_at<new_end and other.end_at>r.end_at) then raise exception 'Dates unavailable'; end if;
 base:=round(rate*p_units,2);tax:=round(base*coalesce(l.tax_percent,0)/100,2);
 q:=jsonb_build_object('base',base,'tax',tax,'cleaning',0,'breakfast',0,'discount',0,'deposit',0,'total',base+tax,'currency','USD','units',p_units,'unit',unit,'newEnd',new_end,
 'lines',jsonb_build_array(jsonb_build_object('label','Extension','amount',base),jsonb_build_object('label','Tax','amount',tax)));
 insert into public.stayz_checkout_quotes(user_id,listing_id,listing_version,input,quote)
 values(auth.uid(),l.id,l.updated_at,jsonb_build_object('kind','extension','bookingId',r.id,'start',r.start_at,'end',new_end,'originalStart',r.start_at,'originalEnd',r.end_at,'originalTotal',r.total),q) returning id into qid;
 return q||jsonb_build_object('id',qid);
end $$;

create function stayz_private.request_adjustment(p_id uuid,p_quote uuid,p_kind text)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare r public.stayz_reservations%rowtype; q public.stayz_checkout_quotes%rowtype; change jsonb;
begin
 if auth.uid() is null then raise exception 'auth'; end if;
 select * into q from public.stayz_checkout_quotes where id=p_quote and user_id=auth.uid() for update;
 if not found or q.input->>'kind' is distinct from p_kind or q.input->>'bookingId' is distinct from p_id::text then raise exception 'Invalid quote'; end if;
 select * into r from public.stayz_reservations where id=p_id and user_id=auth.uid() for update;
 if r.id is null then raise exception 'Booking unavailable'; end if;
 if r.metadata#>>array[p_kind,'quoteId']=q.id::text then return stayz_private.booking_json(r.id); end if;
 if q.reservation_id is not null or q.expires_at<=now() or r.status<>'confirmed' or r.start_at is distinct from(q.input->>'originalStart')::timestamptz or r.end_at is distinct from(q.input->>'originalEnd')::timestamptz or r.total is distinct from(q.input->>'originalTotal')::numeric
   or r.metadata#>>'{change,status}'='pending' or r.metadata#>>'{extension,status}'='pending' then raise exception 'Quote expired or booking changed'; end if;
 if (p_kind='change' and r.start_at<=now()) or (p_kind='extension' and r.end_at<=now()) then raise exception 'Request unavailable'; end if;
 change:=case p_kind when 'change' then jsonb_build_object('status','pending','quoteId',q.id,'start',q.input->'start','end',q.input->'end','diff',q.quote->'difference')
 else jsonb_build_object('status','pending','quoteId',q.id,'units',q.quote->'units','unit',q.quote->'unit','price',q.quote->'total','end',q.input->'end') end;
 update public.stayz_reservations set metadata=coalesce(metadata,'{}')||jsonb_build_object(p_kind,change),updated_at=now() where id=r.id;
 update public.stayz_checkout_quotes set reservation_id=r.id where id=q.id;
 perform stayz_private.notify_booking(r.id,case p_kind when 'change' then 'Date change requested' else 'Extension requested' end,'Review the accepted quote and availability.',true);
 perform stayz_private.notify_booking(r.id,'Request sent','No additional charge until the property approves.',false);
 return stayz_private.booking_json(r.id);
end $$;
create function public.stayz_request_change(p_id uuid,p_quote uuid)
returns jsonb language plpgsql security definer set search_path='' as $$begin return stayz_private.request_adjustment(p_id,p_quote,'change');end $$;
create function public.stayz_request_extension(p_id uuid,p_quote uuid)
returns jsonb language plpgsql security definer set search_path='' as $$begin return stayz_private.request_adjustment(p_id,p_quote,'extension');end $$;

create function public.stayz_decide_adjustment(p_id uuid,p_kind text,p_approve boolean)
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
 if exists(select 1 from public.stayz_reservations other where other.id<>r.id and other.listing_id=l.id and other.status in ('pending','confirmed','change_requested','extension_requested') and other.start_at<v_new_end and other.end_at>v_new_start) then raise exception 'Dates unavailable'; end if;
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

-- Legacy endpoints cannot accept client-calculated amounts.
create or replace function public.stayz_request_change(p_id uuid,p_start timestamptz,p_end timestamptz,p_diff numeric)
returns jsonb language plpgsql security invoker set search_path='' as $$begin raise exception 'An accepted quote is required';end $$;
create or replace function public.stayz_request_extension(p_id uuid,p_units integer,p_price numeric,p_method text)
returns jsonb language plpgsql security invoker set search_path='' as $$begin raise exception 'An accepted quote is required';end $$;
revoke all on function stayz_private.request_adjustment(uuid,uuid,text) from public,anon,authenticated;
revoke all on function public.stayz_prepare_change(uuid,timestamptz,timestamptz),public.stayz_prepare_extension(uuid,integer),public.stayz_request_change(uuid,uuid),public.stayz_request_extension(uuid,uuid),public.stayz_decide_adjustment(uuid,text,boolean) from public,anon;
grant execute on function public.stayz_prepare_change(uuid,timestamptz,timestamptz),public.stayz_prepare_extension(uuid,integer),public.stayz_request_change(uuid,uuid),public.stayz_request_extension(uuid,uuid),public.stayz_decide_adjustment(uuid,text,boolean) to authenticated;
notify pgrst,'reload schema';

create or replace function stayz_private.booking_json(p_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',r.id,'listingId',r.listing_id,'title',l.name,'city',split_part(coalesce(l.location,''),',',1),
 'photo',l.photos->>0,'lat',l.latitude,'lng',l.longitude,'timeZone',coalesce(r.metadata->>'timeZone',l.details->>'timezone','America/Port-au-Prince'),'mode',case r.mode when 'day_use' then 'dayuse' else r.mode end,'start',r.start_at,'end',r.end_at,'guests',r.guests,
 'total',r.total,'currency',r.currency,'status',case r.status when 'cancelled' then 'Cancelled' when 'completed' then 'Completed'
 when 'pending' then 'Requested' else case when r.metadata->>'checkedInAt' is not null then 'Checked in' else 'Upcoming' end end,
 'doorCodeConfigured',nullif(r.metadata->>'doorCode','') is not null,'doorCode',case when r.status='confirmed' and now()>=r.start_at-interval '2 hours' and now()<r.end_at then r.metadata->>'doorCode' end,
 'cxAllowed',coalesce((r.metadata->>'cxAllowed')::boolean,true),'cxFree',coalesce((r.metadata->>'cxFree')::integer,48),
 'cxLate',coalesce((r.metadata->>'cxLate')::numeric,0),'extOn',r.status='confirmed' and r.end_at>now() and r.mode<>'day_use' and coalesce(nullif(l.details->>case when r.mode='hourly' then 'hourlyExtensionPrice' else 'nightExtensionPrice' end,'')::numeric,0)>0,'extPrice',nullif(l.details->>case when r.mode='hourly' then 'hourlyExtensionPrice' else 'nightExtensionPrice' end,'')::numeric,'extension',r.metadata->'extension','change',r.metadata->'change',
 'reviewed',exists(select 1 from public.stayz_reviews rv where rv.reservation_id=r.id and rv.user_id=r.user_id),
 'breakfastAmount',0,'cleaning',r.cleaning_fee,'discount',r.discount,'paymentLabel',coalesce(r.metadata->>'paymentLabel','Wallet'),
 'deposit',0,'special',r.metadata->>'special','specialStatus',r.metadata->>'specialStatus','refund',r.metadata->'refund')
 from public.stayz_reservations r join public.stayz_listings l on l.id=r.listing_id where r.id=p_id
$$;


revoke all on function public.stayz_request_change(uuid,timestamptz,timestamptz,numeric),public.stayz_request_extension(uuid,integer,numeric,text) from public,anon;
grant execute on function public.stayz_request_change(uuid,timestamptz,timestamptz,numeric),public.stayz_request_extension(uuid,integer,numeric,text) to authenticated;
