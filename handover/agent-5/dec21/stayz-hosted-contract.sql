-- Read-only catalog probe. It reads no business records and invokes no application routine.
with requested(signature) as (values
  ('public.stayz_merchant_property(uuid)'),
  ('public.wantiss_stayz_vendor_workspace_v1(uuid,uuid)'),
  ('public.wantiss_stayz_merchant_discovery_status_v1(uuid)'),
  ('public.wantiss_stayz_country_review_v1(uuid)'),
  ('public.wantiss_stayz_review_decision_v1(uuid,text,boolean)'),
  ('public.wantiss_stayz_discovery_v1(uuid,text,text,text,uuid,uuid,text)')
), routines as (
  select signature, to_regprocedure(signature) as routine from requested
)
select signature, routine is not null as present,
  case when signature = 'public.stayz_merchant_property(uuid)' and routine is not null then
    pg_get_functiondef(routine) ~ $pattern$'title'[[:space:]]*,[[:space:]]*l\.name$pattern$
  end as core_exposes_name_as_title
from routines order by signature;
