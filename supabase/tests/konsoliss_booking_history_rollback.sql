begin;
set local lock_timeout='2s';
set local statement_timeout='8s';
do $verify$
declare customer uuid:=gen_random_uuid(); staff uuid:=gen_random_uuid(); actor uuid;
begin
 insert into auth.users(id,aud,role,email,email_confirmed_at,raw_app_meta_data,raw_user_meta_data)
 select id,'authenticated','authenticated','ks-history-'||id||'@example.invalid',now(),'{}','{}' from unnest(array[staff,customer]) id;
 insert into public.wantiss_admin_staff(user_id,display_name,role,status) values(staff,'History rollback','super_admin','active');
 foreach actor in array array[customer,staff] loop
  perform set_config('request.jwt.claim.sub',actor::text,true);
  set local role authenticated;
  if auth.uid() is distinct from actor then raise exception 'Invalid test session';end if;
  perform p.id,c.tracking_number,d.original_due_at from public.konsoliss_consignment_pieces p
    left join public.konsoliss_piece_carrier_records c on c.piece_id=p.id
    left join public.konsoliss_lot_delivery_commitments d on d.piece_id=p.id
    where p.customer_id=customer order by p.created_at desc,p.id desc limit 101;
  if found then raise exception 'Unexpected fixture records';end if;
  perform id,order_id,description,status,decision_note,created_at from public.konsoliss_customer_service_requests
   where customer_id=customer order by created_at desc,id desc limit 51;
  if found then raise exception 'Unexpected requests';end if;
  if actor=customer then
   if exists(select from public.konsoliss_customer_service_requests where customer_id<>actor)
    or exists(select from public.konsoliss_consignment_pieces where customer_id<>actor)
    or exists(select from public.konsoliss_piece_carrier_records where customer_id<>actor)
    or exists(select from public.konsoliss_lot_delivery_commitments)
   then raise exception 'Unrelated history visible';end if;
   perform public.konsoliss_warehouse_list(false,100,0);
   perform public.konsoliss_warehouse_list(false,1,100);
   begin
    perform public.konsoliss_warehouse_list(true,1,0);
    raise exception 'Customer accessed staff inventory';
   exception when insufficient_privilege then null;end;
  else
   perform public.konsoliss_warehouse_list(true,1,0);
  end if;
  reset role;
 end loop;
end $verify$;
rollback;
