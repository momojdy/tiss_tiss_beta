-- Atomic Stayz release: canonical properties, shared chat, adjustments, operations, promotions, media retention and room inventory.

-- Validated release stage: 20261113004216_stayz_canonical_property_management.sql
-- Canonical property drafts and moderation; location pins come only from actual coordinates.
-- Authorized Stayz platform fee for future bookings; already paid bookings keep their snapshot.
alter table public.stayz_listings alter column host_fee_percent set default 9;
update public.stayz_listings set host_fee_percent=9;
alter table public.stayz_listings add column details jsonb not null default '{}';
alter table public.stayz_listings add column latitude double precision check(latitude between -90 and 90);
alter table public.stayz_listings add column longitude double precision check(longitude between -180 and 180);
alter table public.stayz_listings add column moderation_status text not null default 'draft' check(moderation_status in ('draft','in_review','published','paused','rejected'));
update public.stayz_listings set moderation_status=case when published then 'published' else 'draft' end;
revoke insert,update,delete on public.stayz_listings from anon,authenticated;

-- Approved/in-review media cannot be replaced or deleted outside moderation.
-- Row locks serialize Storage mutation with publication decisions.
create function public.stayz_listing_photo_is_mutable(p_name text)
returns boolean language plpgsql volatile security definer set search_path='' as $$declare property record;begin
 if p_name is null then return false;end if;
 for property in select l.id,l.published,l.moderation_status from public.stayz_listings l where
 coalesce(l.details->'photoPaths','[]'::jsonb)?p_name or exists(select 1 from jsonb_array_elements_text(coalesce(l.photos,'[]'))uri where right(uri,length(p_name)+1)='/'||p_name)
 order by l.id for share loop
  if property.published or property.moderation_status='in_review'then return false;end if;
 end loop;return true;
end $$;
revoke all on function public.stayz_listing_photo_is_mutable(text)from public,anon;
grant execute on function public.stayz_listing_photo_is_mutable(text)to authenticated;
create policy stayz_protected_property_photo_update on storage.objects as restrictive for update to authenticated
 using(bucket_id<>'listing-photos' or public.stayz_listing_photo_is_mutable(name))
 with check(bucket_id<>'listing-photos' or public.stayz_listing_photo_is_mutable(name));
create policy stayz_protected_property_photo_delete on storage.objects as restrictive for delete to authenticated
 using(bucket_id<>'listing-photos' or public.stayz_listing_photo_is_mutable(name));

