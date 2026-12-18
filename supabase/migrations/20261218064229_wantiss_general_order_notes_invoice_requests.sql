-- Order-specific communication; no payment, receipt generation, settlement or delivery changes.
create table wantiss_import_private.general_order_details(
 order_id uuid primary key references wantiss_import_private.general_orders(id),
 merchant_note text check(length(merchant_note)<=500),
 invoice_state text not null default 'not_requested' check(invoice_state in ('not_requested','requested','acknowledged','declined')),
 invoice_requested_at timestamptz,
 invoice_response text check(length(invoice_response)<=500),
 invoice_responded_at timestamptz,
 updated_at timestamptz not null default now(),
 check((invoice_state='not_requested')=(invoice_requested_at is null)),
 check((invoice_state in ('acknowledged','declined'))=(invoice_responded_at is not null))
);
alter table wantiss_import_private.general_order_details enable row level security;
revoke all on wantiss_import_private.general_order_details from public,anon,authenticated,service_role;
create function public.wantiss_general_order_details(p_order_id uuid) returns jsonb
language plpgsql stable security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); o wantiss_import_private.general_orders%rowtype; d wantiss_import_private.general_order_details%rowtype;
begin
 select * into o from wantiss_import_private.general_orders where id=p_order_id;
 if not found or not (o.customer_id=u or (o.payment_state<>'unpaid' and coalesce(wantiss_import_private.general_member(o.business_id,u),false))) then raise exception 'GENERAL_ORDER_NOT_AUTHORIZED' using errcode='42501';end if;
 select * into d from wantiss_import_private.general_order_details where order_id=p_order_id;
 return jsonb_build_object('merchant_note',d.merchant_note,'invoice_state',coalesce(d.invoice_state,'not_requested'),'invoice_response',d.invoice_response,'invoice_requested_at',d.invoice_requested_at);
end $$;
create function public.wantiss_general_set_merchant_note(p_order_id uuid,p_note text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); o wantiss_import_private.general_orders%rowtype;
begin
 if p_note is null or length(btrim(p_note))>500 then raise exception 'GENERAL_NOTE_INVALID';end if;
 select * into o from wantiss_import_private.general_orders where id=p_order_id and customer_id=u for update;
 if not found or o.payment_state<>'paid' or o.state<>'awaiting_acceptance' then raise exception 'GENERAL_NOTE_UNAVAILABLE' using errcode='42501';end if;
 insert into wantiss_import_private.general_order_details(order_id,merchant_note) values(o.id,nullif(btrim(p_note),''))
 on conflict(order_id) do update set merchant_note=excluded.merchant_note,updated_at=now();
 return public.wantiss_general_order_details(o.id);
end $$;
create function public.wantiss_general_request_invoice(p_order_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); o wantiss_import_private.general_orders%rowtype; n integer;
begin
 select * into o from wantiss_import_private.general_orders where id=p_order_id and customer_id=u for update;
 if not found or o.payment_state<>'paid' or o.state not in ('awaiting_acceptance','accepted','shipped','delivered') then raise exception 'GENERAL_INVOICE_UNAVAILABLE' using errcode='42501';end if;
 insert into wantiss_import_private.general_order_details(order_id,invoice_state,invoice_requested_at) values(o.id,'requested',now())
 on conflict(order_id) do update set invoice_state='requested',invoice_requested_at=now(),updated_at=now() where general_order_details.invoice_state='not_requested';
 get diagnostics n=row_count;
 if n=1 then perform wantiss_import_private.notify_general_business(o.business_id,'general_invoice_requested','Invoice requested','A buyer requested an invoice for a General order.');end if;
 return public.wantiss_general_order_details(o.id);
end $$;
create function public.wantiss_general_respond_invoice(p_order_id uuid,p_accept boolean,p_response text) returns jsonb
language plpgsql security definer set search_path='' as $$
declare u uuid:=wantiss_import_private.general_engagement_actor(); o wantiss_import_private.general_orders%rowtype;
begin
 if p_accept is null or p_response is null or length(btrim(p_response)) not between 2 and 500 then raise exception 'GENERAL_INVOICE_RESPONSE_INVALID';end if;
 select * into o from wantiss_import_private.general_orders where id=p_order_id for update;
 if not found or o.payment_state<>'paid' or not coalesce(wantiss_import_private.general_member(o.business_id,u),false) then raise exception 'GENERAL_ORDER_NOT_AUTHORIZED' using errcode='42501';end if;
 update wantiss_import_private.general_order_details set invoice_state=case when p_accept then 'acknowledged' else 'declined' end,invoice_response=btrim(p_response),invoice_responded_at=now(),updated_at=now() where order_id=o.id and invoice_state='requested';
 if not found then raise exception 'GENERAL_INVOICE_NOT_PENDING';end if;
 return public.wantiss_general_order_details(o.id);
end $$;
revoke all on function public.wantiss_general_order_details(uuid),public.wantiss_general_set_merchant_note(uuid,text),public.wantiss_general_request_invoice(uuid),public.wantiss_general_respond_invoice(uuid,boolean,text) from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_order_details(uuid),public.wantiss_general_set_merchant_note(uuid,text),public.wantiss_general_request_invoice(uuid),public.wantiss_general_respond_invoice(uuid,boolean,text) to authenticated;
