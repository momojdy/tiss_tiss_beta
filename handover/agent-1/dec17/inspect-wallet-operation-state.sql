begin read only;
with op(scope,routine,relation) as (values
 ('account_controls','public.get_my_wallet_access_status()','public.wallets'),
 ('card_topups','public.wallet_card_topup_reserve(uuid,uuid,integer,integer)','private.wallet_card_topups'),
 ('closure','private.guard_closed_wallet()','private.wallet_closures'),
 ('identity_budget','private.enforce_wallet_identity_budget()','private.wallet_identity_cases'),
 ('withdrawal_limits','public.get_my_wallet_withdrawal_review()','private.wallet_withdrawal_reviews')
)
select jsonb_build_object('operations',(
 select jsonb_agg(jsonb_build_object('scope',scope,'routine_present',to_regprocedure(routine) is not null,
   'relation_present',to_regclass(relation) is not null) order by scope) from op
), 'account_control_triggers',(select jsonb_agg(jsonb_build_object('relation',c.relname,'trigger',t.tgname,'enabled',t.tgenabled<>'D') order by c.relname,t.tgname) from pg_trigger t join pg_class c on c.oid=t.tgrelid where not t.tgisinternal and t.tgname in ('enforce_wallet_account_access','lock_and_validate_wallet_restriction')),
'creator_drafts_table',to_regclass('private.wantiss_work_drafts') is not null,
'gifting_checkout_rpc',to_regprocedure('public.wantiss_buy_goodies_wish(uuid)') is not null,
'wallet_cursor_rpc',to_regprocedure('public.get_my_wallet_activity_page(uuid,text,timestamptz,uuid,text)') is not null) as result;
commit;
