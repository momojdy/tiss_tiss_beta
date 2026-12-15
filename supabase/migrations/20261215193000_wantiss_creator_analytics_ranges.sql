begin;

create function private.wantiss_creator_insights_window(p_work uuid, p_start date, p_end date)
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare
  actor uuid := private.wantiss_profile_activity_actor(auth.uid());
  today date := (now() at time zone 'UTC')::date;
  window_start date := coalesce(p_start,today-29);
  window_end date := coalesce(p_end,today);
  span_days integer;
  days_per_bar integer;
  monthly boolean;
begin
  if (p_start is null) <> (p_end is null)
    or not isfinite(window_start) or not isfinite(window_end)
    or window_start < '0001-01-01'::date or window_start > window_end or window_end > today then
    raise exception 'Invalid analytics date range' using errcode='22023';
  end if;
  if p_work is not null then
    perform private.wantiss_discussion_owner('work',p_work);
  end if;
  span_days := window_end-window_start+1;
  monthly := span_days between 113 and 730;
  days_per_bar := case when span_days<=31 then 1 when span_days<=112 then 7
    else greatest(1,ceil(span_days/30.0)::integer) end;

  return (
    with owned as (
      select id,caption,media_path,created_at from private.wantiss_profile_works
      where user_id=actor and (p_work is null or id=p_work)
    ), events as (
      select s.target_id as work_id,s.kind,(s.updated_at at time zone 'UTC')::date as happened
      from private.wantiss_profile_selections s join owned w on w.id=s.target_id
      where s.selected and s.user_id<>actor and private.wantiss_discussion_unblocked(actor,s.user_id)
        and (p_start is null or (
          s.updated_at >= (window_start::timestamp at time zone 'UTC')
          and s.updated_at < ((window_end+1)::timestamp at time zone 'UTC')
        ))
      union all
      select c.work_id,'commented',(c.created_at at time zone 'UTC')::date
      from private.wantiss_content_comments c join owned w on w.id=c.work_id
      where c.author_id<>actor and private.wantiss_discussion_unblocked(actor,c.author_id)
        and (p_start is null or (
          c.created_at >= (window_start::timestamp at time zone 'UTC')
          and c.created_at < ((window_end+1)::timestamp at time zone 'UTC')
        ))
    ), totals as (
      select work_id,count(*) filter(where kind='liked') as likes,count(*) filter(where kind='collected') as collections,
        count(*) filter(where kind='reacted') as reactions,count(*) filter(where kind='commented') as comments
      from events group by work_id
    ), bars as (
      select case when monthly then date_trunc('month',happened::timestamp)::date
        else window_start+((happened-window_start)/days_per_bar)*days_per_bar end as bucket,
        count(*) as total
      from events where happened between window_start and window_end group by 1
    ), calendar as (
      select value::date as bucket
      from generate_series(
        case when monthly then date_trunc('month',window_start::timestamp) else window_start::timestamp end,
        window_end::timestamp,
        case when monthly then interval '1 month' else make_interval(days=>days_per_bar) end
      ) as dates(value)
    )
    select jsonb_build_object(
      'works',coalesce((select jsonb_agg(jsonb_build_object(
        'id',w.id,'caption',w.caption,'media_path',w.media_path,
        'likes',coalesce(t.likes,0),'collections',coalesce(t.collections,0),
        'comments',coalesce(t.comments,0),'reactions',coalesce(t.reactions,0)
      ) order by w.created_at desc,w.id) from owned w left join totals t on t.work_id=w.id),'[]'::jsonb),
      'days',(select jsonb_agg(jsonb_build_object(
        'day', greatest(c.bucket,window_start),
        'through', least(window_end,case when monthly then (c.bucket+interval '1 month')::date-1
          else c.bucket+days_per_bar-1 end),
        'total',coalesce(b.total,0)
      ) order by c.bucket) from calendar c left join bars b on b.bucket=c.bucket),
      'preview',(select jsonb_build_object('id',w.id,'caption',w.caption,'media_path',w.media_path,'signature',w.creator_signature)
        from private.wantiss_profile_works w where w.id=p_work),
      'owner_view',p_work is null or exists(select 1 from owned)
    )
  );
end;
$$;

create or replace function private.wantiss_creator_insights(p_work uuid)
returns jsonb language sql stable security definer set search_path='' as $$
  select private.wantiss_creator_insights_window(p_work,null,null);
$$;

create function public.wantiss_creator_insights_range(p_work uuid,p_start date,p_end date)
returns jsonb language sql stable security invoker set search_path='' as $$
  select private.wantiss_creator_insights_window(p_work,p_start,p_end);
$$;

revoke all on function private.wantiss_creator_insights_window(uuid,date,date),
  public.wantiss_creator_insights_range(uuid,date,date) from public,anon;
grant execute on function private.wantiss_creator_insights_window(uuid,date,date),
  public.wantiss_creator_insights_range(uuid,date,date) to authenticated;

commit;
