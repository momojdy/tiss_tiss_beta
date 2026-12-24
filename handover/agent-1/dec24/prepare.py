"""Build independent handover SQL without assigning versions or opening a connection."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys

here = Path(__file__).resolve().parent
previous = here.parent / 'dec21'
receipt = json.loads((here/'metadata.json').read_text())
gate = {(row['routine'],row['args']):row for row in receipt['gate']}
out = here/'forward'
out.mkdir(exist_ok=True)
if len(sys.argv)>1:
    rows=json.loads(Path(sys.argv[1]).read_text())
    text=','.join(r['version']+':'+str(r['statement_count'])+':'+(r['sql_md5'] or '-') for r in rows)
    prefix=json.loads((here/'dependencies.json').read_text())['prefix'][0]
    assert len(rows)==prefix['n'] and hashlib.sha256(text.encode()).hexdigest()==prefix['digest']
    print('PASS historical 642 aggregate including empty entries')
def source(version):
    file,=Path('supabase/migrations').glob(version+'_*.sql')
    return file.read_text()

def match(version,name,args,grants):
    row=gate[name,args]
    bodies=re.findall(r'function\s+'+re.escape(name)+r'\(.*?\bas\s+(\$\w*\$)(.*?)\1',source(version),re.S|re.I)
    assert any(hashlib.sha256(b.encode()).hexdigest()==row['body'] for _,b in bodies), name
    assert row['owner']=='postgres' and [row[k] for k in ('anon','signed_in','service')]==grants,name
    print('PASS',name,args,version)

for name,args in [('public.wantiss_unread_message_counts','uuid'),('public.wantiss_unread_message_counts',''),('public.wantiss_secure_messages','uuid')]:
    match('20261221152603',name,args,[False,True,True])
match('20261221135250','private.wantiss_send_inbox_cursor_refresh','',[False,False,False])
match('20261220072600','public.preview_inbox_phone','text, text',[False,True,False])
match('20261220072600','public.claim_preview_inbox','uuid',[False,False,True])
match('20261221163813','public.wantiss_send_voice_message','uuid, uuid, text, integer, uuid',[False,True,False])
match('20261221160111','public.wantiss_forward_message','uuid, uuid, uuid[], uuid',[False,True,False])
match('20261221153640','public.wantiss_report_chat_message','uuid, uuid',[False,True,False])
assert receipt['counts']['triggers']==1
assert not any('stayz_vendor_save_v1' in n or 'stayz_review_decision_v1' in n for n,_ in gate)
assert gate['public.stayz_book_quote','uuid, text']['body'] in (previous/'stayz-deadline.unversioned.sql').read_text()
for row in json.loads((previous/'merchant-bodies.json').read_text()):
    item,=[g for (name,args),g in gate.items() if name==row['routine']]
    assert item['owner']=='postgres' and item['body']==row['body'] and item['prosecdef']==row['prosecdef']
    if row['routine']=='public.goodies_products_enforce_update_moderation':
        assert not item['anon'] and not item['signed_in']
    elif row['routine'].startswith('public.'):
        assert item['signed_in'] and not item['anon']
for target in ['goodies','general','publication','stayz']:
    raw=subprocess.check_output([sys.executable,previous/'merchant-upgrade.py',target],text=True)
    (out/(target+'.unversioned.sql')).write_text(raw)
print('PASS reviewed source bodies, permissions, one cursor trigger and generated four feature upgrades')
