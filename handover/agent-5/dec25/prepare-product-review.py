"""Render 0085 after 0083 and 0084, retaining previously staged seller questions and stock."""
from pathlib import Path
import sys
patch, = (Path(__file__).resolve().parents[1] / 'patches').glob('0085-*.patch')
lines = patch.read_text().splitlines(keepends=True)
target = Path(sys.argv[1]) / 'src/screens/businessSpace/GeneralProductsWorkspace.tsx'
row, = (s for s in target.read_text().splitlines() if '<GeneralVariantPhotos productId=' in s)
original, = (s[1:].rstrip('\n') for s in lines if s.startswith('- ') and '<GeneralVariantPhotos productId=' in s)
expected = original.replace('<GeneralProductControls ', '<GeneralProductQuestions productId={d.product_id} primaryMarket={d.market_id} markets={d.listing_markets??[]}/><GeneralProductControls ').replace("currency={d.currency??'USD'} skus={d.published_skus??[]}", "currency={d.currency??'USD'} draftId={d.id} editorRevision={d.revision} onDraftChanged={refresh}")
if row not in (original,expected):
    sys.exit('Review the current product controls before combining patches')
if row == original:
    sys.stdout.write(''.join(lines))
else:
    changed = [s.replace(original,row) for s in lines if not s.startswith('index ')]
    if sum(row in s for s in changed) != 2:
        sys.exit('Unexpected control hunk')
    sys.stdout.write(''.join(changed))
