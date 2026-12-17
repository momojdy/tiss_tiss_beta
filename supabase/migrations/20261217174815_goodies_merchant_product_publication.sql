-- Allow the existing Goodies availability action to publish an eligible draft.
-- There is no backfill. Store admission, buyer visibility and payments are independent.
alter table public.goodies_products add column merchant_published_at timestamptz;

comment on column public.goodies_products.merchant_published_at is
  'Timestamp of merchant publication for the current listing content. Approved remains the catalogue-compatible state; staff review metadata is separate.';

create or replace function public.goodies_products_enforce_update_moderation()
returns trigger language plpgsql security definer
set search_path to ''
as $function$
declare
  v_content_changed boolean;
begin
  if coalesce(new.restriction,'none')='alcohol' or concat_ws(' ',new.name,new.description) ~*
    '(alcohol|alcool|liquor|rhum|clairin|barbancourt|whisk|vodka|tequila|cognac|brandy|\mbeer|bi[èe]re|\mwine|champagne|cocktail)' then
    raise exception 'Alcohol products are prohibited on Wantiss' using errcode='22023';
  end if;
  if auth.uid() is null then return new; end if;
  if new.business_id is distinct from old.business_id then
    raise exception 'A product cannot be transferred between businesses' using errcode='42501';
  end if;

  begin
    perform public.goodies_admin_assert();
    return new;
  exception when insufficient_privilege then
    null;
  end;

  v_content_changed := (new.name,new.description,new.price,new.emoji,new.aisle,new.photo_url,new.photo_urls,new.restriction)
    is distinct from (old.name,old.description,old.price,old.emoji,old.aisle,old.photo_url,old.photo_urls,old.restriction);

  -- Only the availability RPC may set this column for a signed-in merchant.
  if new.merchant_published_at is distinct from old.merchant_published_at then
    if not v_content_changed and old.review_status='pending' and new.review_status='approved'
       and new.merchant_published_at is not null and new.is_available and new.stock>0
       and private.goodies_merchant_can_operate(old.business_id)
       and (new.review_note,new.reviewed_by,new.reviewed_at) is not distinct from (old.review_note,old.reviewed_by,old.reviewed_at) then
      return new;
    end if;
    raise exception 'Product publication metadata is protected' using errcode='42501';
  end if;
  if (new.review_status,new.review_note,new.reviewed_by,new.reviewed_at)
     is distinct from (old.review_status,old.review_note,old.reviewed_by,old.reviewed_at) then
    raise exception 'Only Wantiss administrators can change product review metadata' using errcode='42501';
  end if;

  if v_content_changed and old.review_status<>'rejected' then
    new.review_status:='pending';
    new.review_note:=null;
    new.reviewed_by:=null;
    new.reviewed_at:=null;
    new.merchant_published_at:=null;
  end if;
  if new.review_status<>'approved' then new.is_available:=false; end if;
  return new;
end;
$function$;

revoke insert (merchant_published_at), update (merchant_published_at)
on public.goodies_products from public, anon, authenticated;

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
