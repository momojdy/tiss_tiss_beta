-- After callers leave the cursor endpoint, retire only the additive RPC.
drop function if exists public.get_my_wallet_activity_page(uuid,text,timestamptz,uuid,text);
