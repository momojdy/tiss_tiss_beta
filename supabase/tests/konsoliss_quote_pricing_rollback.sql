-- Isolated Buy for Me quotations only. No wallet, purchase or payment mutation.
begin;
do $audit$
declare c uuid:=gen_random_uuid(); s uuid:=gen_random_uuid(); k uuid; r jsonb; q jsonb; test_request uuid; line jsonb; subtotal integer; expected integer;
 items jsonb:='[{"title":"Rollback merchandise","source":"https://detail.1688.com/offer/123.html","quantity":2}]';
begin
 if not exists(select 1 from public.konsoliss_sourcing_pricing where id and not wallet_enabled and commission_bps=500 and minimum_cents=200)
 then raise exception 'Check approved pricing or checkout state';end if;
 insert into auth.users(id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 select u,'authenticated','authenticated','ks-rollback-'||u||'@example.invalid',now(),'{}','{}' from unnest(array[c,s]) u;
 insert into public.wantiss_admin_staff(user_id,display_name,role,status) values(s,'Rollback test','super_admin','active');
 for subtotal,expected in select * from (values (1,200),(4000,200),(4009,200),(4010,201),(10000,500)) v(amount,fee)
 loop
  k:=gen_random_uuid();
  perform set_config('request.jwt.claim.sub',c::text,true);
  r:=public.konsoliss_sourcing_submit_v2(k,'buy',items,'','','konsoliss',null);
  test_request:=(r->>'id')::uuid;
  if test_request is null or public.konsoliss_sourcing_submit_v2(k,'buy',items,'','','konsoliss',null)->>'id' is distinct from test_request::text then raise exception 'Duplicate submission';end if;
  begin
   perform public.konsoliss_sourcing_submit_v2(k,'buy',jsonb_set(items,'{0,quantity}','3'),'','','konsoliss',null);
   raise exception 'Changed retry accepted';
  exception when sqlstate '22023' then null;end;
  line:=jsonb_build_array(jsonb_build_object('index',0,'title','Rollback only','supplier_url',items->0->>'source','sku','rollback-sku','quantity',2,'source_price','Test price','usd_cents',subtotal));
  begin
   perform public.konsoliss_sourcing_offer(test_request,1,'Rollback quotation',line,1000,0,'Test price','Rollback verified quotation',now()+interval '1 day');
   raise exception 'Customer quotation accepted';
  exception when sqlstate '42501' then null;end;
  perform set_config('request.jwt.claim.sub',s::text,true);
  begin
   perform public.konsoliss_sourcing_offer(test_request,1,'Rollback quotation',jsonb_set(line,'{0,quantity}','3'),1000,0,'Test price','Rollback verified quotation',now()+interval '1 day');
   raise exception 'Changed quantity accepted';
  exception when sqlstate '22023' then null;end;
  q:=public.konsoliss_sourcing_offer(test_request,1,'Rollback quotation',line,1000,0,'Test price','Rollback verified quotation',now()+interval '1 day');
  if (select count(*) from public.notifications where user_id=c and metadata->>'request_id'=test_request::text
   and metadata->>'offer_id'=q->>'id' and notification_type='konsoliss_sourcing_updated')<>1 then raise exception 'Quotation notice missing or duplicated';end if;
  if not exists(select 1 from public.konsoliss_sourcing_offers o where o.request_id=test_request and o.id=(q->>'id')::uuid and o.items_usd_cents=subtotal and o.domestic_usd_cents=1000 and o.service_usd_cents=expected and o.total_usd_cents=subtotal+1000+expected)
  then raise exception 'Unexpected pricing for % cents',subtotal;end if;
  begin
   perform public.konsoliss_sourcing_offer(test_request,1,'Rollback quotation',line,1000,0,'Test price','Rollback verified quotation',now()+interval '1 day');
   raise exception 'Stale revision accepted';
  exception when sqlstate '40001' then null;end;
  if subtotal=10000 then
   perform public.konsoliss_sourcing_offer(test_request,2,'Revised quotation',line,900,0,'Test price','Rollback verified quotation',now()+interval '1 day');
   if (select count(distinct metadata->>'offer_id') from public.notifications where user_id=c and metadata->>'request_id'=test_request::text
    and notification_type='konsoliss_sourcing_updated')<>2 then raise exception 'Quotation revisions must have separate notice targets';end if;
  end if;
 end loop;
end $audit$;
rollback;
