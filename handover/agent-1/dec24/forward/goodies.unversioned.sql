begin;
set local lock_timeout='3s';
do $guard$
begin
  if to_regprocedure('private.wantiss_lock_workspace_manager(uuid)') is null
     or (select count(*) from pg_catalog.pg_proc p
         where p.pronamespace='public'::regnamespace and p.proname='goodies_vendor_save_product'
         and p.prosecdef and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='9b5173fb152b7bb27b0dea4332021138e2d690fcaad59346f37b8f2e85a26429') <> 1
  then raise exception 'Missing dependency or changed routine public.goodies_vendor_save_product'; end if;
end $guard$;
do $guard$
begin
  if to_regprocedure('private.wantiss_lock_workspace_manager(uuid)') is null
     or (select count(*) from pg_catalog.pg_proc p
         where p.pronamespace='public'::regnamespace and p.proname='goodies_vendor_set_product_availability'
         and p.prosecdef and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='c0945cc08b4e2fb3a470dc4b6fdf0dd6add94bf847caa094448df81773439494') <> 1
  then raise exception 'Missing dependency or changed routine public.goodies_vendor_set_product_availability'; end if;
end $guard$;
create or replace function public.goodies_vendor_save_product(
  p_business uuid, p_id uuid, p_name text, p_description text,
  p_price numeric, p_emoji text, p_stock integer, p_restriction text,
  p_photo_url text, p_photo_urls jsonb
)
returns uuid language plpgsql security definer
set search_path to 'public', 'auth', 'pg_temp'
as $body$
declare v_user uuid := auth.uid(); v_result uuid;
begin
  if v_user is null then
    raise exception 'Sign in required' using errcode='28000';
  end if;
  if p_business is null
    or not private.goodies_merchant_can_operate(p_business)
    or not exists (select 1 from public.business_members m
                   where m.business_id=p_business and m.user_id=v_user
                     and m.role in ('owner','admin')) then
    raise exception 'Only authorized store managers can edit these products' using errcode='42501';
  end if;
  if nullif(trim(coalesce(p_name,'')),'') is null or length(trim(p_name)) > 120
     or p_price is null or p_price < 0 or p_price > 100000 or round(p_price,2)<>p_price
     or p_stock is null or p_stock < 0 or p_stock > 100000
     or length(coalesce(p_description,'')) > 500
     or coalesce(p_restriction,'none') not in ('none','otc')
     or p_photo_urls is null or jsonb_typeof(p_photo_urls) <> 'array'
     or jsonb_array_length(p_photo_urls)>5 then
    raise exception 'Product details are invalid' using errcode='22023';
  end if;
  if p_id is not null then
    perform 1 from public.goodies_products where id=p_id and business_id=p_business for update;
    if not found then raise exception 'Product not found in your store' using errcode='P0002'; end if;
  end if;
  perform private.wantiss_lock_workspace_manager(p_business);
  if private.goodies_merchant_can_operate(p_business) is not true then
    raise exception 'Store access changed' using errcode='42501';
  end if;
  if p_id is null then
    insert into public.goodies_products
      (business_id,name,description,price,emoji,stock,restriction,photo_url,photo_urls,is_available)
    values
      (p_business,trim(p_name),nullif(trim(coalesce(p_description,'')),''),
       p_price,coalesce(nullif(trim(p_emoji),''),'🛍️'),p_stock,coalesce(p_restriction,'none'),
       p_photo_url,p_photo_urls,false)
    returning id into v_result;
  else
    update public.goodies_products
       set name=trim(p_name), description=nullif(trim(coalesce(p_description,'')),''),
           price=p_price, emoji=coalesce(nullif(trim(p_emoji),''),'🛍️'),
           stock=p_stock, restriction=coalesce(p_restriction,'none'),
           photo_url=p_photo_url, photo_urls=p_photo_urls,updated_at=now()
     where id=p_id and business_id=p_business
    returning id into v_result;
    if v_result is null then
      raise exception 'Product not found in your store' using errcode='P0002';
    end if;
  end if;
  return v_result;
end;
$body$;
create or replace function public.goodies_vendor_set_product_availability(
  p_business uuid, p_id uuid, p_available boolean
)
returns boolean language plpgsql security definer
set search_path to 'public', 'auth', 'pg_temp'
as $function$
declare
  v_row public.goodies_products%rowtype;
  v_available boolean := coalesce(p_available,false);
begin
  if auth.uid() is null then raise exception 'Sign in required' using errcode='28000'; end if;
  if not private.goodies_merchant_can_operate(p_business) then
    raise exception 'Only authorized store managers can change product availability' using errcode='42501';
  end if;
  select * into v_row from public.goodies_products
    where id=p_id and business_id=p_business for update;
  if not found then raise exception 'Product not found in your store' using errcode='P0002'; end if;
  perform private.wantiss_lock_workspace_manager(p_business);
  if private.goodies_merchant_can_operate(p_business) is not true then
    raise exception 'Store access changed' using errcode='42501';
  end if;
  if v_available and v_row.review_status='rejected' then
    raise exception 'This listing is restricted' using errcode='42501';
  end if;
  if v_available and v_row.stock<1 then
    raise exception 'Add stock before making this product available' using errcode='P0001';
  end if;
  if v_available and v_row.review_status='pending' then
    update public.goodies_products
      set is_available=true,review_status='approved',merchant_published_at=now(),updated_at=now()
      where id=p_id and business_id=p_business;
  elsif v_row.is_available is distinct from v_available then
    update public.goodies_products set is_available=v_available,updated_at=now()
      where id=p_id and business_id=p_business;
  end if;
  return v_available;
end;
$function$;
commit;
