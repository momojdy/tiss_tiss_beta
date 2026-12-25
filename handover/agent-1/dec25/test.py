"""Extend pinned assertions in a temporary runner, retaining the original cases."""
from pathlib import Path
import subprocess,hashlib,tempfile
a=Path(__file__).resolve().parent
base=a.parent/'dec21'
s=(base/'merchant.test.cjs').read_text()
if hashlib.sha256(s.encode()).hexdigest()!='1af1ec7f126cf2917c190ac244a4adad104eba5532b9a90270a77f053d2ca11b':raise ValueError('fixture drift')
s=s.replace('__dirname','fixtureRoot').replace("require('../delivery3","require(fixtureRoot+'/../delivery3")
s="const fixtureRoot=process.argv[2],here=process.argv[3];\n"+s
s=s.replace('const sql=(target,...args)=>','''const sql=(target,...args)=>['general','publication'].includes(target)?
 read(here+'/'+target+(args.length?'.rollback.sql':'.unversioned.sql')):''')
s=s.replace("await db.query(sql('general','--rollback'));","await db.query(general.slice(general.indexOf('create function public.wantiss_general_save_draft'),general.indexOf('revoke all on function public.wantiss_general_list_drafts')));")
s=s[:s.index('  for (const [file,fn]')]+"""
  const current=migration('20261224154215_wantiss_general_permanent_eligible_merchant_publication');
  const section=(name,end)=>current.slice(current.indexOf('CREATE OR REPLACE FUNCTION '+name),current.indexOf(end,current.indexOf('CREATE OR REPLACE FUNCTION '+name)));
  await db.query(section('wantiss_import_private.catalogue_pilot_can_publish(', 'CREATE OR REPLACE FUNCTION wantiss_import_private.catalogue_public_grant'));
  await db.query(section('wantiss_import_private.catalogue_publication_allowed(', '-- capability,'));
  await db.query('revoke all on function public.wantiss_general_save_draft,public.wantiss_general_publish from public;grant execute on function public.wantiss_general_save_draft,public.wantiss_general_publish to authenticated;');
  await db.query(read(here+'/media.fixture.sql'));
  const media=migration('20261224184044_wantiss_general_supplier_media_aliases_and_kit_options');
  await db.query(media.slice(0,media.indexOf('CREATE OR REPLACE FUNCTION public.wantiss_general_get_draft')));
  await db.query('revoke all on function public.wantiss_general_media_admit from public;grant execute on function public.wantiss_general_media_admit to service_role');
  await db.query(read('supabase/tests/general_supplier_media_aliases.sql'));
"""+s[s.index('  const onboarding='):]
# The current eligibility predicate requires a listed market even for reviewed publication.
line="  await db.query('insert into public.wantiss_shopping_markets values($1,true)',[id(55)]);"
s=s.replace(line,'').replace('  await assert.rejects(post(),/GENERAL_REVIEW_REQUIRED/);',line+"""
  await db.query('update wantiss_import_private.general_drafts set market_id=$1',[id(55)]);
"""+(a/'cases.cjs.txt').read_text()+'  await assert.rejects(post(),/GENERAL_REVIEW_REQUIRED/);',1)
s=s.replace("  const secondPublisher=", (a/'withdraw.cjs.txt').read_text()+"  const secondPublisher=")
if __import__("sys").argv[1:]==["--market"]:
    s=s[:s.index("  const digest=")]+(a/"market.cjs.txt").read_text()
if __import__("sys").argv[1:]==["--options"]:
    s=s[:s.index("  const digest=")]+(a/"options.cjs.txt").read_text()
with tempfile.TemporaryDirectory() as tmp:
    script=Path(tmp)/'runner.cjs'
    script.write_text(s)
    subprocess.run(['node',script,base,a],check=True)
