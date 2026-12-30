"""Read-only check of the recovery snapshot. Never overwrite later work."""
import hashlib
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
record = json.loads((ROOT / 'docs/frenzies/ORIGINAL_DESIGN_RESTORED.json').read_text())
changed = [
    name for name, expected in record['files'].items()
    if hashlib.sha256((ROOT / name).read_bytes()).hexdigest() != expected
]
if changed:
    raise SystemExit('Changed since restoration: ' + ', '.join(changed))
print('All recovered screens and shared components match the restoration snapshot.')
