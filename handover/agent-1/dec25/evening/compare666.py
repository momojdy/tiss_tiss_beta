import hashlib,json,re,sys,subprocess
from pathlib import Path
a=Path(__file__).resolve().parent
sys.path.insert(0,str(a.parent))
from compare659 import validate,require
receipt=json.loads((a/'catalog.json').read_text())
migrations=a.parents[3]/'supabase/migrations'

def validate666(rows):
    rows=sorted(rows,key=lambda r:r['version'])
    require(len(rows)==666,'expected 666')
    validate(rows[:660])
    payload=','.join(r['version']+':'+str(r['statements'])+':'+(r['md5'] or '-') for r in rows)
    require(hashlib.sha256(payload.encode()).hexdigest()==receipt['aggregate']['digest'],'ledger drift')
    current={}
    for row in rows[-7:]:
        path,=migrations.glob(row['version']+'_*.sql')
        require(row['statements']==1 and hashlib.md5(path.read_bytes()).hexdigest()==row['md5'],'statement drift')
        for match in re.finditer(r'create (?:or replace )?function ([\w.]+)\(.*?\bas\s+(\$\w*\$)(.*?)\2\s*;',path.read_text(),re.I|re.S):
            current[match[1]]=hashlib.sha256(match[3].encode()).hexdigest()
    for name,digest in current.items():
        f,=[r for r in receipt['functions'] if r['nspname']+'.'+r['proname']==name]
        require(f['body']==digest,name+' drift')
        print('PASS latest definition',name)
    require(len(current)==8,'missing resolver')
    for name in ['wantiss_general_publish','wantiss_general_save_draft','wantiss_merchant_manager_prepare_pilot_market']:
        old,=[r for r in json.loads((a.parent/'receipt.json').read_text())['functions'] if r['proname']==name]
        require(old in receipt['functions'],name+' guard needs review')
    print('PASS 666 ledger, seven exact migrations, three unchanged General guard inputs including role grants')

if __name__=='__main__':
    left,right=sys.argv[1:]
    if left=='--ledger-only':
        validate666([dict(version=r['version'],statements=r['statement_count'],md5=r['sql_md5']) for r in json.loads(Path(right).read_text())])
    else:
        for folder in [left,right]:
            doc=json.loads((Path(folder)/'application-and-platform-catalog.json').read_text())
            validate666([{k:r[k] for k in ('version','statements','md5')} for r in doc['migration_history']])
            require(all(r['row_security'] for r in doc['relations'] if r['kind'] in ('r','p')),'missing RLS')
            require({r['schema'] for k in ('routines','relations') for r in doc[k]} ==
                    {'public','private','stayz_private','wantiss_import_private','wantiss_search_private',
                     'wantiss_journey_private','wantiss_achievement_private','wantiss_discovery_private'},'schema drift')
        subprocess.run([sys.executable,a.parents[1]/'baseline-gate/baseline/compare-snapshots.py',left,right,
                        '--expect-tables','279','--expect-routines','1041'],check=True)
