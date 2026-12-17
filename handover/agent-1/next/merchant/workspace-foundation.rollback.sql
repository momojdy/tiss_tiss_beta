begin;
drop function public.wantiss_merchant_financial_report(uuid,text,timestamptz,timestamptz);
drop function public.wantiss_admin_application_merchant_context(uuid,uuid);
drop function public.wantiss_my_merchant_workspace_context(uuid);
drop function private.merchant_workspace_identity(uuid,text,text,text,boolean,text);
commit;
