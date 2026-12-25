import json,sys,hashlib,subprocess
from pathlib import Path
a=Path(__file__).resolve().parent
sys.path.insert(0,str(a.parent/'dec24/evening'))
from compare656 import check,require

def validate(rows):
    rows=sorted(rows,key=lambda r:r['version'])
    require(len(rows)==659,'ledger length')
    check(rows[:656])
    receipt=json.loads((a/'receipt.json').read_text())
    payload=','.join(r['version']+':'+str(r['statements'])+':'+(r['md5'] or '-') for r in rows)
    require(hashlib.sha256(payload.encode()).hexdigest()==receipt['ledger']['digest'],'ledger drift')
    for r,d in zip(rows[-4:],receipt['delta'],strict=True):
        source,=(a.parents[2]/'supabase/migrations').glob(d['version']+'_*.sql')
        require(r==dict(version=d['version'],statements=1,md5=d['digest']) and
                hashlib.md5(source.read_bytes()).hexdigest()==d['digest'],'General drift')
    print('PASS 659 aggregate and all four exact General migrations')

if __name__=='__main__':
    left,right=sys.argv[1:]
    if left=='--ledger-only':
        validate([dict(version=r['version'],statements=r['statement_count'],md5=r['sql_md5'])
                  for r in json.loads(Path(right).read_text())])
    else:
        for folder in [left,right]:
            doc=json.loads((Path(folder)/'application-and-platform-catalog.json').read_text())
            validate([{k:r[k] for k in ('version','statements','md5')} for r in doc['migration_history']])
            require(all(r['row_security'] for r in doc['relations'] if r['kind'] in ('r','p')),'missing RLS')
            require({r['schema'] for k in ('routines','relations') for r in doc[k]} ==
                    {'public','private','stayz_private','wantiss_import_private','wantiss_search_private',
                     'wantiss_journey_private','wantiss_achievement_private','wantiss_discovery_private'},'schema drift')
        subprocess.run([sys.executable,a.parent/'baseline-gate/baseline/compare-snapshots.py',left,right,
                        '--expect-tables','277','--expect-routines','1038'],check=True)
