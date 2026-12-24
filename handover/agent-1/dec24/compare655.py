"""Validate the December 24 reference before delegating both manifests to the protected comparator."""
from pathlib import Path
import argparse
import hashlib
import json
import subprocess
import sys

here = Path(__file__).resolve().parent
meta = json.loads((here/'metadata.json').read_text())
prefix = json.loads((here/'dependencies.json').read_text())['prefix'][0]


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def ledger(rows):
    rows = sorted(rows, key=lambda r: r['version'])
    require(len(rows) == len({r['version'] for r in rows}) == meta['counts']['ledger'], 'ledger missing or duplicated')
    require(sum(r['statements'] == 0 for r in rows) == meta['counts']['empty'], 'historical empty count changed')
    old = rows[:prefix['n']]
    payload = ','.join(r['version']+':'+str(r['statements'])+':'+(r['md5'] or '-') for r in old)
    require(hashlib.sha256(payload.encode()).hexdigest() == prefix['digest'], 'historical ledger changed')
    new = rows[len(old):]
    require(len(new) == len(meta['delta']), 'wrong increment length')
    for row, ref in zip(new, meta['delta']):
        require((row['version'],row['statements'],row['md5']) ==
                (ref['version'],ref['statement_count'],ref['sql_md5']), 'unexpected increment')
    print('PASS historical aggregate, 28 empty entries and all 13 additions',flush=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('reference',type=Path)
    parser.add_argument('restored',nargs='?',type=Path)
    parser.add_argument('--ledger-only',action='store_true')
    args = parser.parse_args()
    if args.ledger_only:
        export = json.loads(args.reference.read_text())
        ledger([dict(version=r['version'],statements=r['statement_count'],md5=r['sql_md5']) for r in export])
        return 0
    if not args.restored:
        parser.error('Specify the isolated restore snapshot')
    for folder in (args.reference,args.restored):
        doc = json.loads((folder/'application-and-platform-catalog.json').read_text())
        ledger(doc['migration_history'])
        require(all(row['row_security'] for row in doc['relations'] if row['kind'] in ('r','p')), 'RLS missing')
        schemas = {row['schema'] for k in ('routines','relations') for row in doc[k]}
        require(schemas == {'public','private','stayz_private','wantiss_import_private','wantiss_search_private',
                            'wantiss_journey_private','wantiss_achievement_private','wantiss_discovery_private'}, 'schema scope changed')
    return subprocess.call([sys.executable,here.parent/'baseline-gate/baseline/compare-snapshots.py',
                            args.reference,args.restored,'--expect-tables','276','--expect-routines','1034'])


if __name__ == '__main__':
    sys.exit(main())
