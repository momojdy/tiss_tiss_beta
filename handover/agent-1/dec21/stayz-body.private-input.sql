-- Read only. Store the resulting single-row JSON array outside version control.
begin read only;
select prosrc as body from pg_proc
where oid='public.stayz_book_quote(uuid,text)'::regprocedure;
commit;
