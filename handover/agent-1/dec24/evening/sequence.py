"""Reuse the pinned synthetic bootstrap only. Run actual forward files in one cluster."""
from pathlib import Path
import hashlib
import subprocess
import tempfile

here = Path(__file__).resolve().parent
base = here.parents[1] / 'dec21'
source = (base/'merchant.test.cjs').read_text()
if hashlib.sha256(source.encode()).hexdigest() != '1af1ec7f126cf2917c190ac244a4adad104eba5532b9a90270a77f053d2ca11b':
    raise ValueError('Review changed fixture before reuse')
setup = source[:source.index('  const actor=')].replace('__dirname', 'fixtureRoot')
setup = setup.replace("require('../delivery3/tests/native-postgres.cjs')",
                      "require(fixtureRoot+'/../delivery3/tests/native-postgres.cjs')")
setup = setup.replace('restore existing authorities, enforce membership after waits and roll back',
                      'combined forward and independent rollback isolation')
with tempfile.TemporaryDirectory() as folder:
    entry = Path(folder)/'sequence.cjs'
    entry.write_text("const fixtureRoot=process.argv[2],forward=process.argv[3];\n"+setup+
                     (here/'sequence-body.cjs.txt').read_text())
    subprocess.run(['node',entry,base,here.parent/'forward'],check=True)
