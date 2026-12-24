"""Validate the sidecar, then reuse the protected comparison gate without changing 655."""
import hashlib
import json
from pathlib import Path
import sys
import subprocess
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from compare655 import ledger, require, here


def check(rows):
    ordered = sorted(rows, key=lambda r: r['version'])
    require(len(ordered)==656, 'wrong version count')
    ledger(ordered[:-1])
    payload = ','.join(r['version']+':'+str(r['statements'])+':'+(r['md5'] or '-') for r in ordered)
    require(hashlib.sha256(payload.encode()).hexdigest()=='2264e6a257c01edf2b244da1e547530a88c4e6183f48bb480da865fff540133d', 'changed ledger')
    last = ordered[-1]
    source = next((here.parents[2]/'supabase/migrations').glob('20261224145933_*.sql'))
    require(last['version']=='20261224145933' and last['statements']==1 and
            last['md5']==hashlib.md5(source.read_bytes()).hexdigest(), 'browse source drift')
    print('PASS 656 aggregate, exact Group Buy browse statement and 28 historical empty entries', flush=True)


if __name__=='__main__':
    if len(sys.argv)==3 and sys.argv[1]=='--ledger-only':
        rows=json.loads(Path(sys.argv[2]).read_text())
        check([dict(version=r['version'],statements=r['statement_count'],md5=r['sql_md5']) for r in rows])
    elif len(sys.argv)==3:
        for folder in map(Path, sys.argv[1:]):
            doc=json.loads((folder/'application-and-platform-catalog.json').read_text())
            check(doc['migration_history'])
            require(all(r['row_security'] for r in doc['relations'] if r['kind'] in ('r','p')), 'missing RLS')
            require({r['schema'] for k in ('routines','relations') for r in doc[k]} ==
                    {'public','private','stayz_private','wantiss_import_private','wantiss_search_private',
                     'wantiss_journey_private','wantiss_achievement_private','wantiss_discovery_private'}, 'schema drift')
        sys.exit(subprocess.call([sys.executable,here.parent/'baseline-gate/baseline/compare-snapshots.py',
                                  *sys.argv[1:],'--expect-tables','276','--expect-routines','1036']))
    else:
        sys.exit('Specify --ledger-only FILE or REFERENCE_DIR RESTORED_DIR')