create function public.stayz_merchant_properties(p_business uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_business_member(p_business) then raise exception 'Not authorized'; end if;
 return(select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',name,'status',moderation_status,'price',overnight_price,'photos',photos,'updated_at',updated_at) order by updated_at desc),'[]') from public.stayz_listings where business_id=p_business);
end $$;
create function public.stayz_merchant_property(p_id uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare l public.stayz_listings%rowtype;
begin
 select * into l from public.stayz_listings where id=p_id;
 if auth.uid() is null or not coalesce(public.is_business_member(l.business_id),false) then raise exception 'Not authorized'; end if;
 return jsonb_build_object('id',l.id,'status',l.moderation_status,'fields',l.details||jsonb_build_object('title',l.name,'desc',l.description,'ptype',l.type,'price',l.overnight_price,'hourlyPrice',l.hourly_price,'dayPrice',l.day_price,'extendedPrice',l.extended_price,'taxPercent',l.tax_percent,'lat',l.latitude,'lng',l.longitude,'photos',coalesce(l.details->'photoPaths','[]')));
end $$;
create function public.stayz_save_property(p_id uuid,p_business uuid,p_fields jsonb,p_submit boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare lid uuid:=coalesce(p_id,gen_random_uuid()); fields jsonb; paths jsonb:=coalesce(p_fields->'photos','[]'); urls jsonb:='[]'; path text; base text;
begin
 if auth.uid() is null or not exists(select 1 from public.business_members where business_id=p_business and user_id=auth.uid() and role in ('owner','admin')) then raise exception 'Not authorized'; end if;
 if exists(select 1 from public.businesses where id=p_business and verification='restricted') then raise exception 'Business restricted'; end if;
 if p_id is not null and not exists(select 1 from public.stayz_listings where id=p_id and business_id=p_business) then raise exception 'Property unavailable'; end if;
 if p_fields is null or jsonb_typeof(p_fields)<>'object' or length(p_fields::text)>100000 then raise exception 'Invalid property'; end if;
 if length(trim(coalesce(p_fields->>'title',''))) not between 1 and 100 or length(coalesce(p_fields->>'desc',''))>4000 then raise exception 'Invalid property title or description'; end if;
 if jsonb_typeof(paths)<>'array' or jsonb_array_length(paths)>30 then raise exception 'Invalid photos'; end if;
 base:=regexp_replace(coalesce(auth.jwt()->>'iss',''),'/auth/v1/?$','');
 if base !~ '^https://[a-z0-9]+\.supabase\.co$' then raise exception 'Invalid project'; end if;
 for path in select jsonb_array_elements_text(paths) loop
   if path not like p_business::text||'/'||lid::text||'/photos/%' or not exists(select 1 from storage.objects where bucket_id='listing-photos' and name=path) then raise exception 'Invalid property photo'; end if;
   urls:=urls||jsonb_build_array(base||'/storage/v1/object/public/listing-photos/'||path);
 end loop;
 fields:=jsonb_build_object('photoPaths',paths);
 if jsonb_typeof(coalesce(p_fields->'amenities','[]'))<>'array' or jsonb_typeof(coalesce(p_fields->'blocked','[]'))<>'array' then raise exception 'Invalid amenities or calendar'; end if;
 fields:=fields||(select coalesce(jsonb_object_agg(key,value),'{}') from jsonb_each(p_fields) where key=any(array['place','address','city','country','guests','bedrooms','beds','baths','amenities','cleaning','minNights','maxNights','checkin','checkout','rules','blocked','cancel','timezone','hourlyExtensionPrice','nightExtensionPrice']));
 fields:=fields||jsonb_build_object('guests',coalesce(nullif(p_fields->>'guests','')::integer,2),'bedrooms',coalesce(nullif(p_fields->>'bedrooms','')::integer,1),'baths',coalesce(nullif(p_fields->>'baths','')::numeric,1),'minNights',coalesce(nullif(p_fields->>'minNights','')::integer,1),'maxNights',nullif(p_fields->>'maxNights','')::integer,'cleaning',coalesce(nullif(p_fields->>'cleaning','')::numeric,0),'hourlyExtensionPrice',coalesce(nullif(p_fields->>'hourlyExtensionPrice','')::numeric,0),'nightExtensionPrice',coalesce(nullif(p_fields->>'nightExtensionPrice','')::numeric,0),'timezone',coalesce(nullif(p_fields->>'timezone',''),'America/Port-au-Prince'));
 if not exists(select 1 from pg_timezone_names where name=fields->>'timezone') then raise exception 'Invalid time zone'; end if;
 if coalesce(p_fields->>'checkin','15:00') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' or coalesce(p_fields->>'checkout','11:00') !~ '^([01][0-9]|2[0-3]):[0-5][0-9]$' then raise exception 'Invalid check-in or check-out'; end if;
 if coalesce((fields->>'hourlyExtensionPrice')::numeric,0)<0 or coalesce((fields->>'nightExtensionPrice')::numeric,0)<0 or length(coalesce(p_fields->>'rules',''))>4000 or jsonb_array_length(coalesce(p_fields->'blocked','[]'))>3660 then raise exception 'Invalid property settings'; end if;
 for path in select jsonb_array_elements_text(coalesce(p_fields->'blocked','[]')) loop
   if path is null or path !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then raise exception 'Invalid blocked date'; end if;
   perform path::date;
 end loop;
 -- PostgreSQL numeric accepts non-finite strings; never let them reach quotes or wallets.
 for path in select unnest(array['price','hourlyPrice','dayPrice','extendedPrice','cleaning','hourlyExtensionPrice','nightExtensionPrice']) loop
   if nullif(p_fields->>path,'') is not null and ((p_fields->>path)::numeric::text in ('NaN','Infinity','-Infinity') or (p_fields->>path)::numeric<0) then raise exception 'Invalid finite price'; end if;
 end loop;
 if (fields->>'guests')::integer not between 1 and 50 or (fields->>'bedrooms')::integer not between 0 and 100
   or (fields->>'baths')::numeric not between 0 and 100 then raise exception 'Invalid property capacity'; end if;
 if p_submit then
   if length(coalesce(p_fields->>'desc',''))<50 or jsonb_array_length(paths)<5
     or coalesce(p_fields->>'ptype','') not in ('Apartment','House','Villa','Hotel room','Guesthouse','Hostel','Resort','Cabin','Other')
     or coalesce((p_fields->>'price')::numeric,0)<=0
     or nullif(p_fields->>'lat','') is null or nullif(p_fields->>'lng','') is null
     or (p_fields->>'lat')::double precision not between -90 and 90 or (p_fields->>'lng')::double precision not between -180 and 180
     or length(coalesce(p_fields->>'address',''))<3 or length(coalesce(p_fields->>'city',''))<2 or length(coalesce(p_fields->>'country',''))<2
     or coalesce((p_fields->>'guests')::integer,0) not between 1 and 50 then raise exception 'Complete the property details'; end if;
 end if;
 if coalesce(nullif(p_fields->>'taxPercent','')::numeric,0) not between 0 and 100 or coalesce(nullif(p_fields->>'cleaning','')::numeric,0)<0
   or coalesce(nullif(p_fields->>'minNights','')::integer,1)<1 or coalesce(nullif(p_fields->>'maxNights','')::integer,366)<coalesce(nullif(p_fields->>'minNights','')::integer,1) then raise exception 'Invalid pricing or stay limits'; end if;
 if coalesce((select jsonb_array_length(coalesce(details->'roomTypes','[]'))from public.stayz_listings where id=lid),0)=0 and exists(select 1 from public.stayz_reservations where listing_id=lid and status in ('pending','confirmed','change_requested','extension_requested') and end_at>now() and guests>(fields->>'guests')::integer)then raise exception 'Capacity conflicts with an existing booking';end if;
 insert into public.stayz_listings(id,business_id,name,type,location,description,amenities,photos,overnight_price,hourly_price,day_price,extended_price,currency,tax_percent,cleaning_fee_percent,published,details,latitude,longitude,moderation_status,updated_at)
 values(lid,p_business,trim(p_fields->>'title'),p_fields->>'ptype',concat_ws(', ',nullif(p_fields->>'address',''),nullif(p_fields->>'city',''),nullif(p_fields->>'country','')),p_fields->>'desc',coalesce(p_fields->'amenities','[]'),urls,
 coalesce(nullif(p_fields->>'price','')::numeric,0),coalesce(nullif(p_fields->>'hourlyPrice','')::numeric,0),coalesce(nullif(p_fields->>'dayPrice','')::numeric,0),coalesce(nullif(p_fields->>'extendedPrice','')::numeric,0),'USD',coalesce(nullif(p_fields->>'taxPercent','')::numeric,0),0,false,fields,nullif(p_fields->>'lat','')::double precision,nullif(p_fields->>'lng','')::double precision,case when p_submit then 'in_review' else 'draft' end,now())
 on conflict(id) do update set name=excluded.name,type=excluded.type,location=excluded.location,description=excluded.description,amenities=excluded.amenities,photos=excluded.photos,overnight_price=excluded.overnight_price,hourly_price=excluded.hourly_price,day_price=excluded.day_price,extended_price=excluded.extended_price,tax_percent=excluded.tax_percent,cleaning_fee_percent=0,published=false,details=excluded.details,latitude=excluded.latitude,longitude=excluded.longitude,moderation_status=excluded.moderation_status,updated_at=now();
 return lid;
end $$;

create function public.stayz_admin_property_decision(p_id uuid,p_publish boolean)
returns void language plpgsql security definer set search_path='' as $$
declare l public.stayz_listings%rowtype;
begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','edit') or not public.wantiss_has_permission('content.publish','manage') then raise exception 'Not authorized'; end if;
 select * into strict l from public.stayz_listings where id=p_id for update;
 if p_publish and (l.moderation_status<>'in_review' or l.latitude is null or l.longitude is null or jsonb_array_length(l.photos)<5 or l.overnight_price<=0
   or jsonb_array_length(coalesce(l.details->'photoPaths','[]'))<5
   or exists(select 1 from jsonb_array_elements_text(coalesce(l.details->'photoPaths','[]'))path where not exists(select 1 from storage.objects where bucket_id='listing-photos' and name=path))
   or not exists(select 1 from public.businesses where id=l.business_id and verification='verified')) then raise exception 'Property is not ready for publication'; end if;
 update public.stayz_listings set published=p_publish,moderation_status=case when p_publish then 'published' else 'rejected' end,updated_at=now() where id=p_id;
 insert into public.stayz_notices(user_id,business_id,title,body) select user_id,l.business_id,case when p_publish then 'Property approved' else 'Property not approved' end,l.name from public.business_members where business_id=l.business_id;
end $$;

-- Public-safe visibility predicate: returns only whether an already-published listing is bookable.
-- It avoids granting anonymous access to private business records through the invoker view.
create function public.stayz_listing_is_bookable(p_listing uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.stayz_listings l join public.businesses b on b.id=l.business_id where l.id=p_listing and l.published and b.verification='verified')
$$;
revoke all on function public.stayz_listing_is_bookable(uuid)from public;
grant execute on function public.stayz_listing_is_bookable(uuid)to anon,authenticated;

create or replace view public.stayz_listings_view with(security_invoker=true) as
select l.id,l.business_id,l.name as title,l.description,l.photos,coalesce(l.published,false) as published,
 coalesce((select avg(r.rating) from public.stayz_reviews r where r.listing_id=l.id),0)::numeric as rating,
 (select count(*)::integer from public.stayz_reviews r where r.listing_id=l.id) as review_count,
 0::integer as stays,null::text as promo,coalesce(l.overnight_price,0)::numeric as price,
 jsonb_build_object('ptype',case l.type when 'Hotel room' then 'Hotel' else l.type end,'address',coalesce(l.details->>'address',l.location),'city',coalesce(l.details->>'city',split_part(l.location,',',1)), 'country',coalesce(l.details->>'country','Haiti'),
 'lat',l.latitude,'lng',l.longitude,'timeZone',coalesce(l.details->>'timezone','America/Port-au-Prince'),'photoCats','[]'::jsonb,
 'modes',to_jsonb(array_remove(array[case when l.hourly_price>0 then 'Hourly' end,case when l.day_price>0 then 'Day use' end,case when l.overnight_price>0 then 'Overnight' end,case when l.extended_price>0 then 'Extended' end],null)),
 'guests',coalesce((l.details->>'guests')::integer,2),'bedrooms',coalesce((l.details->>'bedrooms')::integer,1),'baths',coalesce((l.details->>'baths')::numeric,1),'amenities',coalesce(l.amenities,'[]'), 'rooms','[]'::jsonb,
 'hourly',case when l.hourly_price>0 then (select jsonb_agg(jsonb_build_object('hours',h,'price',l.hourly_price*h)) from unnest(array[1,2,3,6,8])h) else '[]'::jsonb end,
 'hrFrom','08:00','hrUntil','22:00','dayUse',case when l.day_price>0 then jsonb_build_array(jsonb_build_object('from','09:00','until','17:00','price',l.day_price)) else '[]'::jsonb end,
 'price',coalesce(l.overnight_price,0),'weekend',null,'weekly',null,'monthly',null,'minNights',coalesce((l.details->>'minNights')::integer,1),'maxNights',nullif(l.details->>'maxNights','')::integer,'breakfast',null,'deposit',null,
 'cxAllowed',true,'cxFree',48,'cxLate',0,'extOn',(coalesce((l.details->>'hourlyExtensionPrice')::numeric,0)>0 or coalesce((l.details->>'nightExtensionPrice')::numeric,0)>0),'extPrice',null,'checkin',coalesce(l.details->>'checkin','15:00'),'checkout',coalesce(l.details->>'checkout','11:00'),'rules',coalesce(l.details->'rules',l.rules),'instant',false,'taxPercent',l.tax_percent,'cleaningFlat',nullif(l.details->>'cleaning','')::numeric,'cleaningPercent',l.cleaning_fee_percent,'extendedWeekly',l.extended_price) as attributes
from public.stayz_listings l where l.published=true and public.stayz_listing_is_bookable(l.id);

revoke all on function public.stayz_merchant_properties(uuid),public.stayz_merchant_property(uuid),public.stayz_save_property(uuid,uuid,jsonb,boolean),public.stayz_admin_property_decision(uuid,boolean) from public,anon;
grant execute on function public.stayz_merchant_properties(uuid),public.stayz_merchant_property(uuid),public.stayz_save_property(uuid,uuid,jsonb,boolean),public.stayz_admin_property_decision(uuid,boolean) to authenticated;
notify pgrst,'reload schema';

create or replace function stayz_private.price(p_listing uuid,p_mode text,p_start timestamptz,p_end timestamptz,p_guests integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare l public.stayz_listings%rowtype; units numeric; base numeric; cleaning numeric; tax numeric; total numeric; nights integer; zone text;
begin
 select * into l from public.stayz_listings where id=p_listing and published and exists(select 1 from public.businesses where id=business_id and verification='verified');
 if not found or l.business_id is null then raise exception 'Stay unavailable'; end if;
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
 base:=round((case p_mode when 'hourly' then l.hourly_price when 'dayuse' then l.day_price
   when 'extended' then l.extended_price else l.overnight_price end)*units,2);
 if base is null or base::text in ('NaN','Infinity','-Infinity') or base<=0 or coalesce(l.tax_percent,0) not between 0 and 100
   or coalesce(l.cleaning_fee_percent,0) not between 0 and 100 then raise exception 'Invalid price'; end if;
 cleaning:=case when l.details?'cleaning' then coalesce((l.details->>'cleaning')::numeric,0) else round(base*coalesce(l.cleaning_fee_percent,0)/100,2) end;
 if cleaning::text in ('NaN','Infinity','-Infinity') or cleaning<0 then raise exception 'Invalid cleaning fee'; end if;
 tax:=round((base+cleaning)*coalesce(l.tax_percent,0)/100,2); total:=base+cleaning+tax;
 return jsonb_build_object('base',base,'breakfast',0,'cleaning',cleaning,'discount',0,'total',total,'tax',tax,'deposit',0,'currency','USD','timeZone',zone,
   'lines',jsonb_build_array(jsonb_build_object('label','Stay','amount',base),jsonb_build_object('label','Cleaning fee','amount',cleaning),jsonb_build_object('label','Tax','amount',tax)));
end $$;


create or replace function stayz_private.booking_json(p_id uuid)
returns jsonb language sql stable security invoker set search_path='' as $$
 select jsonb_build_object('id',r.id,'listingId',r.listing_id,'title',l.name,'city',split_part(coalesce(l.location,''),',',1),
 'photo',l.photos->>0,'lat',l.latitude,'lng',l.longitude,'timeZone',coalesce(r.metadata->>'timeZone',l.details->>'timezone','America/Port-au-Prince'),'mode',case r.mode when 'day_use' then 'dayuse' else r.mode end,'start',r.start_at,'end',r.end_at,'guests',r.guests,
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

create or replace function public.stayz_admin_dashboard(p_before timestamptz default null)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare result jsonb;
begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','view') then raise exception 'Not authorized'; end if;
 select jsonb_build_object(
 'stats',jsonb_build_object('properties',(select count(*) from public.stayz_listings),'bookings',(select count(*) from public.stayz_reservations),'pending',(select count(*) from public.stayz_reservations where status='pending')),
 'properties',(select coalesce(jsonb_agg(to_jsonb(l)),'[]') from (select id,business_id,name,type,location,published,currency,overnight_price,moderation_status,latitude,longitude,photos,updated_at from public.stayz_listings order by updated_at desc limit 50)l),
 'bookings',(select coalesce(jsonb_agg(to_jsonb(r)),'[]') from (select reservation.id,reservation.listing_id,l.business_id,l.name as title,reservation.start_at,reservation.end_at,reservation.status,reservation.mode,reservation.guests,reservation.total,reservation.currency,reservation.metadata->>'special' as special,reservation.metadata->>'specialStatus' as special_status,reservation.metadata->'refund' as refund,reservation.metadata->'change' as change,reservation.metadata->'extension' as extension,reservation.created_at
 from public.stayz_reservations reservation join public.stayz_listings l on l.id=reservation.listing_id where p_before is null or reservation.created_at<p_before order by reservation.created_at desc limit 50)r)) into result;
 return result;
end $$;

grant select on public.stayz_listings_view to anon,authenticated;

create function public.stayz_unavailable_dates(p_listing uuid,p_mode text)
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
   where r.listing_id=p_listing and r.status in ('pending','confirmed','change_requested','extension_requested')
   and p_mode in ('overnight','extended')
   and r.start_at<(((d::date+1)::text||' '||coalesce(l.details->>'checkout','11:00'))::timestamp at time zone zone)
   and r.end_at>((d::date::text||' '||coalesce(l.details->>'checkin','15:00'))::timestamp at time zone zone)
 )dates);
end $$;
create or replace function public.stayz_unavailable_dates(p_listing uuid)
returns text[] language sql stable security invoker set search_path='' as $$select public.stayz_unavailable_dates(p_listing,'overnight')$$;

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
 where exists(select 1 from public.stayz_reservations r where r.listing_id=p_listing and r.status in ('pending','confirmed','change_requested','extension_requested') and r.start_at<t+interval '1 hour' and r.end_at>t)
 or coalesce(l.details->'blocked','[]')?p_date::text);
end $$;

create or replace function public.stayz_unavailable_listings(p_mode text,p_start date,p_end date)
returns uuid[] language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'auth'; end if;
 return(select coalesce(array_agg(distinct l.id),'{}') from public.stayz_listings l
 where l.published and (
 exists(select 1 from jsonb_array_elements_text(coalesce(l.details->'blocked','[]'))d where d::date>=p_start and d::date<case when p_mode in ('overnight','extended') then p_end else p_start+1 end)
 or (p_mode<>'hourly' and exists(select 1 from public.stayz_reservations r where r.listing_id=l.id and r.status in ('pending','confirmed','change_requested','extension_requested')
 and r.start_at<(((case when p_mode='dayuse' then p_start else p_end end)::text||' '||case when p_mode='dayuse' then '17:00' else coalesce(l.details->>'checkout','11:00') end)::timestamp at time zone coalesce(l.details->>'timezone','America/Port-au-Prince'))
 and r.end_at>((p_start::text||' '||case when p_mode='dayuse' then '09:00' else coalesce(l.details->>'checkin','15:00') end)::timestamp at time zone coalesce(l.details->>'timezone','America/Port-au-Prince'))))
 ));
end $$;
revoke all on function public.stayz_unavailable_dates(uuid,text) from public,anon;
grant execute on function public.stayz_unavailable_dates(uuid,text) to authenticated;

revoke all on function public.stayz_unavailable_dates(uuid),public.stayz_busy_hours(uuid,date),public.stayz_unavailable_listings(text,date,date) from public,anon;
grant execute on function public.stayz_unavailable_dates(uuid),public.stayz_busy_hours(uuid,date),public.stayz_unavailable_listings(text,date,date) to authenticated;


-- Validated release stage: 20261113011548_stayz_property_conversations.sql
-- One conversation shared by the guest and the property's current business members.
alter table public.stayz_notices add column thread_id uuid references public.stayz_threads(id);
create index stayz_messages_thread_time on public.stayz_thread_messages(thread_id,created_at,id);
create index stayz_thread_unread_notices on public.stayz_notices(user_id,thread_id)where not read;
create index stayz_notices_thread_inbox on public.stayz_notices(user_id,thread_id) where read=false;
create function public.stayz_can_access_thread(p_thread uuid)
returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and exists(select 1 from public.stayz_threads t join public.stayz_listings l on l.id=t.listing_id
 where t.id=p_thread and (t.user_id=auth.uid() or public.is_business_member(l.business_id)))
$$;
revoke all on function public.stayz_can_access_thread(uuid) from public,anon;
grant execute on function public.stayz_can_access_thread(uuid) to authenticated;

drop policy if exists stayz_threads_own_all on public.stayz_threads;
drop policy if exists stayz_threads_own_select on public.stayz_threads;
drop policy if exists stayz_threads_own_insert on public.stayz_threads;
drop policy if exists stayz_threads_own_update on public.stayz_threads;
drop policy if exists stayz_thread_messages_own_select on public.stayz_thread_messages;
drop policy if exists stayz_thread_messages_own_insert on public.stayz_thread_messages;
create policy stayz_threads_participant_read on public.stayz_threads for select to authenticated using(public.stayz_can_access_thread(id));
create policy stayz_messages_participant_read on public.stayz_thread_messages for select to authenticated using(public.stayz_can_access_thread(thread_id));
revoke insert,update,delete on public.stayz_threads,public.stayz_thread_messages from anon,authenticated;
grant select on public.stayz_threads,public.stayz_thread_messages to authenticated;

create or replace function public.stayz_start_thread(p_listing uuid,p_title text)
returns uuid language plpgsql security definer set search_path='' as $$
declare tid uuid; title text;
begin
 if auth.uid() is null then raise exception 'auth'; end if;
 select name into title from public.stayz_listings where id=p_listing and (published or exists(select 1 from public.stayz_reservations where listing_id=p_listing and user_id=auth.uid()));
 if not found then raise exception 'Property unavailable'; end if;
 perform pg_advisory_xact_lock(hashtextextended(auth.uid()::text||':'||p_listing::text,0));
 select id into tid from public.stayz_threads where user_id=auth.uid() and listing_id=p_listing order by created_at limit 1;
 if tid is not null then return tid; end if;
 insert into public.stayz_threads(user_id,listing_id,title) values(auth.uid(),p_listing,left(title,120)) returning id into tid;
 return tid;
end $$;
alter table public.stayz_thread_messages add column client_key text;
create unique index stayz_message_retry_key on public.stayz_thread_messages(thread_id,user_id,client_key);
create function public.stayz_send_message(p_thread uuid,p_body text,p_key text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare t public.stayz_threads%rowtype; m public.stayz_thread_messages%rowtype; b uuid;
begin
 if not coalesce(public.stayz_can_access_thread(p_thread),false) then raise exception 'Not authorized'; end if;
 if length(trim(coalesce(p_body,''))) not between 1 and 2000 or coalesce(p_key,'') !~ '^[A-Za-z0-9_-]{16,100}$' then raise exception 'Invalid message'; end if;
 select * into strict t from public.stayz_threads where id=p_thread;
 select business_id into b from public.stayz_listings where id=t.listing_id;
 insert into public.stayz_thread_messages(thread_id,user_id,body,client_key) values(p_thread,auth.uid(),trim(p_body),p_key) on conflict(thread_id,user_id,client_key) do nothing returning * into m;
 if not found then
   select * into strict m from public.stayz_thread_messages where thread_id=p_thread and user_id=auth.uid() and client_key=p_key;
   if m.body<>trim(p_body) then raise exception 'Message key already used'; end if;
   return jsonb_build_object('id',m.id,'body',m.body,'createdAt',m.created_at,'mine',true);
 end if;
 update public.stayz_threads set updated_at=now() where id=p_thread;
 if auth.uid()=t.user_id then
   insert into public.stayz_notices(user_id,business_id,thread_id,title,body)
   select user_id,b,p_thread,'New Stayz message',left(m.body,120) from public.business_members where business_id=b and user_id<>auth.uid();
 else
   insert into public.stayz_notices(user_id,thread_id,title,body) values(t.user_id,p_thread,'Message from '||left(t.title,100),left(m.body,120));
 end if;
 return jsonb_build_object('id',m.id,'body',m.body,'createdAt',m.created_at,'mine',true);
end $$;
create or replace function public.stayz_messages(p_thread uuid)
returns jsonb language plpgsql security invoker set search_path='' as $$
begin
 if not coalesce(public.stayz_can_access_thread(p_thread),false) then raise exception 'Not authorized'; end if;
 update public.stayz_notices set read=true where user_id=auth.uid() and thread_id=p_thread;
 return(select coalesce(jsonb_agg(jsonb_build_object('id',id,'body',body,'createdAt',created_at,'mine',user_id=auth.uid()) order by created_at,id),'[]') from public.stayz_thread_messages where thread_id=p_thread);
end $$;
create or replace function public.stayz_threads()
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'listingId',t.listing_id,'title',t.title,
 'last',(select body from public.stayz_thread_messages m where m.thread_id=t.id order by created_at desc,id desc limit 1),
 'updatedAt',t.updated_at,'unread',exists(select 1 from public.stayz_notices n where n.thread_id=t.id and n.user_id=auth.uid() and not n.read)) order by t.updated_at desc),'[]')
 from public.stayz_threads t where t.user_id=auth.uid()
$$;
create function public.stayz_merchant_threads(p_business uuid)
returns jsonb language plpgsql stable security definer set search_path='' as $$
begin
 if auth.uid() is null or not public.is_business_member(p_business) then raise exception 'Not authorized'; end if;
 return(select coalesce(jsonb_agg(jsonb_build_object('id',t.id,'title',t.title,
 'last',(select body from public.stayz_thread_messages m where m.thread_id=t.id order by created_at desc,id desc limit 1),
 'unread',exists(select 1 from public.stayz_notices n where n.thread_id=t.id and n.user_id=auth.uid() and not n.read)) order by t.updated_at desc),'[]')
 from public.stayz_threads t join public.stayz_listings l on l.id=t.listing_id where l.business_id=p_business);
end $$;
create or replace function public.stayz_merchant_notices(p_business uuid)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
begin
 if auth.uid() is null or not coalesce(public.is_business_member(p_business),false) then raise exception 'Not authorized'; end if;
 return(select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'body',body,'bookingId',booking_id,'threadId',thread_id,'read',read,'createdAt',created_at) order by created_at desc),'[]') from public.stayz_notices where business_id=p_business and user_id=auth.uid());
