begin;
lock table private.money_request_quotes, private.money_request_card_captures in access exclusive mode;
do $$
begin
  if exists (select from private.money_request_card_captures)
      or exists (select from private.money_request_quotes where confirmed_at is not null) then
    raise exception 'Cannot remove money request quote and capture history. Apply a forward repair.';
  end if;
end;
$$;
drop function public.record_money_request_capture(uuid,text,text,bigint,text,bigint);
drop function public.expire_money_request_checkout(uuid,text);
drop function public.attach_money_request_checkout(uuid,text);
drop function public.reserve_money_request_checkout(uuid,uuid,uuid);
drop function public.accept_money_request(uuid);
drop function public.pay_money_request_with_quote(uuid,uuid);
drop function public.preview_money_request_quote(uuid);
drop function private.post_money_request_credit(public.money_requests,uuid,numeric,text,numeric,numeric,uuid,uuid);
drop function private.check_money_request_quote(public.money_requests,private.money_request_quotes);
drop function private.money_request_rate(text);
drop function private.money_request_payer();
drop table private.money_request_card_captures;
drop table private.money_request_quotes;
alter table public.wallet_transactions drop constraint wallet_transactions_original_currency_check;
alter table public.wallet_transactions add constraint wallet_transactions_original_currency_check
  check (original_currency in ('USD','HTG','DOP')) not valid;
alter function private.accept_money_request(uuid) set schema public;
grant execute on function public.accept_money_request(uuid) to authenticated;
grant execute on function public.settle_card_money_request(uuid,text) to service_role;
commit;
