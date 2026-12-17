-- Drafts and deliberate merchant publications require no staff action.
-- Keep messages for actual staff restrictions and restorations.
create or replace function private.goodies_product_review_notifications()
returns trigger language plpgsql security definer
set search_path to ''
as $function$
begin
  if tg_op='INSERT' then return new; end if;
  if new.review_status is not distinct from old.review_status or new.reviewed_by is null then return new; end if;
  if new.review_status in ('approved','rejected') then
    insert into public.notifications(user_id,title,body,notification_type,feature_name,destination,metadata)
    select bm.user_id,
      case when new.review_status='approved' then 'Goodies listing restored' else 'Goodies listing restricted' end,
      left(new.name||case when new.review_status='approved' then ' is available for your store.' else ' was restricted. '||coalesce(new.review_note,'') end,1000),
      'goodies_vendor_product_review','Goodies','business_goodies_products',
      jsonb_build_object('business_id',new.business_id,'product_id',new.id,'feature','Goodies','page','goodiesProducts')
    from public.business_members bm where bm.business_id=new.business_id;
  end if;
  return new;
end;
$function$;
