"""Emit an isolated forward/rollback SQL candidate from the reviewed functions only."""
import argparse
import hashlib
import re
from pathlib import Path

parser = argparse.ArgumentParser()
parser.add_argument('target', choices=['goodies','stayz','general','publication'])
parser.add_argument('--rollback', action='store_true')
args = parser.parse_args()


def routine(version, name):
    file, = Path('supabase/migrations').glob(version + '_*.sql')
    found, = re.finditer(r'create (?:or replace )?function ' + re.escape(name) +
                         r'\(.*?as (\$\w*\$).*?\1\s*;', file.read_text(), re.S | re.I)
    body = found.group().split(found[1])[1]
    digest = hashlib.sha256(body.encode()).hexdigest()
    schema, routine_name = name.split('.')
    if not args.rollback:
        print(f"""do $guard$
begin
  if to_regprocedure('private.wantiss_lock_workspace_manager(uuid)') is null
     or (select count(*) from pg_catalog.pg_proc p
         where p.pronamespace='{schema}'::regnamespace and p.proname='{routine_name}'
         and p.prosecdef and encode(sha256(convert_to(p.prosrc,'UTF8')),'hex')='{digest}') <> 1
  then raise exception 'Missing dependency or changed routine {name}'; end if;
end $guard$;""")
    return found.group().replace('create function ', 'create or replace function ', 1)


def replace(sql, before, after):
    if sql.count(before) != 1:
        raise ValueError('Unexpected source, review before applying')
    return sql if args.rollback else sql.replace(before, after)


check = 'perform private.wantiss_lock_workspace_manager(p_business);'
print("begin;\nset local lock_timeout='3s';")
if args.target == 'publication':
    publish = routine('20261218135223', 'public.wantiss_general_publish')
    start = publish.index('  if not wantiss_import_private.catalogue_publication_allowed')
    end = publish.index('  if product.status=', start)
    gate = publish[start:end]
    lock = '  select * into product from wantiss_import_private.general_catalogue where draft_id=draft.id for update;'
    if gate.count(lock) != 1:
        raise ValueError('Unexpected product lock')
    final = gate.replace(lock,'').replace('if not wantiss_import_private.catalogue_publication_allowed',
                                         'if wantiss_import_private.catalogue_publication_allowed').replace(
                                         'draft.id,auth.uid()) then','draft.id,auth.uid()) is not true then')
    print(replace(publish, gate, lock + """
  perform private.wantiss_lock_workspace_manager(p_business_id);
  if wantiss_import_private.general_member(p_business_id,auth.uid()) is not true then
    raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
  end if;
  perform 1 from wantiss_import_private.general_catalogue_pilot_grants
    where business_id=p_business_id and capability='publish' for share;
""" + final))
elif args.target == 'general':
    save = routine('20261217110401', 'public.wantiss_general_save_draft')
    anchor = ' if d.revision is distinct from p_revision'
    print(replace(save, anchor, """ perform private.wantiss_lock_workspace_manager(p_business_id);
 if wantiss_import_private.general_member(p_business_id,auth.uid()) is not true then
   raise exception 'GENERAL_NOT_AUTHORIZED' using errcode='42501';
 end if;
""" + anchor))
elif args.target == 'goodies':
    save = routine('20261116132657', 'public.goodies_vendor_save_product')
    availability = routine('20261217174815', 'public.goodies_vendor_set_product_availability')
    verify = check + """
  if private.goodies_merchant_can_operate(p_business) is not true then
    raise exception 'Store access changed' using errcode='42501';
  end if;
"""
    print(replace(save, '  if p_id is null then', """  if p_id is not null then
    perform 1 from public.goodies_products where id=p_id and business_id=p_business for update;
    if not found then raise exception 'Product not found in your store' using errcode='P0002'; end if;
  end if;
  """ + verify + '  if p_id is null then'))
    anchor = "  if v_available and v_row.review_status='rejected' then"
    print(replace(availability, anchor, '  ' + verify + anchor))
else:
    save = routine('20261206170826', 'private.wantiss_stayz_vendor_save_v1')
    review = routine('20261206170826', 'private.wantiss_stayz_review_decision_v1')
    for anchor in ['    select listing_id into saved_id', '    if listing.updated_at is distinct']:
        save = replace(save, anchor, '    ' + check + '\n' + anchor)
    print(save)
    anchor = '  if p_publish is null'
    permissions = review[review.index('  if auth.uid()'):review.index('  select * into strict')]
    print(replace(review, anchor, permissions + anchor))
print('commit;')
