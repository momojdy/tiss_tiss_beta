begin;
set local lock_timeout='3s';
do $update$
declare
  target regprocedure := 'public.stayz_book_quote(uuid,text)'::regprocedure;
  anchor constant text := 'if balance is null or balance<total then';
  guard constant text := $guard$if q.expires_at is null or q.expires_at<=clock_timestamp()
    or (q.input->>'start') is null or (q.input->>'start')::timestamptz<=clock_timestamp()
    then return jsonb_build_object('ok',false,'reason','unavailable'); end if;
 $guard$;
  source text;
begin
  select prosrc into strict source from pg_proc where oid=target;
  if encode(sha256(convert_to(replace(source,guard||anchor,anchor),'UTF8')),'hex')<>'3336926a6e5db2a17ef8442708224ab2ad654ef16df49cd2f05c43bff8b2312d'
     or cardinality(string_to_array(source,guard||anchor))<>2 then raise exception 'Unexpected Stayz booking body'; end if;
  execute replace(pg_get_functiondef(target),guard||anchor,anchor);
  if (select prosrc from pg_proc where oid=target) is distinct from replace(source,guard||anchor,anchor)
    then raise exception 'Booking guard mismatch'; end if;
end $update$;
commit;
