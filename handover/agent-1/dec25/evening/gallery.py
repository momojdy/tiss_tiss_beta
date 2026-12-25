from pathlib import Path
import subprocess,tempfile
a=Path(__file__).resolve().parent
parent=a.parent
setup=(parent/'test.py').read_text().split('with tempfile.TemporaryDirectory()')[0]
# Reuse the existing local-only synthetic bootstrap up to its first test.
context={'__file__':str(parent/'test.py')}
exec(compile(setup,'test.py','exec'),context)
prefix=context['s'].split('  const digest=')[0]
with tempfile.TemporaryDirectory() as tmp:
    f=Path(tmp)/'gallery.cjs'
    f.write_text(prefix+(a/'gallery.cjs.txt').read_text())
    subprocess.run(['node',f,context['base'],parent],check=True)
