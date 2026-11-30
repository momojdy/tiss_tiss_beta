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
