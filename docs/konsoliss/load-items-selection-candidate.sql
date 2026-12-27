create table private.konsoliss_load_selections(piece_id uuid primary key references public.konsoliss_consignment_pieces(id) on delete cascade,order_id uuid not null references public.konsoliss_booking_orders(id) on delete cascade,customer_id uuid not null,selected_at timestamptz not null default now());
alter table private.konsoliss_load_selections enable row level security;
revoke all on private.konsoliss_load_selections from public,anon,authenticated;
CREATE OR REPLACE FUNCTION private.konsoliss_load_bucket(p_piece uuid, p_owner uuid)
 RETURNS text
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare p public.konsoliss_consignment_pieces%rowtype; v_status text; v_add integer; v_paid numeric;
begin
 select * into p from public.konsoliss_consignment_pieces where id=p_piece and customer_id=p_owner;
 if not found or p.warehouse_returned_at is not null or exists(select 1 from public.konsoliss_piece_carrier_records t where t.piece_id=p.id and t.status='rejected') then return 'excluded';end if;
 if exists(select 1 from private.konsoliss_warehouse_allocations a where a.piece_id=p.id and a.customer_id=p_owner) then return 'allocated';end if;
 if exists(select 1 from private.konsoliss_supplier_returns r where r.piece_id=p.id and r.status in ('requested','quoted','paid')) then return 'returning';end if;
 if p.received_at is null then return 'incoming';end if;
 select status,additional_cents into v_status,v_add from public.konsoliss_cargo_customs_decisions where piece_id=p.id order by decision_version desc limit 1;
 if (private.konsoliss_warehouse_storage_totals(p.id)->>'due_cents')::bigint>0 or exists(select 1 from private.konsoliss_warehouse_service_orders s where s.piece_id=p.id and s.customer_id=p_owner and s.status='quoted' and s.quoted_cents>0) then return 'payment';end if;
 if v_status='approved' and v_add>0 then return 'processing';end if;
 v_paid:=private.konsoliss_active_paid_cbm(p.order_id,p_owner);
 if p.measured_cbm is null or p.measured_cbm<=0 or p.measured_cbm>68 or p.measured_kg is null or p.measured_kg<=0 or p.measured_kg>80000 or v_paid<=0 or private.konsoliss_load_used(p.order_id,p_owner)>v_paid
 or v_status is distinct from 'approved' or v_add is distinct from 0
 or exists(select 1 from private.konsoliss_warehouse_piece_ops o where o.piece_id=p.id and (o.verification_status='requested' or o.repack_status='requested'))
 or exists(select 1 from private.konsoliss_warehouse_service_orders s where s.piece_id=p.id and s.customer_id=p_owner and s.status not in ('completed','cancelled','refunded'))
 or not exists(select 1 from public.konsoliss_booking_orders b join public.konsoliss_booking_quotes q on q.id=b.quote_id join public.konsoliss_booking_routes r on r.code=q.route_code and r.service_verified where b.id=p.order_id and b.customer_id=p_owner)
 then return 'processing';end if;
 if not coalesce((select automatic from private.konsoliss_consolidation_preferences where order_id=p.order_id),true) and not exists(select 1 from private.konsoliss_load_selections s where s.piece_id=p.id and s.order_id=p.order_id and s.customer_id=p_owner) then return 'paused';end if;
 return 'ready';
end $function$
;
CREATE OR REPLACE FUNCTION public.konsoliss_set_automatic_consolidation(p_order uuid, p_automatic boolean)
 RETURNS boolean
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid(); old boolean;
begin
 if actor is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 if p_automatic is null then raise exception 'INVALID_PREFERENCE' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('konsoliss-return-owner:'||actor::text,0));
 perform 1 from public.konsoliss_booking_orders where id=p_order and customer_id=actor for update;
 if not found or private.konsoliss_active_paid_cbm(p_order,actor)<=0 then raise exception 'BOOKING_UNAVAILABLE' using errcode='42501';end if;
 select automatic into old from private.konsoliss_consolidation_preferences where order_id=p_order;
 if coalesce(old,true)=p_automatic then return p_automatic;end if;
 delete from private.konsoliss_load_selections where order_id=p_order and customer_id=actor;
 insert into private.konsoliss_consolidation_preferences(order_id,automatic) values(p_order,p_automatic) on conflict(order_id) do update set automatic=excluded.automatic,updated_at=now();
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(actor,'consolidation.preference','booking_order',p_order::text,jsonb_build_object('automatic',p_automatic));
 return p_automatic;
