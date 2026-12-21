"""Compare only tracked source and approved routine body fingerprints."""
import hashlib
import json
from pathlib import Path
import re

rows = json.loads(Path(__file__).with_name('merchant-bodies.json').read_text())
files = sorted(Path('supabase/migrations').glob('*.sql'))
seen = {}
for file in files:
    raw = file.read_text()
    for row in rows:
        name = row['routine']
        match = re.search(r'create (?:or replace )?function '+re.escape(name)+
                          r'\(.*?\bas\s+(\$\w*\$)(.*?)\1', raw, re.I | re.S)
        if match:
            seen[name] = (file.name[:14], hashlib.sha256(match[2].encode()).hexdigest() == row['body'])
for row in rows:
    print(row['routine'], *seen[row['routine']])
if not all(seen[row['routine']][1] for row in rows):
    raise SystemExit(1)
