begin;
create schema wantiss_operator_private;
revoke all on schema wantiss_operator_private from public,anon,authenticated,service_role;
set local search_path=wantiss_operator_private,pg_catalog;

create table operators(
 id uuid primary key default gen_random_uuid(),
 feature text not null check(feature in ('glowz','gatherz')),
 business_id uuid references public.businesses(id),
 individual_id uuid references auth.users(id),
 check(num_nonnulls(business_id,individual_id)=1),
 unique(id,feature),unique(feature,business_id),unique(feature,individual_id)
);
-- Private interface for an authoritative, current staff decision. No client
-- provisioning or decision writes. Replace only through reviewed integration.
create function decision(op uuid,actor uuid,member uuid,action text)
returns uuid language sql volatile security invoker set search_path='' as $$select null::uuid$$;

create function authorize(op uuid,vertical text,action text)
returns uuid language plpgsql security invoker set search_path='' as $$
declare a uuid:=auth.uid(); o wantiss_operator_private.operators; m uuid; evidence uuid;
begin
 if a is null or coalesce(auth.jwt()->>'is_anonymous','false')<>'false' then
  raise insufficient_privilege;
 end if;
 perform 1 from auth.users where id=a and deleted_at is null and (banned_until is null or banned_until<=clock_timestamp()) for share;
 if not found then raise insufficient_privilege; end if;
 select * into o from wantiss_operator_private.operators where id=op and feature=vertical for share;
 if not found then raise insufficient_privilege; end if;
 if o.business_id is null then
  if a is distinct from o.individual_id then raise insufficient_privilege; end if;
 else
  perform 1 from public.businesses where id=o.business_id and verification='verified' for share;
  if not found then raise insufficient_privilege; end if;
  perform 1 from public.business_features where business_id=o.business_id and feature=vertical and status='active' for share;
  if not found then raise insufficient_privilege; end if;
  select id into m from public.business_members where business_id=o.business_id and user_id=a for share;
  if m is null then raise insufficient_privilege; end if;
 end if;
 evidence:=wantiss_operator_private.decision(op,a,m,action);
 if evidence is null then raise insufficient_privilege; end if;
 return evidence;
end $$;

create table drafts(
 id uuid primary key default gen_random_uuid(), operator_id uuid not null, feature text not null,
 title text not null check(btrim(title)<>''), revision bigint not null default 1 check(revision>0),
 foreign key(operator_id,feature) references operators(id,feature),
 unique(operator_id,feature,id)
);
create table history(
 seq bigint generated always as identity primary key, actor uuid not null, operator_id uuid not null references operators,
 action text not null, record_id uuid not null, revision bigint not null, decision_id uuid not null,
 recorded_at timestamptz not null default clock_timestamp()
);
create function immutable_binding() returns trigger language plpgsql set search_path='' as $$
begin raise exception 'Immutable assignment' using errcode='42501';end $$;
create trigger operator_identity before update or delete on operators for each row execute function immutable_binding();
create trigger draft_identity before update of id,operator_id,feature or delete on drafts for each row execute function immutable_binding();
create trigger audit_history before update or delete on history for each row execute function immutable_binding();

create function public.wantiss_operator_contexts(p_feature text)
returns table(operator_id uuid,scope text,workspace uuid) language plpgsql security definer set search_path='' as $$
declare o wantiss_operator_private.operators;
begin
 for o in select x.* from wantiss_operator_private.operators x where x.feature=p_feature and
  (x.individual_id=auth.uid() or exists(select from public.business_members m where m.user_id=auth.uid() and m.business_id=x.business_id))
  order by x.id loop
  begin
   perform wantiss_operator_private.authorize(o.id,p_feature,'view');
   return query select o.id,case when o.business_id is null then 'independent' else 'business' end,o.business_id;
  exception when insufficient_privilege then continue;end;
 end loop;
end $$;

create function public.wantiss_operator_save_draft(p_operator uuid,p_feature text,p_id uuid,p_revision bigint,p_title text)
returns table(record_id uuid,version bigint) language plpgsql security definer set search_path='' as $$
declare evidence uuid; d wantiss_operator_private.drafts;
 capability text:=case when p_id is null then 'create' else 'edit' end;
begin
 perform wantiss_operator_private.authorize(p_operator,p_feature,capability);
 if p_id is not null then
  select * into d from wantiss_operator_private.drafts where operator_id=p_operator and feature=p_feature and id=p_id for update;
  if not found then raise insufficient_privilege; end if;
 end if;
 evidence:=wantiss_operator_private.authorize(p_operator,p_feature,capability);
 if p_id is null and p_revision is null then
  insert into wantiss_operator_private.drafts(operator_id,feature,title) values(p_operator,p_feature,p_title) returning * into d;
 elsif p_id is not null and d.revision=p_revision then
  update wantiss_operator_private.drafts set title=p_title,revision=revision+1 where id=d.id returning * into d;
 else raise exception 'Refresh draft' using errcode='PT409'; end if;
 insert into wantiss_operator_private.history(actor,operator_id,action,record_id,revision,decision_id)
 values(auth.uid(),p_operator,capability,d.id,d.revision,evidence);
 return query select d.id,d.revision;
end $$;
alter table operators enable row level security;
alter table drafts enable row level security;
alter table history enable row level security;
revoke all on all tables in schema wantiss_operator_private from public,anon,authenticated,service_role;
revoke all on all functions in schema wantiss_operator_private from public,anon,authenticated,service_role;
revoke all on all sequences in schema wantiss_operator_private from public,anon,authenticated,service_role;
revoke all on function public.wantiss_operator_contexts(text),public.wantiss_operator_save_draft(uuid,text,uuid,bigint,text)
 from public,anon,authenticated,service_role;
grant execute on function public.wantiss_operator_contexts(text),public.wantiss_operator_save_draft(uuid,text,uuid,bigint,text) to authenticated;
commit;