end $function$
;
create function public.konsoliss_load_item_rows(p_order uuid,p_filter text,p_query text,p_limit integer,p_offset integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid(); result jsonb;
begin
 if actor is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 if p_filter is null or p_filter not in ('all','ready','processing','incoming','returned','payment','allocated','paused','returning') or p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset<0 or length(coalesce(p_query,''))>150 then raise exception 'INVALID_FILTER' using errcode='22023';end if;
 if not exists(select 1 from public.konsoliss_booking_orders b where b.id=p_order and b.customer_id=actor) then raise exception 'BOOKING_UNAVAILABLE' using errcode='42501';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into result from (
 select p.id,p.created_at,p.piece_reference as reference,coalesce(p.description,p.piece_reference) title,coalesce(p.measured_cbm,p.declared_cbm) cbm,p.measured_kg kg,k.bucket,
 exists(select 1 from private.konsoliss_load_selections s where s.piece_id=p.id and s.order_id=p_order and s.customer_id=actor) selected
 from public.konsoliss_consignment_pieces p cross join lateral (select case when p.warehouse_returned_at is not null then 'returned' else private.konsoliss_load_bucket(p.id,actor) end bucket) k
 where p.order_id=p_order and p.customer_id=actor and k.bucket<>'excluded' and (p_filter='all' or k.bucket=p_filter)
 and (coalesce(p_query,'')='' or strpos(lower(coalesce(p.description,'')||' '||p.piece_reference),lower(p_query))>0)
 order by p.created_at desc,p.id limit p_limit offset p_offset) x;
 return result;
end $$;
create function public.konsoliss_confirm_load_items(p_order uuid,p_pieces uuid[]) returns integer
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();n integer;piece uuid;
begin
 if actor is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 if p_pieces is null or cardinality(p_pieces) not between 1 and 100 or array_position(p_pieces,null) is not null then raise exception 'INVALID_SELECTION' using errcode='22023';end if;
 select count(distinct v) into n from unnest(p_pieces) v;
 if n<>cardinality(p_pieces) then raise exception 'DUPLICATE_SELECTION' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('konsoliss-return-owner:'||actor::text,0));
 perform 1 from public.konsoliss_booking_orders where id=p_order and customer_id=actor for update;
 if not found or private.konsoliss_active_paid_cbm(p_order,actor)<=0 then raise exception 'BOOKING_UNAVAILABLE' using errcode='42501';end if;
 foreach piece in array p_pieces loop
  perform 1 from public.konsoliss_consignment_pieces where id=piece and order_id=p_order and customer_id=actor for update;
  if not found then raise exception 'PACKAGE_NOT_AVAILABLE' using errcode='42501';end if;
  if private.konsoliss_load_bucket(piece,actor) not in ('ready','paused') then raise exception 'CONSOLIDATION_NOT_READY' using errcode='55000';end if;
 end loop;
 insert into private.konsoliss_load_selections(piece_id,order_id,customer_id) select v,p_order,actor from unnest(p_pieces) v on conflict(piece_id) do nothing;
 if found then insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(actor,'consolidation.selection','booking_order',p_order::text,jsonb_build_object('pieces',p_pieces));end if;
 return n;
end $$;
revoke all on function public.konsoliss_load_item_rows(uuid,text,text,integer,integer),public.konsoliss_confirm_load_items(uuid,uuid[]) from public,anon;
grant execute on function public.konsoliss_load_item_rows(uuid,text,text,integer,integer),public.konsoliss_confirm_load_items(uuid,uuid[]) to authenticated;