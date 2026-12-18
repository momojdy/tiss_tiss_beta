-- Private merchant setup. A draft cannot reserve inventory, accept a participant or charge a buyer.
create table wantiss_import_private.general_group_buy_drafts (
 product_id uuid not null references wantiss_import_private.general_catalogue(id) on delete cascade,
 sku_id uuid not null,
 group_price_minor bigint not null check(group_price_minor>0),
 minimum_buyers integer not null check(minimum_buyers between 2 and 10000),
 group_duration_minutes integer not null check(group_duration_minutes between 1 and 10080),
 campaign_ends_at timestamptz not null check(isfinite(campaign_ends_at)),
 planned_units integer not null check(planned_units between minimum_buyers and 1000000),
 updated_by uuid not null references auth.users(id),
 updated_at timestamptz not null default now(),
 primary key(product_id,sku_id),
 foreign key(product_id,sku_id) references wantiss_import_private.general_catalogue_skus(product_id,id) on delete cascade
);
alter table wantiss_import_private.general_group_buy_drafts enable row level security;
revoke all on wantiss_import_private.general_group_buy_drafts from public,anon,authenticated,service_role;

create function public.wantiss_general_group_buy_drafts(p_product_id uuid)
returns jsonb language sql stable security definer set search_path='' as $$
 select coalesce(jsonb_agg(jsonb_build_object('sku_id',s.id,'sku_name',s.name,'retail_price_minor',s.price_minor,
   'currency',c.currency,'available_units',s.inventory-s.reserved,'group_price_minor',d.group_price_minor,
   'minimum_buyers',d.minimum_buyers,'group_duration_minutes',d.group_duration_minutes,
   'campaign_ends_at',d.campaign_ends_at,'planned_units',d.planned_units,'updated_at',d.updated_at) order by s.name,s.id),'[]'::jsonb)
 from wantiss_import_private.general_catalogue c
 join wantiss_import_private.general_catalogue_skus s on s.product_id=c.id and s.active
 left join wantiss_import_private.general_group_buy_drafts d on d.product_id=c.id and d.sku_id=s.id
 where c.id=p_product_id and c.status='published' and auth.uid() is not null
   and wantiss_import_private.general_member(c.business_id,auth.uid());
$$;

create function public.wantiss_general_save_group_buy_draft(
 p_product_id uuid,p_sku_id uuid,p_group_price_minor bigint,p_minimum_buyers integer,p_group_duration_minutes integer,
 p_campaign_ends_at timestamptz,p_planned_units integer,p_expected_updated_at timestamptz default null
) returns jsonb language plpgsql security definer set search_path='' as $$
declare
 actor uuid:=auth.uid();
 regular_minor bigint;
 saved wantiss_import_private.general_group_buy_drafts%rowtype;
begin
 select s.price_minor into regular_minor from wantiss_import_private.general_catalogue c
 join wantiss_import_private.general_catalogue_skus s on s.product_id=c.id
 where c.id=p_product_id and c.status='published' and s.id=p_sku_id and s.active and actor is not null
   and wantiss_import_private.general_member(c.business_id,actor)
 for update of c,s;
 if not found then raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501'; end if;
 if p_group_price_minor is null or p_group_price_minor not between 1 and regular_minor-1
  or p_minimum_buyers is null or p_minimum_buyers not between 2 and 10000
  or p_group_duration_minutes is null or p_group_duration_minutes not between 1 and 10080
  or p_planned_units is null or p_planned_units not between p_minimum_buyers and 1000000
  or p_campaign_ends_at is null or not isfinite(p_campaign_ends_at)
  or p_campaign_ends_at<=now()+make_interval(mins=>p_group_duration_minutes)
 then raise exception 'GENERAL_INVALID_GROUP_BUY_DRAFT' using errcode='22023'; end if;
 select * into saved from wantiss_import_private.general_group_buy_drafts d where d.product_id=p_product_id and d.sku_id=p_sku_id for update;
 if saved.group_price_minor=p_group_price_minor and saved.minimum_buyers=p_minimum_buyers
  and saved.group_duration_minutes=p_group_duration_minutes and saved.campaign_ends_at=p_campaign_ends_at
  and saved.planned_units=p_planned_units then
   return jsonb_build_object('status','draft','updated_at',saved.updated_at);
 end if;
 if saved.updated_at is distinct from p_expected_updated_at then
  raise exception 'GENERAL_GROUP_BUY_DRAFT_CHANGED' using errcode='40001';
 end if;
 insert into wantiss_import_private.general_group_buy_drafts(product_id,sku_id,group_price_minor,minimum_buyers,group_duration_minutes,campaign_ends_at,planned_units,updated_by)
 values(p_product_id,p_sku_id,p_group_price_minor,p_minimum_buyers,p_group_duration_minutes,p_campaign_ends_at,p_planned_units,actor)
 on conflict(product_id,sku_id) do update set group_price_minor=excluded.group_price_minor,minimum_buyers=excluded.minimum_buyers,
  group_duration_minutes=excluded.group_duration_minutes,campaign_ends_at=excluded.campaign_ends_at,
  planned_units=excluded.planned_units,updated_by=excluded.updated_by,updated_at=clock_timestamp()
 returning * into saved;
 return jsonb_build_object('status','draft','updated_at',saved.updated_at);
end $$;

revoke all on function public.wantiss_general_group_buy_drafts(uuid),
 public.wantiss_general_save_group_buy_draft(uuid,uuid,bigint,integer,integer,timestamptz,integer,timestamptz)
 from public,anon,authenticated,service_role;
grant execute on function public.wantiss_general_group_buy_drafts(uuid),
 public.wantiss_general_save_group_buy_draft(uuid,uuid,bigint,integer,integer,timestamptz,integer,timestamptz)
 to authenticated;
