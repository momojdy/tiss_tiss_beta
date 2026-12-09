-- Use the existing application allowance for names carried into an approved workspace.
alter table public.businesses drop constraint if exists businesses_name_check;
alter table public.businesses add constraint businesses_name_check
  check (length(trim(name)) between 1 and 160);

create or replace function public.create_business(p_name text)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
  v_business uuid;
begin
  if v_user is null then raise exception 'Authentication required'; end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = v_user
      and lower(trim(coalesce(p.role, ''))) in ('vendor', 'business', 'seller', 'merchant')
  ) then
    raise exception 'A vendor account is required to create a business';
  end if;
  if not exists (select 1 from public.business_members where user_id = v_user) then
    raise exception 'Staff approval is required for your first business workspace' using errcode = '42501';
  end if;
  if p_name is null or length(trim(p_name)) not between 1 and 120 then
    raise exception 'Business name must be between 1 and 120 characters';
  end if;

  insert into public.businesses(name, owner_user_id)
  values (trim(p_name), v_user) returning id into v_business;

  insert into public.business_members(business_id, user_id, role)
  values (v_business, v_user, 'owner');

  insert into public.business_activity(business_id, actor_user_id, title, kind)
  values (v_business, v_user, 'Business profile created', 'onboarding');

  return v_business;
end;
$$;

create or replace function public.provision_approved_business()
returns trigger
language plpgsql security definer
set search_path = ''
as $$
declare
  v_business_id uuid;
begin
  if new.status = 'approved' and (tg_op = 'INSERT' or old.status is distinct from 'approved') then
    if new.business_id is not null then
      if not exists (
        select 1 from public.business_members
        where business_id = new.business_id and user_id = new.user_id and role = 'owner'
      ) then
        raise exception 'The application must be linked to a business owned by the applicant.' using errcode = '42501';
      end if;
      update public.businesses set verification = 'verified' where id = new.business_id;
      if not found then raise exception 'The linked business no longer exists.' using errcode = 'P0002'; end if;
    else
      if exists (select 1 from public.business_members where user_id = new.user_id) then
        raise exception 'Assign this application to the correct business before approving it.' using errcode = 'P0001';
      end if;
      insert into public.businesses(name, owner_user_id, verification, is_live)
      values (new.business_name, new.user_id, 'verified', false) returning id into v_business_id;

      insert into public.business_members(business_id, user_id, role)
      values (v_business_id, new.user_id, 'owner');

      new.business_id := v_business_id;
    end if;
    new.reviewed_at := coalesce(new.reviewed_at, now());
  end if;
  new.updated_at := now();
  return new;
end;
$$;

-- Retain document corrections in the review states the staff UI already uses.
create or replace function public.submit_business_application_document(
  p_application_id uuid,
  p_document_type text,
  p_storage_path text
)
returns uuid
language plpgsql security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if (select auth.uid()) is null then raise exception 'Sign in required' using errcode = '42501'; end if;
  if p_document_type not in ('business_licence', 'tax_id', 'owner_id') then
    raise exception 'Invalid document type' using errcode = '22023';
  end if;
  if p_storage_path is null
     or split_part(p_storage_path, '/', 1) <> p_application_id::text
     or split_part(p_storage_path, '/', 2) <> p_document_type then
    raise exception 'Document path does not match this application and document type' using errcode = '22023';
  end if;

  perform 1 from public.business_applications
  where id = p_application_id and user_id = (select auth.uid()) and not final_rejection
    and status in ('pending', 'in_review', 'needs_info', 'rejected')
  for update;
  if not found then raise exception 'Application not found or cannot accept documents' using errcode = '42501'; end if;

  insert into public.business_application_documents(application_id, document_type, storage_path, status)
  values (p_application_id, p_document_type, p_storage_path, 'pending')
  on conflict (application_id, document_type) do update
    set storage_path = excluded.storage_path, status = 'pending', review_note = null,
        reviewed_by = null, reviewed_at = null, submitted_at = now(), updated_at = now()
  returning id into v_id;
  return v_id;
end;
$$;

create or replace function public.resubmit_business_application(p_application_id uuid)
returns jsonb
language plpgsql security definer
set search_path = ''
as $$
declare
  v_uid uuid := (select auth.uid());
  v_application public.business_applications%rowtype;
  v_missing text;
begin
  if v_uid is null then raise exception 'Sign in required' using errcode = '28000'; end if;
  select * into v_application from public.business_applications
  where id = p_application_id and user_id = v_uid for update;
  if not found then raise exception 'Application not found' using errcode = 'P0002'; end if;
  if v_application.status not in ('needs_info', 'rejected') then
    raise exception 'Only applications needing corrections can be resubmitted' using errcode = 'P0001';
  end if;
  if v_application.final_rejection then
    raise exception 'This application was finally rejected. Contact Wantiss support for assistance.' using errcode = '42501';
  end if;

  select required.document_type into v_missing
  from (values ('business_licence'), ('tax_id'), ('owner_id')) required(document_type)
  where not exists (
    select 1 from public.business_application_documents d
    where d.application_id = p_application_id and d.document_type = required.document_type
      and d.status in ('pending', 'verified') and d.storage_path is not null
  ) limit 1;
  if v_missing is not null then
    raise exception 'Replace or upload the % document before resubmitting', v_missing using errcode = 'P0001';
  end if;

  update public.business_applications
  set status = 'pending', review_note = null, reviewed_by = null, reviewed_at = null,
      final_rejection = false, updated_at = now()
  where id = p_application_id;
  if v_application.business_id is not null then
    update public.businesses set verification = 'pending' where id = v_application.business_id;
  end if;

  insert into public.notifications(user_id, vendor_id, title, body, notification_type, feature_name, destination, metadata)
  select s.user_id, null, 'Business application resubmitted', 'A business application has been resubmitted and is ready for review.',
    'business_application_resubmitted', 'Ecosystem', 'admin/business-applications', jsonb_build_object('application_id', p_application_id, 'status', 'pending')
  from public.wantiss_admin_staff s where s.status = 'active';

  return jsonb_build_object('id', p_application_id, 'status', 'pending', 'business_id', v_application.business_id);
end;
$$;