end $$;
create or replace function public.stayz_notices()
returns jsonb language sql stable security invoker set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('id',id,'title',title,'body',body,'bookingId',booking_id,'threadId',thread_id,'read',read,'createdAt',created_at) order by created_at desc),'[]') from public.stayz_notices where user_id=auth.uid() and business_id is null
$$;
revoke all on function public.stayz_start_thread(uuid,text),public.stayz_send_message(uuid,text),public.stayz_messages(uuid),public.stayz_threads(),public.stayz_merchant_threads(uuid) from public,anon;
grant execute on function public.stayz_start_thread(uuid,text),public.stayz_send_message(uuid,text),public.stayz_messages(uuid),public.stayz_threads(),public.stayz_merchant_threads(uuid) to authenticated;
notify pgrst,'reload schema';

create or replace function public.stayz_send_message(p_thread uuid,p_body text)
returns jsonb language sql security invoker set search_path='' as $$select public.stayz_send_message(p_thread,p_body,gen_random_uuid()::text)$$;
revoke all on function public.stayz_send_message(uuid,text,text) from public,anon;
grant execute on function public.stayz_send_message(uuid,text,text) to authenticated;


-- Validated release stage: 20261113012507_stayz_quoted_booking_adjustments.sql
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


-- Validated release stage: 20261113092522_stayz_admin_operations_and_support.sql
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


