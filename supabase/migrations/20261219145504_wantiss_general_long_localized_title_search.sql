-- Keep the eight-independent-token ceiling. Longer input is one contiguous title phrase.
CREATE OR REPLACE FUNCTION wantiss_import_private.general_localized_search_rank(p_product uuid, p_source_title text, p_source_description text, p_query text)
 RETURNS integer
 LANGUAGE sql
 STABLE
 SET search_path TO ''
AS $function$
 with q as (
  select wantiss_import_private.general_search_compact(p_query) phrase,
   array(select distinct wantiss_import_private.general_search_compact(word) from regexp_split_to_table(btrim(p_query),'[[:space:]]+') word
    where wantiss_import_private.general_search_compact(word)<>'') tokens
 ), texts as (
  select p_source_title title,p_source_description description,'{}'::text[] terms
  union all
  select l.title,l.description,l.search_terms from wantiss_import_private.general_product_localizations l
   where l.product_id=p_product and l.source_title=p_source_title and l.source_description is not distinct from p_source_description
 ), matched as (
  select case
    when wantiss_import_private.general_search_compact(title)=q.phrase then 4
    when position(q.phrase in wantiss_import_private.general_search_compact(title))=1 then 3
    when position(q.phrase in wantiss_import_private.general_search_compact(title))>0 then 2
    else 1 end as rank
  from texts cross join q
  where q.phrase<>'' and (
    (cardinality(q.tokens)>8 and position(q.phrase in wantiss_import_private.general_search_compact(title))>0)
    or (cardinality(q.tokens) between 1 and 8 and not exists(select 1 from unnest(q.tokens) t where position(t in wantiss_import_private.general_search_compact(concat_ws(' ',title,description,array_to_string(terms,' '))))=0)))
 )
 select coalesce(max(rank),0) from matched
$function$;
-- Preserve deployed eligibility, personalization, pagination, grants and authorization.
do $migration$
declare
  f record;
  body text;
  n integer := 0;
begin
  for f in select p.oid from pg_proc p join pg_namespace s on s.oid=p.pronamespace
    where s.nspname='wantiss_search_private' and p.proname in ('market_search_v4','market_search_v5','market_search_v6')
  loop
    body:=pg_get_functiondef(f.oid);
    if position('if cardinality(tokens)>8 or cardinality(tokens)=0 then' in body)=0
       or position('general_localized_search_rank(c.id,c.title,c.description,p_query)' in body)=0
       or position('catalogue_visible(c.id,p_market_id,u)' in body)=0
    then raise exception 'Unexpected market search definition %',f.oid; end if;
    body:=replace(body,'if cardinality(tokens)>8 or cardinality(tokens)=0 then',
      'if cardinality(tokens)>8 then tokens:=array[compact_query]; end if;
 if cardinality(tokens)=0 then');
    execute body;
    n:=n+1;
  end loop;
  if n<>3 then raise exception 'Expected three localized market search versions'; end if;
end
$migration$;