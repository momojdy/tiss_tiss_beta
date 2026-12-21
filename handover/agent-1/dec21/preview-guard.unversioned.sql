begin;
-- Keep the existing one-minute cooldown independent of challenge/session deletion.
create table private.preview_inbox_cooldown (
  subject bytea primary key,
  until_at timestamptz not null
);
alter table private.preview_inbox_cooldown enable row level security;
revoke all on private.preview_inbox_cooldown from public,anon,authenticated,service_role;
create index preview_inbox_cooldown_expiry on private.preview_inbox_cooldown(until_at);

create function private.preview_inbox_limit() returns trigger
language plpgsql set search_path='' as $$
declare accepted integer;
begin
  delete from private.preview_inbox_cooldown where until_at<=clock_timestamp();
  delete from private.preview_inbox_job where expires<=clock_timestamp();
  insert into private.preview_inbox_cooldown as c(subject,until_at)
    select sha256(convert_to(k,'UTF8')),clock_timestamp()+interval '1 minute'
    from (values ('account:'||new.user_id::text),('phone:'||new.token)) s(k)
    order by 1
    on conflict(subject) do update set until_at=excluded.until_at
      where c.until_at<=clock_timestamp();
  get diagnostics accepted = row_count;
  if accepted<>2 then raise exception 'Wait before requesting another code'; end if;
  return new;
end $$;
revoke all on function private.preview_inbox_limit() from public,anon,authenticated,service_role;
create trigger preview_inbox_limit before insert on private.preview_inbox_pending
for each row execute function private.preview_inbox_limit();
commit;