-- Validated release stage: 20261113092918_stayz_promotions.sql
create table public.stayz_promotions (
 id uuid primary key default gen_random_uuid(),code text not null unique check(code ~ '^[A-Z0-9]{3,24}$'),
 listing_id uuid references public.stayz_listings(id),percent numeric not null check(percent>0 and percent<=100),
 starts_at timestamptz not null,ends_at timestamptz not null check(ends_at>starts_at),max_uses integer not null check(max_uses between 1 and 100000),
 active boolean not null default true,updated_at timestamptz not null default now()
);
create table public.stayz_promo_redemptions (
 promo_id uuid not null references public.stayz_promotions(id),user_id uuid not null references auth.users(id),reservation_id uuid not null unique references public.stayz_reservations(id),
 amount numeric not null check(amount>=0),created_at timestamptz not null default now(),primary key(promo_id,user_id)
);
alter table public.stayz_promotions enable row level security;
alter table public.stayz_promo_redemptions enable row level security;
revoke all on public.stayz_promotions,public.stayz_promo_redemptions from anon,authenticated;
create function public.stayz_admin_promotions()
returns jsonb language plpgsql stable security definer set search_path='' as $$begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','view') then raise exception 'Not authorized';end if;
 return(select coalesce(jsonb_agg(to_jsonb(p) order by p.updated_at desc),'[]') from(select p.*,(select count(*) from public.stayz_promo_redemptions where promo_id=p.id) uses from public.stayz_promotions p order by p.updated_at desc limit 500)p);
