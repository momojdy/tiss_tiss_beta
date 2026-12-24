import copy
import json
from pathlib import Path
import sys
from compare655 import ledger

def reject(rows):
    try:
        ledger(rows)
    except ValueError:
        return
    raise RuntimeError('Accepted ledger drift')

source=json.loads(Path(sys.argv[1]).read_text())
rows=[dict(version=r['version'],statements=r['statement_count'],md5=r['sql_md5']) for r in source]
ledger(rows)
reject(rows[:-1])
reject(rows+[rows[-1]])
for i in [0,*range(642,655)]:
    altered=copy.deepcopy(rows)
    altered[i]['md5']='changed'
    reject(altered)
print('PASS rejects missing, duplicate, historical and all 13 incremental fingerprint changes')
