-- Keep member-profile edits on the existing owner-only profile row.
alter table public.profiles
  add column profile_nickname text,
  add column profile_gender text,
  add column profile_signature text,
  add column profile_birth_date date,
  add constraint profiles_member_nickname_length check (char_length(profile_nickname) between 1 and 60),
  add constraint profiles_member_gender_length check (char_length(profile_gender) between 1 and 60),
  add constraint profiles_member_signature_length check (char_length(profile_signature) between 1 and 60),
  add constraint profiles_member_birth_date_valid check (profile_birth_date between date '0001-01-01' and current_date);

-- Keep the existing SELECT and UPDATE owner policies and preserve old bio rows.
-- Validate only new bio writes so an older longer bio cannot block other edits.
create function public.check_wantiss_member_bio()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.profile_bio is distinct from old.profile_bio and char_length(new.profile_bio) > 160 then
    raise exception 'Self-introduction must be 160 characters or fewer' using errcode = '22001';
  end if;
  return new;
end;
$$;

revoke all on function public.check_wantiss_member_bio() from public, anon, authenticated;

create trigger check_wantiss_member_bio
before update of profile_bio on public.profiles
for each row execute function public.check_wantiss_member_bio();

grant select (profile_nickname, profile_gender, profile_signature, profile_birth_date),
  update (profile_nickname, profile_bio, profile_gender, profile_signature, profile_birth_date)
  on public.profiles to authenticated;