end $$;
create function public.stayz_admin_save_promotion(p_id uuid,p_code text,p_listing uuid,p_percent numeric,p_starts timestamptz,p_ends timestamptz,p_max integer,p_active boolean)
returns uuid language plpgsql security definer set search_path='' as $$declare pid uuid;begin
 if auth.uid() is null or not public.wantiss_has_permission('ecosystem','edit') or not public.wantiss_has_permission('finance','edit') then raise exception 'Not authorized';end if;
 if p_code is null or upper(trim(p_code)) !~ '^[A-Z0-9]{3,24}$' or p_percent is null or not(p_percent>0 and p_percent<=100) or p_starts is null or p_ends is null or p_ends<=p_starts or p_max is null or p_max not between 1 and 100000 or p_active is null then raise exception 'Invalid promotion'; end if;
 if p_id is not null then
  perform 1 from public.stayz_promotions where id=p_id for update;
  if not found then raise exception 'Promotion unavailable'; end if;
  if p_max<(select count(*) from public.stayz_promo_redemptions where promo_id=p_id) then raise exception 'Maximum below existing redemptions';end if;
 end if;
 insert into public.stayz_promotions(id,code,listing_id,percent,starts_at,ends_at,max_uses,active)
 values(coalesce(p_id,gen_random_uuid()),upper(trim(p_code)),p_listing,p_percent,p_starts,p_ends,p_max,p_active)
 on conflict(id) do update set code=excluded.code,listing_id=excluded.listing_id,percent=excluded.percent,starts_at=excluded.starts_at,ends_at=excluded.ends_at,max_uses=excluded.max_uses,active=excluded.active,updated_at=now() returning id into pid;
 insert into public.stayz_operations_audit(actor,action,record_id,details) values(auth.uid(),'promotion_saved',pid,jsonb_build_object('code',upper(trim(p_code)),'percent',p_percent,'active',p_active));
 return pid;
