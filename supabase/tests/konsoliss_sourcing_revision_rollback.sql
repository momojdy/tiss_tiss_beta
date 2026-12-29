-- Run in a single rollback transaction. Only unpaid reviews. Never call a payment, provider or settlement function.
begin;
set local lock_timeout='2s';
do $qa$
declare customer uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid(); outsider uuid:=gen_random_uuid();
 r jsonb; rid uuid; q jsonb; first_id uuid; rev integer; change_id uuid; n integer; decision text;
 brief jsonb:='[{"title":"Rollback bags","quantity":2,"source":"https://detail.1688.com/offer/123.html"}]';
 lines jsonb:='[{"index":0,"title":"Rollback only","quantity":2,"sku":"XL","supplier_url":"https://detail.1688.com/offer/123.html","source_price":"Rollback evidence","usd_cents":4010}]';
 expiry timestamptz:=now()+interval '1 day';
begin
 select revision into strict rev from public.konsoliss_sourcing_pricing where id and not wallet_enabled and commission_bps=500 and minimum_cents=200;
 insert into auth.users(id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 select u,'authenticated','authenticated','ks-rollback-'||u||'@example.invalid',now(),'{}','{}' from unnest(array[customer,staff,outsider]) u;
 insert into public.wantiss_admin_staff(user_id,display_name,role,status) values(staff,'Rollback only','super_admin','active');
 foreach decision in array array['approve','reject'] loop
  perform set_config('request.jwt.claim.sub',customer::text,true);
  set local role authenticated;
  r:=public.konsoliss_sourcing_submit_v2(gen_random_uuid(),'buy',brief,'','','konsoliss',null);
  rid:=(r->>'id')::uuid;
  begin
   perform public.konsoliss_sourcing_offer(rid,1,'Rollback',lines,1000,201,'Test price','Rollback verified scope',expiry,rev);
   raise exception 'Customer offer accepted';
  exception when insufficient_privilege then null;end;
  perform set_config('request.jwt.claim.sub',staff::text,true);
  begin
   perform public.konsoliss_sourcing_offer(rid,1,'Rollback',lines,1000,201,'Test price','Rollback verified scope',expiry,rev+1);
   raise exception 'Stale rate accepted';
  exception when sqlstate '40001' then if sqlerrm<>'PRICING_CHANGED' then raise;end if;end;
  begin
   perform public.konsoliss_sourcing_offer(rid,1,'Rollback',lines,1000,200,'Test price','Rollback verified scope',expiry,rev);
   raise exception 'Mismatched fee accepted';
  exception when sqlstate '40001' then if sqlerrm<>'REVIEWED_FEE_CHANGED' then raise;end if;end;
  reset role;
  if exists(select from public.konsoliss_sourcing_offers where request_id=rid) or
   exists(select from public.notifications where user_id=customer and metadata->>'request_id'=rid::text and metadata?'offer_id')
   then raise exception 'Failed quotation left a record';end if;
  set local role authenticated;
  q:=public.konsoliss_sourcing_offer(rid,1,'Verified bags',lines,1000,201,'Test price','Rollback verified scope',expiry,rev);
  first_id:=(q->>'id')::uuid;
  if (q->>'total_usd_cents')::int is distinct from 5211 then raise exception 'Incorrect half-cent commission or delivery base';end if;
  perform set_config('request.jwt.claim.sub',customer::text,true);
  perform public.konsoliss_sourcing_transition(rid,2,'select_offer',first_id,null);
  perform set_config('request.jwt.claim.sub',staff::text,true);
  perform public.konsoliss_sourcing_hold_supplier(rid,3,'Rollback price or stock change');
  q:=public.konsoliss_sourcing_offer(rid,4,'Revised bags',jsonb_set(lines,'{0,usd_cents}','5000'),1000,250,'Test price','Revised verified scope',expiry,rev);
  reset role;
  select id into strict change_id from public.konsoliss_sourcing_changes where request_id=rid and status='awaiting_approval'
    and prior_offer_id=first_id and revised_offer_id=(q->>'id')::uuid and old_total_cents=5211 and new_total_cents=6250 and delta_cents=1039;
  if not exists(select from public.konsoliss_sourcing_payments where request_id=rid and status='awaiting_payment' and amount_cents=5211 and offer_id=first_id)
    or not exists(select from public.konsoliss_sourcing_offers where id=first_id and withdrawn_at is not null) then raise exception 'Unapproved change affected original amount';end if;
  set local role authenticated;
  perform set_config('request.jwt.claim.sub',outsider::text,true);
  begin
   perform public.konsoliss_sourcing_decide_change(rid,5,change_id,decision);
   raise exception 'Wrong owner accepted';
  exception when insufficient_privilege then null;end;
  perform set_config('request.jwt.claim.sub',customer::text,true);
  r:=public.konsoliss_sourcing_decide_change(rid,5,change_id,decision);
  begin
   perform public.konsoliss_sourcing_decide_change(rid,5,change_id,decision);
   raise exception 'Duplicate decision accepted';
  exception when sqlstate '40001' then null;end;
  reset role;
  select count(*) into n from public.konsoliss_sourcing_payments where request_id=rid;
  if n<>1 or exists(select from public.konsoliss_sourcing_payments where request_id=rid and wallet_transaction_id is not null) then raise exception 'Unexpected payment mutation';end if;
  if decision='approve' then
   if r->>'selected_offer_id' is distinct from q->>'id' or not exists(select from public.konsoliss_sourcing_payments where request_id=rid and amount_cents=6250 and status='awaiting_payment' and offer_id=(q->>'id')::uuid) then raise exception 'Approved revision mismatch';end if;
  elsif r->>'status' is distinct from 'cancelled' or not exists(select from public.konsoliss_sourcing_payments where request_id=rid and status='cancelled') then raise exception 'Unpaid rejection not closed';end if;
 end loop;
end $qa$;
rollback;
