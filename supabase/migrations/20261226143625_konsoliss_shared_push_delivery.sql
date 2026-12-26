-- Keep the shared queue and token binding, independently gate each feature.
alter table private.goodies_push_config add column if not exists konsoliss_enabled boolean not null default false;
CREATE OR REPLACE FUNCTION private.goodies_push_allowed(n notifications)
 RETURNS boolean
 LANGUAGE plpgsql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare prefs jsonb;bid uuid;
begin
 if n.user_id is null then return false; end if;
 if lower(coalesce(n.feature_name,''))='konsoliss' then
  if not exists(select 1 from private.goodies_push_config where id and konsoliss_enabled) or n.notification_type is distinct from 'konsoliss_warehouse_status' or n.destination is distinct from 'konsoliss' or coalesce(n.metadata->>'event','') not in ('carrier_accepted','carrier_rejected','received','incoming_cancelled','service_quote','service_paid','verified','repacked','service_cancelled','service_refunded','return_quote','return_paid','return_ready','return_released','return_cancelled','staged','loaded','storage_warning','storage_due','storage_paid','storage_waived') or coalesce(n.metadata->>'piece_id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then return false; end if;
  select notification_preferences into prefs from public.user_settings where user_id=n.user_id;
  return coalesce(prefs->'konsoliss_push',prefs->'orders','true'::jsonb)<>'false'::jsonb and exists(select 1 from public.konsoliss_consignment_pieces p where p.id=(n.metadata->>'piece_id')::uuid and p.customer_id=n.user_id);
 end if;
 if not exists(select 1 from private.goodies_push_config where id and enabled) or lower(coalesce(n.feature_name,''))<>'goodies' or n.notification_type like 'goodies_admin_%' or coalesce(n.destination,'') like 'admin%' then return false;end if;
 select notification_preferences into prefs from public.user_settings where user_id=n.user_id;
 if n.destination='goodies_courier' or n.notification_type like 'goodies_courier_%' then
  return exists(select 1 from public.goodies_courier_roster where courier_id=n.user_id and is_approved);
 end if;
 if coalesce(n.destination,'') like 'business_%' or n.notification_type like 'goodies_vendor_%' or n.notification_type like 'goodies_ingredient_%' or (n.notification_type='store_message' and n.metadata ? 'business_id') then
  if coalesce(prefs->'goodies_vendor_push','true'::jsonb)='false'::jsonb then return false;end if;
  if coalesce(n.metadata->>'business_id','') !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then return false;end if;
  bid:=(n.metadata->>'business_id')::uuid;
  return exists(select 1 from public.business_members where user_id=n.user_id and business_id=bid);
 end if;
 if n.notification_type in ('goodies_promo','goodies_promotion') then
  return coalesce(prefs->'goodies_promos',prefs->'promotions','true'::jsonb)<>'false'::jsonb;
 end if;
 if n.notification_type in ('goodies_order','goodies_customer_order') then
  return coalesce(prefs->'goodies_orders',prefs->'orders','true'::jsonb)<>'false'::jsonb;
 end if;
 return true;
end $function$;

CREATE OR REPLACE FUNCTION private.goodies_enqueue_push()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
begin
 if not exists(select 1 from private.goodies_push_config where id and (enabled or konsoliss_enabled)) or not private.goodies_push_allowed(new) then return new;end if;
 insert into private.goodies_push_deliveries(notification_id,device_id,binding_id)
 select new.id,d.id,d.binding_id from private.wantiss_push_devices d join auth.sessions s on s.id=d.session_id
 join private.goodies_push_config c on c.id and (c.enabled or c.konsoliss_enabled) and c.eas_project_id=d.eas_project_id
 where d.user_id=new.user_id and s.user_id=d.user_id and d.enabled and d.updated_at>now()-interval '90 days' and (s.not_after is null or s.not_after>now())
 on conflict(notification_id,device_id) do nothing;
 return new;
end $function$;

CREATE OR REPLACE FUNCTION public.goodies_claim_push_deliveries(p_limit integer DEFAULT 25)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if not exists(select 1 from private.goodies_push_config where id and (enabled or konsoliss_enabled) and eas_project_id is not null) then return '[]'::jsonb;end if;
 -- A lost send response has an unknown provider outcome. Never blindly resend.
 update private.goodies_push_deliveries set status='uncertain',error_code='send_outcome_unknown',updated_at=now() where status='sending' and lease_until<now();
 update private.goodies_push_deliveries set status='ticket',lease_token=null,updated_at=now() where status='checking' and lease_until<now();
 update private.goodies_push_deliveries q set status='suppressed',lease_token=null,updated_at=now()
 where q.status in ('pending','ticket') and not exists(
  select 1 from private.wantiss_push_devices d join auth.sessions s on s.id=d.session_id join public.notifications n on n.id=q.notification_id
  join private.goodies_push_config c on c.id and (c.enabled or c.konsoliss_enabled) and c.eas_project_id=d.eas_project_id
  where d.id=q.device_id and d.binding_id=q.binding_id and d.enabled and d.user_id=n.user_id and s.user_id=d.user_id
   and (s.not_after is null or s.not_after>now()) and d.updated_at>now()-interval '90 days' and private.goodies_push_allowed(n));
 update private.goodies_push_deliveries set status='failed',error_code='delivery_expired',updated_at=now() where status in ('pending','ticket') and created_at<now()-interval '1 day';
 with picked as (
  select id from private.goodies_push_deliveries where status in ('pending','ticket') and next_attempt_at<=now()
  order by next_attempt_at,id limit least(greatest(coalesce(p_limit,25),1),100) for update skip locked
 ), claimed as (
  update private.goodies_push_deliveries q set status=case when q.status='ticket' then 'checking' else 'sending' end,
   attempts=q.attempts+case when q.status='pending' then 1 else 0 end,receipt_checks=q.receipt_checks+case when q.status='ticket' then 1 else 0 end,
   lease_token=gen_random_uuid(),lease_until=now()+interval '2 minutes',updated_at=now() from picked where q.id=picked.id returning q.*
 ) select coalesce(jsonb_agg(jsonb_build_object('id',q.id,'lease_token',q.lease_token,'operation',case when q.status='checking' then 'receipt' else 'send' end,
    'ticket_id',q.ticket_id,'token',d.token,'project_id',d.eas_project_id,'notification_id',q.notification_id,'user_id',n.user_id,
    'feature',case when lower(n.feature_name)='konsoliss' then 'Konsoliss' else 'Goodies' end,
    'title',case when lower(n.feature_name)='konsoliss' then case n.metadata->>'event' when 'carrier_accepted' then 'Konsoliss package confirmed' when 'received' then 'Package received at warehouse' when 'carrier_rejected' then 'Konsoliss package not confirmed' else 'Konsoliss package update' end else public.goodies_notification_text('lbl.notification.push.title','Goodies update',n.user_id) end,
    'body',case when lower(n.feature_name)='konsoliss' then 'Tap to view your package in Wantiss.' else public.goodies_notification_text('lbl.notification.push.body','Open Wantiss to see your update.',n.user_id) end)), '[]'::jsonb)
 into result from claimed q join private.wantiss_push_devices d on d.id=q.device_id join public.notifications n on n.id=q.notification_id;
 return result;
end $function$;

CREATE OR REPLACE FUNCTION public.goodies_register_push_device(p_token text, p_platform text, p_project_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare actor uuid:=auth.uid();sid uuid;cfg private.goodies_push_config%rowtype;device uuid;
begin
 if actor is null then raise exception 'Sign in required' using errcode='28000';end if;
 if p_token is null or p_token !~ '^(ExponentPushToken|ExpoPushToken)\[[A-Za-z0-9_-]{8,255}\]$' or p_platform is null or p_platform not in ('android','ios') or p_project_id is null then
  raise exception 'Invalid device registration' using errcode='22023';end if;
 select s.id into sid from auth.sessions s where s.id::text=auth.jwt()->>'session_id' and s.user_id=actor and (s.not_after is null or s.not_after>now());
 if sid is null then raise exception 'Current session required' using errcode='42501';end if;
 select * into cfg from private.goodies_push_config where id;
 if not (cfg.enabled or cfg.konsoliss_enabled) or cfg.eas_project_id is null then return jsonb_build_object('status','disabled');end if;
 if cfg.eas_project_id<>p_project_id then raise exception 'Device project unavailable' using errcode='22023';end if;
 -- Serialize this account's device cap; never accept a caller-supplied account.
 perform 1 from auth.users where id=actor for update;
 if (select count(*) from private.wantiss_push_devices where user_id=actor and enabled and token<>p_token)>=20 then
  raise exception 'Device limit reached' using errcode='54000';end if;
 insert into private.wantiss_push_devices(user_id,session_id,token,platform,eas_project_id)
 values(actor,sid,p_token,p_platform,p_project_id)
 on conflict(token) do update set user_id=excluded.user_id,session_id=excluded.session_id,platform=excluded.platform,
  eas_project_id=excluded.eas_project_id,enabled=true,updated_at=now(),
  binding_id=case when wantiss_push_devices.user_id<>excluded.user_id or wantiss_push_devices.session_id<>excluded.session_id then gen_random_uuid() else wantiss_push_devices.binding_id end
 returning id into device;
 return jsonb_build_object('status','registered','device_id',device);
end $function$;

CREATE OR REPLACE FUNCTION public.goodies_push_registration_status()
 RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
begin
 if auth.uid() is null then raise exception 'Sign in required' using errcode='28000';end if;
 return (select jsonb_build_object('enabled',enabled and eas_project_id is not null,'konsoliss_enabled',konsoliss_enabled and eas_project_id is not null,'project_id',eas_project_id) from private.goodies_push_config where id);
end $function$;