end $$;

-- Keep the existing quote contract for clients with no code; the extra argument is explicit.
create function public.stayz_prepare_quote(p_listing uuid,p_mode text,p_start timestamptz,p_end timestamptz,p_guests integer,p_room text,p_breakfast boolean,p_promo text)
returns jsonb language plpgsql security definer set search_path='' as $$
declare result jsonb; q public.stayz_checkout_quotes%rowtype;p public.stayz_promotions%rowtype;discount numeric;tax numeric;total numeric;
begin
 result:=public.stayz_prepare_quote(p_listing,p_mode,p_start,p_end,p_guests,p_room,p_breakfast);
 if nullif(trim(p_promo),'') is null then return result;end if;
 select * into p from public.stayz_promotions where code=upper(trim(p_promo)) and active and now()>=starts_at and now()<ends_at and (listing_id is null or listing_id=p_listing);
 if not found or exists(select 1 from public.stayz_promo_redemptions where promo_id=p.id and user_id=auth.uid()) or (select count(*) from public.stayz_promo_redemptions where promo_id=p.id)>=p.max_uses then raise exception 'Promotion unavailable';end if;
 select * into strict q from public.stayz_checkout_quotes where id=(result->>'id')::uuid;
 discount:=round((q.quote->>'base')::numeric*p.percent/100,2);
 select round(((q.quote->>'base')::numeric-discount+(q.quote->>'cleaning')::numeric)*tax_percent/100,2) into tax from public.stayz_listings where id=p_listing;
 total:=(q.quote->>'base')::numeric-discount+(q.quote->>'cleaning')::numeric+tax;
 if total<=0 then raise exception 'Promotion leaves no payable amount';end if;
 result:=result||jsonb_build_object('discount',discount,'tax',tax,'total',total,'promoCode',p.code,'lines',jsonb_build_array(jsonb_build_object('label','Stay','amount',q.quote->'base'),jsonb_build_object('label','Promotion '||p.code,'amount',-discount,'negative',true),jsonb_build_object('label','Cleaning fee','amount',q.quote->'cleaning'),jsonb_build_object('label','Tax','amount',tax)));
 update public.stayz_checkout_quotes set quote=result,input=input||jsonb_build_object('promoId',p.id,'promoVersion',p.updated_at) where id=q.id;
 return result;
