#!/usr/bin/env bash
set -euo pipefail
for file in extension/*.js; do node --check "$file"; done
for test in tests/*.cjs; do node "$test"; done
python3 - <<'PY'
import json, pathlib, zipfile
root = pathlib.Path('extension')
manifest = json.loads((root/'manifest.json').read_text())
assert manifest['manifest_version'] == 3
for name in [*manifest['icons'].values(), manifest['chrome_url_overrides']['newtab'], manifest['background']['service_worker']]:
    assert (root/name).is_file()
with zipfile.ZipFile('tablo-store.zip','w',zipfile.ZIP_DEFLATED) as out:
    for f in sorted(root.iterdir()):
        if f.suffix in {'.js','.css','.html','.png'} or f.name=='manifest.json':
            out.write(f,f.name)
with zipfile.ZipFile('tablo-store.zip') as archive:
    assert archive.testzip() is None
    assert 'manifest.json' in archive.namelist()
PY
