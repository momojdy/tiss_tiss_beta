-- Keep the consent date on the owner-only profile row. Old app versions
-- that update the date without renewing consent automatically hide it.
alter table public.profiles add column profile_birthday_shared_date date;
grant select (profile_birthday_shared_date), update (profile_birthday_shared_date)
  on public.profiles to authenticated;

create function public.keep_member_birthday_consent_current()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.profile_birthday_shared_date is distinct from new.profile_birth_date then
    new.profile_birthday_shared_date := null;
  end if;
  return new;
end;
$$;
revoke all on function public.keep_member_birthday_consent_current() from public, anon, authenticated;
create trigger keep_member_birthday_consent_current before update of profile_birth_date, profile_birthday_shared_date
  on public.profiles for each row execute function public.keep_member_birthday_consent_current();

-- The Contact and Connections audience matches the existing identity badge.
CREATE OR REPLACE FUNCTION public.wantiss_contact_birthday(p_person uuid)
 RETURNS text
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO ''
AS $function$
  with viewer as (select auth.uid() as id)
  select pg_catalog.to_char(p.profile_birth_date, 'MM-DD')
  from public.profiles p cross join viewer v
  where v.id is not null and p.id = p_person
    and p.profile_birth_date = p.profile_birthday_shared_date
    and not exists (
      select 1 from public.user_friendships f
      where f.status = 'blocked'
        and ((f.requester_id = v.id and f.recipient_id = p.id) or (f.requester_id = p.id and f.recipient_id = v.id))
    )
    and (
      p.id = v.id or exists (
        select 1 from public.user_friendships f
        where f.status in ('pending', 'accepted')
          and ((f.requester_id = v.id and f.recipient_id = p.id) or (f.requester_id = p.id and f.recipient_id = v.id))
      ) or exists (
        select 1 from public.wantiss_follows f
        where (f.follower_id = v.id and f.followed_id = p.id) or (f.follower_id = p.id and f.followed_id = v.id)
      )
    );
$function$;
revoke all on function public.wantiss_contact_birthday(uuid) from public, anon;
grant execute on function public.wantiss_contact_birthday(uuid) to authenticated;

-- Preserve QR behavior and expose only the opted-in month and day.
CREATE OR REPLACE FUNCTION public.resolve_qr_identity(p_token text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare
 v_q public.qr_identity_records%rowtype;
 v_result jsonb;
 v_visibility text := 'private';
 v_confirmed boolean := false;
 v_profile record;
 v_frenzies jsonb;
 v_rank bigint;
begin
 if p_token is null or length(p_token)<32 or length(p_token)>256 then return jsonb_build_object('valid',false); end if;
 select * into v_q from public.qr_identity_records
 where token_hash=encode(extensions.digest(p_token,'sha256'),'hex') and status='active' limit 1;
 if not found then return jsonb_build_object('valid',false); end if;
 if v_q.qr_type='vendor_shop' then
  select jsonb_build_object('valid',true,'qr_type',v_q.qr_type,'destination','vendor-shop','vendor_id',b.vendor_id,'shop_name',b.name)
  into v_result from public.businesses b where b.id=v_q.business_id and b.is_live=true and b.verification<>'restricted';
  if v_result is null then return jsonb_build_object('valid',false); end if;
 elsif v_q.qr_type='wallet_receive' then
  select jsonb_build_object('valid',true,'qr_type',v_q.qr_type,'destination','wallet-receive','wantiss_number',p.wantiss_number,
   'display_name',coalesce(nullif(btrim(p.full_name),''),'Wantiss buyer'),'avatar_url',p.avatar_url,
   'is_self',(auth.uid() = v_q.owner_user_id))
  into v_result from public.wallets w join public.profiles p on p.id=w.user_id
  where w.id=v_q.wallet_id and w.user_id=v_q.owner_user_id;
  if v_result is null then return jsonb_build_object('valid',false); end if;
 else
  select p.id,p.wantiss_number,coalesce(nullif(btrim(p.full_name),''),'Wantiss buyer') display_name,p.avatar_url,p.profile_bio,p.membership_tier,
   case when p.profile_gender = p.profile_gender_shared_label then p.profile_gender end as profile_gender,
   case when p.profile_gender = p.profile_gender_shared_label then p.profile_gender_choice end as profile_gender_choice,
   case when p.profile_birth_date = p.profile_birthday_shared_date then pg_catalog.to_char(p.profile_birth_date, 'MM-DD') end as birthday_month_day
  into v_profile from public.profiles p where p.id=v_q.owner_user_id;
  if v_profile.id is null then return jsonb_build_object('valid',false); end if; if auth.uid() is distinct from v_q.owner_user_id and exists(select 1 from public.user_profile_visibility priv where priv.user_id=v_q.owner_user_id and priv.discover_qr=false) then return jsonb_build_object('valid',false); end if;
  select v.membership_visibility,v.membership_visibility_confirmed into v_visibility,v_confirmed
  from public.user_profile_visibility v where v.user_id=v_q.owner_user_id;
  v_visibility:=case when coalesce(v_confirmed,false) then coalesce(v_visibility,'private') else 'private' end;
  select jsonb_build_object('lifetime_points',s.lifetime_points,'total_games_played',s.total_games_played,
   'total_games_won',s.total_games_won,'current_win_streak',s.current_win_streak,'best_win_streak',s.best_win_streak)
  into v_frenzies from public.frenzies_player_stats s
  where s.user_id=v_q.owner_user_id and coalesce(s.total_games_played,0)>0;
  select ranked.player_rank into v_rank from (
   select s.user_id,row_number() over(order by s.lifetime_points desc,s.total_games_won desc,s.updated_at asc,s.user_id) player_rank
   from public.frenzies_player_stats s where coalesce(s.total_games_played,0)>0
  ) ranked where ranked.user_id=v_q.owner_user_id;
  v_result:=jsonb_build_object('valid',true,'qr_type',v_q.qr_type,'destination','buyer-profile','owner_user_id',v_profile.id,
   'is_self',(auth.uid() = v_q.owner_user_id),
   'wantiss_number',v_profile.wantiss_number,'display_name',v_profile.display_name,'avatar_url',v_profile.avatar_url,'bio',v_profile.profile_bio,
   'gender',v_profile.profile_gender,'gender_choice',v_profile.profile_gender_choice,'birthday_month_day',v_profile.birthday_month_day,
   'membership_visibility',v_visibility,'membership_tier',case when v_visibility='public' then v_profile.membership_tier else null end,
   'frenzies',coalesce(v_frenzies,'{}'::jsonb),'frenzies_rank',v_rank);
 end if;
 update public.qr_identity_records set last_used_at=now() where id=v_q.id;
 return coalesce(v_result,jsonb_build_object('valid',false));
end;
$function$;
