"""Build from hash-checked authoritative source. No database connection."""
import re,json,hashlib
from pathlib import Path
a=Path(__file__).resolve().parent
receipt=json.loads((a/'receipt.json').read_text())
sha=lambda x:hashlib.sha256(x.encode()).hexdigest()
def get(version,name):
    source,=(a.parents[2]/'supabase/migrations').glob(version+'_*.sql')
    m,=re.finditer(r'create (?:or replace )?function '+re.escape(name)+r'\(.*?\bas\s+(\$\w*\$)(.*?)\1\s*;',source.read_text(),re.I|re.S)
    f,=[r for r in receipt['functions'] if r['nspname']+'.'+r['proname']==name]
    if f['body']!=sha(m[2]):raise ValueError(name+' drift')
    return f,m[2],m[0].replace('create function ','create or replace function ',1)

for name in ['catalogue_pilot_can_publish','catalogue_pilot_can_publish_directly','catalogue_publication_allowed']:
    get('20261224154215','wantiss_import_private.'+name)
for name in ['general_ready_media_sources','general_resolve_staged_kit_options']:
    get('20261224184044','wantiss_import_private.'+name)
get('20261217110401','wantiss_import_private.general_member')
get('20261224184044','public.wantiss_general_media_admit')
for target,version,name in [('general','20261217110401','wantiss_general_save_draft'),('publication','20261224154215','wantiss_general_publish')]:
    f,body,ddl=get(version,'public.'+name)
    if not f['prosecdef'] or f['anon'] or f['service'] or not f['signed_in'] or f['owner']!='postgres':raise ValueError('unexpected ACL')
    gate="""  perform private.wantiss_lock_workspace_manager(p_business_id);
  if wantiss_import_private.general_member(p_business_id,auth.uid()) is not true then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
"""
    if target=='general':
        anchor=' if d.revision is distinct from p_revision'
        new=body.replace(anchor,"""  perform 1 from public.wantiss_shopping_markets where market_id=p_market_id for share;
"""+gate+anchor)
    else:
        anchor='  if not wantiss_import_private.catalogue_publication_allowed'
        row='  select * into product from wantiss_import_private.general_catalogue where draft_id=draft.id for update;'
        if body.count(row)!=1:raise ValueError('product lock')
        new=body.replace(row+'\n','').replace(anchor,row+"""
  perform 1 from public.wantiss_shopping_markets where market_id=draft.market_id for share;
  perform 1 from wantiss_import_private.general_catalogue_pilot_grants
    where business_id=p_business_id and capability='publish' for share;
"""+gate+'  if wantiss_import_private.catalogue_publication_allowed').replace('draft.id,auth.uid()) then','draft.id,auth.uid()) is not true then')
    if body.count(anchor)!=1 or new==body:raise ValueError(name)
    for undo in [False,True]:
        before,after=(new,body) if undo else (body,new)
        sig='public.'+name+'('+','.join(p.split()[-1] for p in f['args'].split(', '))+')'
        sql=f"""begin;
set local lock_timeout='3s';
do $guard$
declare target regprocedure := '{sig}'::regprocedure;
begin
 if to_regprocedure('private.wantiss_lock_workspace_manager(uuid)') is null then raise exception 'Missing manager lock'; end if;
 if not exists(select from pg_proc where oid=target and prosecdef and provolatile='v'
  and pg_get_userbyid(proowner)='postgres' and has_function_privilege('authenticated',oid,'execute')
  and not has_function_privilege('anon',oid,'execute') and not has_function_privilege('service_role',oid,'execute')
  and encode(sha256(convert_to(prosrc,'UTF8')),'hex')='{sha(before)}') then raise exception 'General body or role drift'; end if;
end $guard$;
{ddl.replace(body,after)}
commit;
"""
        (a/(target+('.rollback.sql' if undo else '.unversioned.sql'))).write_text(sql)
    print('PASS',name,sha(body),'->',sha(new))