end $$;
create function stayz_private.claim_promo(p_quote uuid,p_reservation uuid)
returns void language plpgsql security invoker set search_path='' as $$
declare q public.stayz_checkout_quotes%rowtype;p public.stayz_promotions%rowtype;
begin
 select * into strict q from public.stayz_checkout_quotes where id=p_quote;
 select * into p from public.stayz_promotions where id=(q.input->>'promoId')::uuid for update;
 if not found or not p.active or p.updated_at is distinct from(q.input->>'promoVersion')::timestamptz or now()<p.starts_at or now()>=p.ends_at
 or (select count(*) from public.stayz_promo_redemptions where promo_id=p.id)>=p.max_uses then raise exception 'Promotion unavailable';end if;
 insert into public.stayz_promo_redemptions(promo_id,user_id,reservation_id,amount)values(p.id,q.user_id,p_reservation,(q.quote->>'discount')::numeric);
end $$;
revoke all on function stayz_private.claim_promo(uuid,uuid) from public,anon,authenticated;
revoke all on function public.stayz_admin_promotions(),public.stayz_admin_save_promotion(uuid,text,uuid,numeric,timestamptz,timestamptz,integer,boolean),public.stayz_prepare_quote(uuid,text,timestamptz,timestamptz,integer,text,boolean,text) from public,anon;
grant execute on function public.stayz_admin_promotions(),public.stayz_admin_save_promotion(uuid,text,uuid,numeric,timestamptz,timestamptz,integer,boolean),public.stayz_prepare_quote(uuid,text,timestamptz,timestamptz,integer,text,boolean,text) to authenticated;
notify pgrst,'reload schema';


-- Validated release stage: 20261113094313_stayz_review_photo_retention.sql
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


-- Validated release stage: 20261128173312_stayz_room_type_inventory.sql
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

