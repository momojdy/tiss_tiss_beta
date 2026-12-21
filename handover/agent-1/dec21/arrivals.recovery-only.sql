-- Disposable reconstruction from the reviewed source only. Never stamp hosted history.
do $recovery$
declare
  target regprocedure := 'public.wantiss_general_arrivals(uuid,date,integer)'::regprocedure;
  before_digest constant text := '7ab8bfdcc903716ee79cb0c14145974b5af4bc4690bd869fbd028408d1642c8a';
  after_digest constant text := '13b4d220ca703fa13d0906a244a4c5311dd517dc3519df8e6f59b2ca3d93788e';
  actual text;
begin
  if to_regprocedure('wantiss_import_private.general_visible_catalogue_ids(uuid,uuid,uuid[],uuid)') is null
    then raise exception 'Missing catalogue visibility authority'; end if;
  select encode(sha256(convert_to(prosrc,'UTF8')),'hex') into strict actual from pg_proc where oid=target;
  if actual=after_digest then return; end if;
  if actual<>before_digest then raise exception 'Unexpected arrivals body'; end if;
  execute replace(pg_get_functiondef(target),
    'wantiss_import_private.catalogue_visible(c.id,p_market_id,actor)',
    'c.id in (select id from wantiss_import_private.general_visible_catalogue_ids(p_market_id,actor,null,null))');
  if (select encode(sha256(convert_to(prosrc,'UTF8')),'hex') from pg_proc where oid=target) is distinct from after_digest
    then raise exception 'Arrivals reconstruction drift'; end if;
end $recovery$;
