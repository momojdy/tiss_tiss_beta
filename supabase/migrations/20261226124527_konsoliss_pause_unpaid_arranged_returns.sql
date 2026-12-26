-- Suspension applies to new requests and unpaid quotes/payments. Previously paid returns retain their release path.
CREATE OR REPLACE FUNCTION public.konsoliss_warehouse_pay_return(p_return uuid, p_expected_cents integer)
 RETURNS uuid
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r private.konsoliss_supplier_returns%rowtype; p public.konsoliss_consignment_pieces%rowtype; tx uuid; total integer;
begin
 if auth.uid() is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 select * into r from private.konsoliss_supplier_returns where id=p_return and customer_id=auth.uid() for update;
 if not found then raise exception 'RETURN_NOT_FOUND' using errcode='P0002';end if;
 total:=r.service_cents+r.shipping_cents;
 if p_expected_cents is null or total is null or p_expected_cents<>total then raise exception 'RETURN_PRICE_CHANGED' using errcode='40001';end if;
 if r.status in('paid','released') then return r.wallet_transaction_id;end if;
 if r.status<>'quoted' then raise exception 'RETURN_NOT_QUOTED' using errcode='55000';end if;
 if r.mode='arranged' and not exists(select 1 from private.konsoliss_return_policy where singleton and arranged_enabled) then raise exception 'WANTISS_RETURN_SHIPPING_UNAVAILABLE' using errcode='55000';end if;
 select * into p from public.konsoliss_consignment_pieces where id=r.piece_id for update;
 if p.warehouse_returned_at is not null or p.measured_kg is distinct from r.measured_kg or r.service_cents<>private.konsoliss_return_fee(p.measured_kg) or not private.konsoliss_warehouse_piece_unallocated(p.id,p.customer_id) then raise exception 'RETURN_PACKAGE_CHANGED' using errcode='55000';end if;
 if r.mode='customer_courier' and (p.receipt_identity is null or not exists(select 1 from private.konsoliss_return_policy where singleton and pickup_hours is not null and pickup_contact is not null)
  or not exists(select 1 from public.konsoliss_piece_carrier_records t join private.konsoliss_warehouses w on w.id=t.warehouse_id where t.piece_id=p.id and t.status='carrier_accepted')) then raise exception 'PICKUP_NOT_CONFIGURED' using errcode='55000';end if;
 perform private.lock_wallet_account_access(auth.uid());
 if private.wallet_account_access(auth.uid())<>'active' then raise exception 'WALLET_NOT_ACTIVE' using errcode='42501';end if;
 update public.wallets set balance=balance-total::numeric/100,updated_at=now() where user_id=auth.uid() and balance::text not in('NaN','Infinity','-Infinity') and balance>=total::numeric/100;
 if not found then raise exception 'INSUFFICIENT_WALLET_BALANCE' using errcode='55000';end if;
 insert into public.wallet_transactions(user_id,amount,wallet_amount,wallet_currency,status,description,feature_name,activity_type,direction,reference_id,metadata)
 values(auth.uid(),total::numeric/100,total::numeric/100,'USD','completed','Konsoliss supplier return','Konsoliss','konsoliss_supplier_return','debit',r.id::text,jsonb_build_object('return_id',r.id,'service_cents',r.service_cents,'shipping_cents',r.shipping_cents)) returning id into tx;
 update private.konsoliss_supplier_returns set status='paid',wallet_transaction_id=tx,paid_at=now(),updated_at=now() where id=r.id;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.return_paid','consignment_piece',r.piece_id::text,jsonb_build_object('return',r.id,'wallet_tx',tx,'amount_cents',total));
 return tx;
end $function$;

CREATE OR REPLACE FUNCTION public.konsoliss_warehouse_quote_return(p_return uuid, p_shipping_cents integer, p_evidence text)
 RETURNS void
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare r private.konsoliss_supplier_returns%rowtype;
begin
 if not private.konsoliss_warehouse_staff() then raise exception 'STAFF_REQUIRED' using errcode='42501';end if;
 select * into r from private.konsoliss_supplier_returns where id=p_return for update;
 if not found or r.status not in('requested','quoted') then raise exception 'RETURN_NOT_QUOTABLE' using errcode='55000';end if;
 if r.mode='arranged' and not exists(select 1 from private.konsoliss_return_policy where singleton and arranged_enabled) then raise exception 'WANTISS_RETURN_SHIPPING_UNAVAILABLE' using errcode='55000';end if;
 if p_shipping_cents is null or p_shipping_cents<0 or p_shipping_cents>10000000 or (r.mode='customer_courier' and p_shipping_cents<>0) or (r.mode='arranged' and p_shipping_cents<=0) or length(trim(coalesce(p_evidence,'')))<10 then raise exception 'SHIPPING_COST_OR_PREPAID_COURIER_EVIDENCE_REQUIRED' using errcode='22023';end if;
 update private.konsoliss_supplier_returns set status='quoted',shipping_cents=p_shipping_cents,shipping_evidence=trim(p_evidence),updated_at=now() where id=r.id;
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(auth.uid(),'warehouse.return_quoted','consignment_piece',r.piece_id::text,jsonb_build_object('return',r.id,'shipping_cents',p_shipping_cents,'evidence',p_evidence));
end $function$;
