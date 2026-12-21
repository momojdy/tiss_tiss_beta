"""Locate exact tracked body matches for hosted catalogue marker candidates."""
import hashlib
import json
from pathlib import Path
import re

rows = json.loads(Path(__file__).with_name('catalogue.json').read_text())
pattern = re.compile(r'create (?:or replace )?function ([a-z_0-9.]+)\s*\([^;]*?\bas\s+(\$\w*\$)(.*?)\2', re.I | re.S)
matches = {}
for file in sorted(Path('supabase/migrations').glob('*.sql')):
    for result in pattern.finditer(file.read_text()):
        name = result[1].lower()
        matches[name,hashlib.sha256(result[3].encode()).hexdigest()] = file.name[:14]
        if file.name.startswith('20261219134642') and name in (
                'public.wantiss_general_shop_discover','wantiss_import_private.catalogue_discover'):
            edit, = file.parent.glob('20261219182202_*.sql')
            change, = re.findall(re.escape("('"+name+"(") + r"[^\n]+\n '([^']+)',\n '([^']+)'", edit.read_text())
            assert result[3].count(change[0]) == 1
            patched = result[3].replace(*change)
            matches[name,hashlib.sha256(patched.encode()).hexdigest()] = '20261219134642 + 20261219182202'
        if name == 'public.wantiss_general_arrivals' and file.name.startswith('20261219065911'):
            original = result[3]
            old = 'wantiss_import_private.catalogue_visible(c.id,p_market_id,actor)'
            new = 'c.id in (select id from wantiss_import_private.general_visible_catalogue_ids(p_market_id,actor,null,null))'
            assert original.count(old) == 1
            patched = original.replace(old,new)
            matches[name,hashlib.sha256(patched.encode()).hexdigest()] = '20261219065911 + reconstructed arrival predicate'
for row in rows:
    print(row['routine'],row['args'],matches.get((row['routine'],row['body']),'no exact body'))
if not all((row['routine'],row['body']) in matches for row in rows):
    raise SystemExit('Missing exact routine body')
