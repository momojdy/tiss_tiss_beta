begin;

create table private.wantiss_work_view_tracking (
  singleton boolean primary key default true check (singleton),
  started_at timestamptz not null default now()
);
insert into private.wantiss_work_view_tracking default values;

create table private.wantiss_work_view_days (
  work_id uuid not null references private.wantiss_profile_works(id) on delete cascade,
  view_day date not null,
  viewer_id uuid not null references auth.users(id) on delete cascade,
  views smallint not null default 1 check (views between 1 and 48),
  last_slot smallint not null check (last_slot between 0 and 47),
  primary key (work_id, view_day, viewer_id)
);
create index wantiss_work_view_days_viewer on private.wantiss_work_view_days(viewer_id);

alter table private.wantiss_work_view_tracking enable row level security;
alter table private.wantiss_work_view_days enable row level security;
revoke all on private.wantiss_work_view_tracking, private.wantiss_work_view_days from public, anon, authenticated, service_role;

create function private.wantiss_record_work_view(p_work uuid)
returns void language plpgsql security definer set search_path = '' as $$
declare
  viewer uuid := private.wantiss_profile_activity_actor(auth.uid());
  work_owner uuid := private.wantiss_discussion_owner('work', p_work);
  utc_time timestamp := statement_timestamp() at time zone 'UTC';
  slot smallint := floor(extract(epoch from utc_time::time) / 1800)::smallint;
begin
  if viewer = work_owner then return; end if;

  insert into private.wantiss_work_view_days as recorded(work_id, view_day, viewer_id, last_slot)
  values (p_work, utc_time::date, viewer, slot)
  on conflict (work_id, view_day, viewer_id) do update
    set views = recorded.views + 1, last_slot = excluded.last_slot
    where recorded.last_slot < excluded.last_slot;
end;
$$;

create function public.wantiss_record_work_view(p_work uuid)
returns void language sql security invoker set search_path = '' as $$
  select private.wantiss_record_work_view(p_work);
$$;

create function private.wantiss_creator_work_audience(p_work uuid, p_days jsonb)
returns jsonb language sql stable set search_path = '' as $$
  with bounds as (
    select started_at, (started_at at time zone 'UTC')::date as tracking_day,
      (p_days->0->>'day')::date as first_day, (p_days->-1->>'through')::date as last_day
    from private.wantiss_work_view_tracking
  ), view_days as materialized (
    select d.work_id, d.view_day, d.viewer_id, d.views
    from private.wantiss_profile_works w
    join private.wantiss_work_view_days d on d.work_id = w.id
    cross join bounds b
    where w.user_id = auth.uid() and (p_work is null or w.id = p_work)
      and d.view_day between greatest(b.tracking_day,b.first_day) and b.last_day
      and private.wantiss_discussion_unblocked(w.user_id, d.viewer_id)
  ), viewed_pairs as (
    select distinct work_id, viewer_id from view_days
  ), engaged as (
    select count(distinct v.viewer_id) as people
    from viewed_pairs v cross join bounds b
    where exists (
      select 1 from private.wantiss_profile_selections s
      where s.target_id = v.work_id and s.user_id = v.viewer_id and s.selected
        and s.kind in ('liked','collected','reacted')
        and s.updated_at >= greatest(b.started_at,b.first_day::timestamp at time zone 'UTC')
        and s.updated_at < ((b.last_day+1)::timestamp at time zone 'UTC')
    ) or exists (
      select 1 from private.wantiss_content_comments c
      where c.work_id = v.work_id and c.author_id = v.viewer_id
        and c.created_at >= greatest(b.started_at,b.first_day::timestamp at time zone 'UTC')
        and c.created_at < ((b.last_day+1)::timestamp at time zone 'UTC')
    )
  ), totals as (
    select coalesce(sum(views),0) as views, count(distinct viewer_id) as viewers from view_days
  )
  select jsonb_build_object(
    'tracking_day', b.tracking_day,
    'views', case when b.last_day >= b.tracking_day then t.views end,
    'unique_viewers', case when b.last_day >= b.tracking_day then t.viewers end,
    'engagement_rate', e.people::numeric / nullif(t.viewers,0),
    'days', coalesce((
      select jsonb_agg(jsonb_build_object(
        'day', bucket.day, 'views', coalesce(v.views,0), 'unique_viewers', v.viewers
      ) order by bucket.day)
      from jsonb_to_recordset(p_days) as bucket(day date, through date)
      cross join lateral (
        select sum(d.views) as views, count(distinct d.viewer_id) as viewers
        from view_days d where d.view_day between bucket.day and bucket.through
      ) v where bucket.through >= b.tracking_day
    ), '[]'::jsonb)
  )
  from bounds b cross join totals t cross join engaged e;
$$;

create function private.wantiss_creator_insights_with_audience(p_work uuid, p_start date, p_end date)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  insights jsonb := private.wantiss_creator_insights_window(p_work, p_start, p_end);
begin
  if (insights->>'owner_view')::boolean then
    return insights || jsonb_build_object('audience', private.wantiss_creator_work_audience(p_work, insights->'days'));
  end if;
  return insights;
end;
$$;

create or replace function public.wantiss_creator_insights_range(p_work uuid, p_start date, p_end date)
returns jsonb language sql stable security invoker set search_path = '' as $$
  select private.wantiss_creator_insights_with_audience(p_work, p_start, p_end);
$$;

revoke all on function private.wantiss_creator_work_audience(uuid,jsonb) from public, anon, authenticated, service_role;
revoke all on function private.wantiss_record_work_view(uuid), public.wantiss_record_work_view(uuid),
  private.wantiss_creator_insights_with_audience(uuid,date,date) from public, anon, authenticated, service_role;
grant execute on function private.wantiss_record_work_view(uuid), public.wantiss_record_work_view(uuid),
  private.wantiss_creator_insights_with_audience(uuid,date,date) to authenticated;

commit;
