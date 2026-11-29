-- Stayz operational reads/writes use server permissions; no client-side admin trust.
create table public.stayz_operations_audit (
 id bigint generated always as identity primary key, actor uuid not null references auth.users(id),
 action text not null, record_id uuid, details jsonb not null default '{}', created_at timestamptz not null default now()
);
alter table public.stayz_operations_audit enable row level security;
revoke all on public.stayz_operations_audit from anon,authenticated;
create index stayz_operations_audit_recent on public.stayz_operations_audit(created_at desc,id desc);
create function public.stayz_admin_operations(p_days integer default 30,p_query text default '',p_before uuid default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','view') then raise exception 'Not authorized'; end if;
 if p_days is null or p_days not between 1 and 366 or length(coalesce(p_query,''))>100 then raise exception 'Invalid filter'; end if;
 select jsonb_build_object(
 'properties',(select coalesce(jsonb_agg(to_jsonb(l) order by l.id),'[]') from (
 select id,name,business_id,published,moderation_status,currency,overnight_price,hourly_price,day_price,extended_price,tax_percent,details,updated_at
 from public.stayz_listings where (p_before is null or id>p_before) and (coalesce(p_query,'')='' or name ilike '%'||replace(replace(p_query,'%','\%'),'_','\_')||'%') order by id limit 51)l),
 'analytics',jsonb_build_object('days',p_days,'bookings',(select count(*) from public.stayz_reservations where created_at>=now()-make_interval(days=>p_days)),
 'statusCounts',(select coalesce(jsonb_object_agg(status,n),'{}') from(select status,count(*) n from public.stayz_reservations where created_at>=now()-make_interval(days=>p_days) group by status)s),
 'gross',(select coalesce(sum(total),0) from public.stayz_reservations where created_at>=now()-make_interval(days=>p_days)),
 'refunds',(select coalesce(sum((metadata#>>'{refund,amount}')::numeric),0) from public.stayz_reservations where (metadata#>>'{refund,at}')::timestamptz>=now()-make_interval(days=>p_days)),
 'completed',(select count(*) from public.stayz_reservations where status='completed' and updated_at>=now()-make_interval(days=>p_days))),
 'settings',jsonb_build_object('currency','USD','inventoryModel','exclusive_listing','cancellationFreeHours',48,'lateRefundPercent',0,'platformFeePercent',9),
 'audit',(select coalesce(jsonb_agg(to_jsonb(a)),'[]') from(select id,actor,action,record_id,details,created_at from public.stayz_operations_audit order by id desc limit 100)a)) into result;
 return result;
end $$;

create function public.stayz_admin_update_property(p_id uuid,p_version timestamptz,p_patch jsonb)
returns void language plpgsql security definer set search_path='' as $$
declare l public.stayz_listings%rowtype; d jsonb; key text; value numeric; blocked text;
begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','edit') then raise exception 'Not authorized'; end if;
 if p_patch is null or jsonb_typeof(p_patch)<>'object' or length(p_patch::text)>50000 then raise exception 'Invalid settings'; end if;
 if exists(select 1 from jsonb_object_keys(p_patch)k where k not in ('guests','bedrooms','baths','blocked','price','hourlyPrice','dayPrice','extendedPrice','taxPercent','cleaning','minNights','maxNights','checkin','checkout','rules','hourlyExtensionPrice','nightExtensionPrice')) then raise exception 'Unsupported setting'; end if;
 select * into strict l from public.stayz_listings where id=p_id for update;
 if l.updated_at is distinct from p_version then raise exception 'Property changed; reload first'; end if;
 d:=l.details||p_patch;
 for key in select unnest(array['price','hourlyPrice','dayPrice','extendedPrice','taxPercent','cleaning','hourlyExtensionPrice','nightExtensionPrice']) loop
   if p_patch?key then
    value:=(p_patch->>key)::numeric;
    if value is null or value::text in ('NaN','Infinity','-Infinity') or value<0 or(key='taxPercent' and value>100) then raise exception 'Invalid price'; end if;
   end if;
 end loop;
 if coalesce((d->>'guests')::integer,2) not between 1 and 50 or coalesce((d->>'bedrooms')::integer,1) not between 0 and 100 or coalesce((d->>'baths')::numeric,1) not between 0 and 100
 or coalesce((d->>'minNights')::integer,1) not between 1 and 366 or coalesce((d->>'maxNights')::integer,366) not between coalesce((d->>'minNights')::integer,1) and 366 then raise exception 'Invalid capacity or stay limits'; end if;
 if coalesce(d->>'checkin','15:00') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or coalesce(d->>'checkout','11:00') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or length(coalesce(d->>'rules',''))>4000 then raise exception 'Invalid property rules'; end if;
 if jsonb_typeof(coalesce(d->'blocked','[]'))<>'array' or jsonb_array_length(coalesce(d->'blocked','[]'))>3660 then raise exception 'Invalid blocked dates'; end if;
 for blocked in select jsonb_array_elements_text(coalesce(d->'blocked','[]')) loop
   if blocked is null or blocked !~ '^\d{4}-\d{2}-\d{2}$' then raise exception 'Invalid blocked date'; end if;
   perform blocked::date;
 end loop;
 -- Capacity changes cannot invalidate an already accepted, upcoming reservation.
 if jsonb_array_length(coalesce(l.details->'roomTypes','[]'))=0 and exists(select 1 from public.stayz_reservations where listing_id=l.id and status in ('pending','confirmed') and end_at>now() and guests>coalesce((d->>'guests')::integer,2)) then raise exception 'Capacity conflicts with an existing booking'; end if;
 update public.stayz_listings set details=d-'price'-'hourlyPrice'-'dayPrice'-'extendedPrice'-'taxPercent',
 overnight_price=coalesce((p_patch->>'price')::numeric,overnight_price),hourly_price=coalesce((p_patch->>'hourlyPrice')::numeric,hourly_price),day_price=coalesce((p_patch->>'dayPrice')::numeric,day_price),extended_price=coalesce((p_patch->>'extendedPrice')::numeric,extended_price),tax_percent=coalesce((p_patch->>'taxPercent')::numeric,tax_percent),updated_at=now() where id=l.id;
 insert into public.stayz_operations_audit(actor,action,record_id,details)values(auth.uid(),'property_settings',l.id,jsonb_build_object('patch',p_patch,'previousVersion',p_version));
 insert into public.stayz_notices(user_id,business_id,title,body)select user_id,l.business_id,'Property settings updated',l.name||' settings were updated by an administrator.' from public.business_members where business_id=l.business_id;
end $$;

create table public.stayz_support_tickets (
 id uuid primary key default gen_random_uuid(),user_id uuid not null references auth.users(id),booking_id uuid references public.stayz_reservations(id),
 body text not null check(length(trim(body)) between 10 and 2000),kind text not null default 'question' check(kind in ('question','dispute')),status text not null default 'open' check(status in ('open','resolved')),
 reply text check(length(reply)<=2000),client_key text not null,created_at timestamptz not null default now(),updated_at timestamptz not null default now(),unique(user_id,client_key)
);
alter table public.stayz_support_tickets enable row level security;
revoke all on public.stayz_support_tickets from anon,authenticated;
create index stayz_support_recent on public.stayz_support_tickets(created_at desc,id desc);
create function public.stayz_support_submit(p_body text,p_key text,p_booking uuid default null,p_kind text default 'question')
returns uuid language plpgsql security definer set search_path='' as $$
declare tid uuid;
begin
 if auth.uid() is null then raise exception 'Not authorized'; end if;
 if p_key is null or length(p_key) not between 16 and 100 or p_body is null or length(trim(p_body)) not between 10 and 2000 then raise exception 'Describe the issue in 10 to 2000 characters'; end if;
 select id into tid from public.stayz_support_tickets where user_id=auth.uid() and client_key=p_key;
 if found then return tid; end if;
 if p_kind is null or p_kind not in ('question','dispute') or(p_kind='dispute' and p_booking is null)then raise exception 'Select the disputed booking';end if;
 if p_booking is not null and not exists(select 1 from public.stayz_reservations where id=p_booking and user_id=auth.uid()) then raise exception 'Booking unavailable'; end if;
 -- Serialize rate limit and retry identity per customer without exposing support data.
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':stayz-support',0));
 select id into tid from public.stayz_support_tickets where user_id=auth.uid() and client_key=p_key;
 if found then return tid; end if;
 if (select count(*) from public.stayz_support_tickets where user_id=auth.uid() and created_at>now()-interval '1 hour')>=5 then raise exception 'Please wait before sending another request'; end if;
 insert into public.stayz_support_tickets(user_id,booking_id,body,client_key,kind)values(auth.uid(),p_booking,trim(p_body),p_key,p_kind) returning id into tid;
 return tid;
end $$;
create function public.stayz_support_list()
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(to_jsonb(t) order by t.created_at desc),'[]') from(select id,booking_id,body,kind,status,reply,created_at,updated_at from public.stayz_support_tickets where user_id=auth.uid() order by created_at desc limit 100)t
$$;
create function public.stayz_admin_support(p_before timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','view') then raise exception 'Not authorized'; end if;
 return(select coalesce(jsonb_agg(to_jsonb(t)),'[]') from(select id,user_id,booking_id,body,kind,status,reply,created_at,updated_at from public.stayz_support_tickets where p_before is null or created_at<p_before order by created_at desc limit 50)t);
end $$;
create function public.stayz_admin_support_reply(p_id uuid,p_reply text,p_resolve boolean)
returns void language plpgsql security definer set search_path='' as $$
declare t public.stayz_support_tickets%rowtype;
begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','edit') then raise exception 'Not authorized'; end if;
 if p_reply is null or length(trim(p_reply)) not between 1 and 2000 or p_resolve is null then raise exception 'Invalid reply'; end if;
 select * into strict t from public.stayz_support_tickets where id=p_id for update;
 update public.stayz_support_tickets set reply=trim(p_reply),status=case when p_resolve then 'resolved' else 'open' end,updated_at=now() where id=p_id;
 insert into public.stayz_notices(user_id,booking_id,title,body)values(t.user_id,t.booking_id,'Stayz support replied',trim(p_reply));
 insert into public.stayz_operations_audit(actor,action,record_id,details)values(auth.uid(),'support_reply',p_id,jsonb_build_object('resolved',p_resolve));
end $$;

revoke all on function public.stayz_admin_operations(integer,text,uuid),public.stayz_admin_update_property(uuid,timestamptz,jsonb),public.stayz_support_submit(text,text,uuid,text),public.stayz_support_list(),public.stayz_admin_support(timestamptz),public.stayz_admin_support_reply(uuid,text,boolean) from public,anon;
grant execute on function public.stayz_admin_operations(integer,text,uuid),public.stayz_admin_update_property(uuid,timestamptz,jsonb),public.stayz_support_submit(text,text,uuid,text),public.stayz_support_list(),public.stayz_admin_support(timestamptz),public.stayz_admin_support_reply(uuid,text,boolean) to authenticated;
notify pgrst,'reload schema';
create function public.stayz_admin_property_page(p_after uuid default null,p_query text default '',p_review boolean default false)
returns jsonb language plpgsql stable security definer set search_path='' as $$begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','view') then raise exception 'Not authorized';end if;
 if length(coalesce(p_query,''))>100 then raise exception 'Invalid search';end if;
 return(select coalesce(jsonb_agg(to_jsonb(l)order by l.id),'[]')from(select id,name,location,published,currency,overnight_price,moderation_status,latitude,longitude,photos,updated_at from public.stayz_listings where (p_after is null or id>p_after)and(not coalesce(p_review,false)or moderation_status='in_review')and(coalesce(p_query,'')=''or name ilike '%'||replace(replace(p_query,'%','\%'),'_','\_')||'%')order by id limit 51)l);
end $$;
revoke all on function public.stayz_admin_property_page(uuid,text,boolean)from public,anon;
grant execute on function public.stayz_admin_property_page(uuid,text,boolean)to authenticated;
create function stayz_private.audit_property_moderation()
returns trigger language plpgsql security definer set search_path='' as $$begin
 if auth.uid() is not null and(old.moderation_status is distinct from new.moderation_status or old.published is distinct from new.published)then
 insert into public.stayz_operations_audit(actor,action,record_id,details)values(auth.uid(),'property_moderation',new.id,jsonb_build_object('from',old.moderation_status,'to',new.moderation_status,'published',new.published));end if;return new;
end $$;
revoke all on function stayz_private.audit_property_moderation()from public,anon,authenticated;
create trigger stayz_audit_property_moderation after update of moderation_status,published on public.stayz_listings for each row execute function stayz_private.audit_property_moderation();

-- Tuple cursors preserve rows created in the same transaction or timestamp tick.
-- The 51st row is a look-ahead sentinel; clients display 50 and use the 50th row's full timestamp + ID.
create function public.stayz_admin_booking_page(p_before timestamptz,p_cursor uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','view') then raise exception 'Not authorized'; end if;
 if (p_before is null)<>(p_cursor is null) then raise exception 'Invalid cursor'; end if;
 return(select coalesce(jsonb_agg(to_jsonb(page)order by page.created_at desc,page.id desc),'[]')from(
  select r.id,r.listing_id,l.business_id,l.name as title,r.start_at,r.end_at,r.status,r.mode,r.guests,r.total,r.currency,
   r.metadata->>'special' as special,r.metadata->>'specialStatus' as special_status,r.metadata->'refund' as refund,
   r.metadata->'change' as change,r.metadata->'extension' as extension,r.created_at
  from public.stayz_reservations r join public.stayz_listings l on l.id=r.listing_id
  where p_before is null or (r.created_at,r.id)<(p_before,p_cursor)
  order by r.created_at desc,r.id desc limit 51
 )page);
end $$;
create function public.stayz_admin_support_page(p_before timestamptz,p_cursor uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','view') then raise exception 'Not authorized'; end if;
 if (p_before is null)<>(p_cursor is null) then raise exception 'Invalid cursor'; end if;
 return(select coalesce(jsonb_agg(to_jsonb(page)order by page.created_at desc,page.id desc),'[]')from(
  select id,user_id,booking_id,body,kind,status,reply,created_at,updated_at from public.stayz_support_tickets
  where p_before is null or (created_at,id)<(p_before,p_cursor)
  order by created_at desc,id desc limit 51
 )page);
end $$;
revoke all on function public.stayz_admin_booking_page(timestamptz,uuid),public.stayz_admin_support_page(timestamptz,uuid)from public,anon;
grant execute on function public.stayz_admin_booking_page(timestamptz,uuid),public.stayz_admin_support_page(timestamptz,uuid)to authenticated;
notify pgrst,'reload schema';

create index stayz_reservations_recent on public.stayz_reservations(created_at desc,id desc);
create index stayz_reservations_property_recent on public.stayz_reservations(listing_id,created_at desc,id desc);

-- Merchant production reads are bounded and retain the same reservation/notice contract.
create function stayz_private.merchant_booking_json(p_booking public.stayz_reservations,p_title text)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',(p_booking).id,'listingId',(p_booking).listing_id,'title',p_title,'start',(p_booking).start_at,'end',(p_booking).end_at,
 'guests',(p_booking).guests,'mode',(p_booking).mode,'status',(p_booking).status,'total',(p_booking).total,'currency',(p_booking).currency,
 'special',(p_booking).metadata->>'special','specialStatus',(p_booking).metadata->>'specialStatus','checkedInAt',(p_booking).metadata->>'checkedInAt',
 'change',(p_booking).metadata->'change','extension',(p_booking).metadata->'extension','refund',(p_booking).metadata->'refund','created_at',(p_booking).created_at)
$$;
revoke all on function stayz_private.merchant_booking_json(public.stayz_reservations,text)from public,anon,authenticated;
create function public.stayz_merchant_booking_page(p_business uuid,p_before timestamptz,p_cursor uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$begin
 if auth.uid() is null or not coalesce(public.is_business_member(p_business),false)then raise exception 'Not authorized';end if;
 if(p_before is null)<>(p_cursor is null)then raise exception 'Invalid cursor';end if;
 return(select coalesce(jsonb_agg(stayz_private.merchant_booking_json(page.booking,page.title)order by page.created_at desc,page.id desc),'[]')from(
  select r as booking,l.name as title,r.created_at,r.id from public.stayz_reservations r join public.stayz_listings l on l.id=r.listing_id
  where l.business_id=p_business and(p_before is null or(r.created_at,r.id)<(p_before,p_cursor))order by r.created_at desc,r.id desc limit 51
 )page);
end $$;
create function public.stayz_merchant_booking(p_business uuid,p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$declare result jsonb;begin
 if auth.uid() is null or not coalesce(public.is_business_member(p_business),false)then raise exception 'Not authorized';end if;
 select stayz_private.merchant_booking_json(r,l.name)into result from public.stayz_reservations r join public.stayz_listings l on l.id=r.listing_id where r.id=p_id and l.business_id=p_business;
 if result is null then raise exception 'Booking unavailable';end if;return result;
end $$;
create function public.stayz_merchant_notice_page(p_business uuid,p_before timestamptz,p_cursor uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$begin
 if auth.uid() is null or not coalesce(public.is_business_member(p_business),false)then raise exception 'Not authorized';end if;
 if(p_before is null)<>(p_cursor is null)then raise exception 'Invalid cursor';end if;
 return(select coalesce(jsonb_agg(jsonb_build_object('id',page.id,'title',page.title,'body',page.body,'bookingId',page.booking_id,'threadId',page.thread_id,'read',page.read,'createdAt',page.created_at,'created_at',page.created_at)order by page.created_at desc,page.id desc),'[]')from(
  select id,title,body,booking_id,thread_id,read,created_at from public.stayz_notices where business_id=p_business and user_id=auth.uid()
  and(p_before is null or(created_at,id)<(p_before,p_cursor))order by created_at desc,id desc limit 51
 )page);
end $$;
revoke all on function public.stayz_merchant_booking_page(uuid,timestamptz,uuid),public.stayz_merchant_booking(uuid,uuid),public.stayz_merchant_notice_page(uuid,timestamptz,uuid)from public,anon;
grant execute on function public.stayz_merchant_booking_page(uuid,timestamptz,uuid),public.stayz_merchant_booking(uuid,uuid),public.stayz_merchant_notice_page(uuid,timestamptz,uuid)to authenticated;
notify pgrst,'reload schema';

create function public.stayz_merchant_unread_count(p_business uuid)
returns bigint language plpgsql stable security definer set search_path='' as $$begin
 if auth.uid() is null or not coalesce(public.is_business_member(p_business),false)then raise exception 'Not authorized';end if;
 return(select count(*)from public.stayz_notices where business_id=p_business and user_id=auth.uid()and not read);
end $$;
revoke all on function public.stayz_merchant_unread_count(uuid)from public,anon;
grant execute on function public.stayz_merchant_unread_count(uuid)to authenticated;
create index stayz_merchant_notices_unread on public.stayz_notices(business_id,user_id)where not read;
notify pgrst,'reload schema';
