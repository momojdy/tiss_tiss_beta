create table private.konsoliss_consolidation_preferences(
 order_id uuid primary key references public.konsoliss_booking_orders(id) on delete cascade,
 automatic boolean not null default true, updated_at timestamptz not null default now()
);
alter table private.konsoliss_consolidation_preferences enable row level security;
revoke all on private.konsoliss_consolidation_preferences from public,anon,authenticated;

-- Reuse authoritative paid rights and the same attributed-volume calculation as warehouse intake.
create function private.konsoliss_load_used(p_order uuid,p_owner uuid) returns numeric
language sql stable set search_path='' as $$
 select coalesce(sum(coalesce(p.measured_cbm,p.declared_cbm)),0)
 from public.konsoliss_consignment_pieces p
 where p.order_id=p_order and p.customer_id=p_owner and p.warehouse_returned_at is null
 and not exists(select 1 from public.konsoliss_piece_carrier_records t where t.piece_id=p.id and t.status='rejected')
$$;
create function private.konsoliss_load_bucket(p_piece uuid,p_owner uuid) returns text
language plpgsql stable set search_path='' as $$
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
 if not coalesce((select automatic from private.konsoliss_consolidation_preferences where order_id=p.order_id),true) then return 'paused';end if;
 return 'ready';
end $$;
create function public.konsoliss_my_load_items() returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();result jsonb;
begin
 if actor is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 select coalesce(jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id),'[]'::jsonb) into result from (
 select b.id,b.created_at,q.country,q.region,q.shipping_mode,q.delivery,
 private.konsoliss_active_paid_cbm(b.id,actor) purchased_cbm,
 private.konsoliss_load_used(b.id,actor) used_cbm,
 greatest(0,private.konsoliss_active_paid_cbm(b.id,actor)-private.konsoliss_load_used(b.id,actor)) remaining_cbm,
 coalesce(pref.automatic,true) automatic,
 (select min(r.tracking_due_at) from public.konsoliss_rights_balance r where r.order_id=b.id and r.customer_id=actor and r.active_cbm>0) tracking_due_at,
 (select coalesce(jsonb_object_agg(z.bucket,jsonb_build_object('count',z.n,'cbm',z.cbm)),'{}'::jsonb) from (
 select private.konsoliss_load_bucket(p.id,actor) bucket,count(*) n,sum(coalesce(p.measured_cbm,p.declared_cbm,0)) cbm
 from public.konsoliss_consignment_pieces p where p.order_id=b.id and p.customer_id=actor group by 1
 ) z where z.bucket<>'excluded') buckets
 from public.konsoliss_booking_orders b join public.konsoliss_booking_quotes q on q.id=b.quote_id
 left join private.konsoliss_consolidation_preferences pref on pref.order_id=b.id
 where b.customer_id=actor and private.konsoliss_active_paid_cbm(b.id,actor)>0
 ) x;
 return result;
end $$;
create function public.konsoliss_set_automatic_consolidation(p_order uuid,p_automatic boolean) returns boolean
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid(); old boolean;
begin
 if actor is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 if p_automatic is null then raise exception 'INVALID_PREFERENCE' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended('konsoliss-return-owner:'||actor::text,0));
 perform 1 from public.konsoliss_booking_orders where id=p_order and customer_id=actor for update;
 if not found or private.konsoliss_active_paid_cbm(p_order,actor)<=0 then raise exception 'BOOKING_UNAVAILABLE' using errcode='42501';end if;
 select automatic into old from private.konsoliss_consolidation_preferences where order_id=p_order;
 if coalesce(old,true)=p_automatic then return p_automatic;end if;
 insert into private.konsoliss_consolidation_preferences(order_id,automatic) values(p_order,p_automatic) on conflict(order_id) do update set automatic=excluded.automatic,updated_at=now();
 insert into public.konsoliss_booking_audit(actor_id,operation,target_type,target_id,payload) values(actor,'consolidation.preference','booking_order',p_order::text,jsonb_build_object('automatic',p_automatic));
 return p_automatic;
end $$;
-- No automatic physical staging: enforce the preference and eligibility on new allocations.
create function private.konsoliss_load_stage_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if private.konsoliss_load_bucket(new.piece_id,new.customer_id)<>'ready' then raise exception 'CONSOLIDATION_NOT_READY' using errcode='55000';end if;
 return new;
end $$;
create trigger konsoliss_load_stage_guard before insert on private.konsoliss_warehouse_allocations for each row execute function private.konsoliss_load_stage_guard();
create function public.konsoliss_load_warehouse_list(p_order uuid,p_bucket text,p_limit integer,p_offset integer) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare actor uuid:=auth.uid();base jsonb;rows jsonb;
begin
 if actor is null then raise exception 'SIGN_IN_REQUIRED' using errcode='28000';end if;
 if p_bucket is null or p_bucket not in ('ready','processing','payment','allocated','incoming','returning','paused') or p_limit is null or p_limit not between 1 and 100 or p_offset is null or p_offset<0 then raise exception 'INVALID_FILTER' using errcode='22023';end if;
 if not exists(select 1 from public.konsoliss_booking_orders b where b.id=p_order and b.customer_id=actor) then raise exception 'BOOKING_UNAVAILABLE' using errcode='42501';end if;
 base:=public.konsoliss_warehouse_list(false,1,0);
 select coalesce(jsonb_agg(v.item order by p.created_at desc,p.id),'[]'::jsonb) into rows from (
 select id,created_at from public.konsoliss_consignment_pieces where order_id=p_order and customer_id=actor and private.konsoliss_load_bucket(id,actor)=p_bucket order by created_at desc,id limit p_limit offset p_offset
 ) p cross join lateral jsonb_array_elements(private.konsoliss_warehouse_projection(actor,false,p.id,1,0)) v(item);
 return jsonb_set(base,'{packages}',rows);
end $$;
revoke all on function private.konsoliss_load_used(uuid,uuid),private.konsoliss_load_bucket(uuid,uuid),private.konsoliss_load_stage_guard() from public,anon,authenticated;
revoke all on function public.konsoliss_my_load_items(),public.konsoliss_set_automatic_consolidation(uuid,boolean),public.konsoliss_load_warehouse_list(uuid,text,integer,integer) from public,anon;
grant execute on function public.konsoliss_my_load_items(),public.konsoliss_set_automatic_consolidation(uuid,boolean),public.konsoliss_load_warehouse_list(uuid,text,integer,integer) to authenticated;
