-- Preserve legacy bios and validate new changes using PostgreSQL character counts.
create or replace function public.check_wantiss_member_bio()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if (tg_op = 'INSERT' or new.profile_bio is distinct from old.profile_bio)
    and char_length(new.profile_bio) > 200 then
    raise exception 'Self-introduction must be 200 characters or fewer' using errcode = '22001';
  end if;
  return new;
end;
$$;

-- Replace the existing trigger in place so both writes call the same guard.
create or replace trigger check_wantiss_member_bio
before insert or update of profile_bio on public.profiles
for each row execute function public.check_wantiss_member_bio();
