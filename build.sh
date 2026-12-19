#!/usr/bin/env bash
set -euo pipefail
for file in extension/*.js; do node --check "$file"; done
for test in tests/*.cjs; do node "$test"; done
python3 - <<'PY'
import json, pathlib, shutil, zipfile
root = pathlib.Path('extension')
manifest = json.loads((root/'manifest.json').read_text())
# The website demo is the real extension page with an in-memory browser API shim.
demo = pathlib.Path('docs/demo')
for item in demo.iterdir():
    if item.name != 'demo-api.js':
        item.unlink()
runtime = sorted(f for f in root.iterdir()
                 if f.suffix in {'.js','.css','.png'} or f.name == 'index.html')
for f in runtime:
    shutil.copy2(f, demo/f.name)
html = (root/'index.html').read_text()
marker = '<script src="brand.js" defer></script>'
assert marker in html
(demo/'index.html').write_text(html.replace(
    marker, '<script src="demo-api.js" defer></script>\n  ' + marker, 1))
assert manifest['manifest_version'] == 3
files = sorted(f for f in root.iterdir()
               if f.suffix in {'.js','.css','.html','.png'} or f.name == 'manifest.json')
for name in [*manifest['icons'].values(), manifest['chrome_url_overrides']['newtab'], manifest['background']['service_worker']]:
    assert (root/name).is_file()

with zipfile.ZipFile('tablo-store.zip','w',zipfile.ZIP_DEFLATED) as out:
    for f in files:
        out.write(f,f.name)
with zipfile.ZipFile('tablo-store.zip') as archive:
    assert archive.testzip() is None
    assert 'manifest.json' in archive.namelist()

# Firefox loads background scripts instead of a service worker and has no
# Chrome favicon API or favicon permission.
firefox = json.loads(json.dumps(manifest))
firefox['permissions'] = [p for p in manifest['permissions'] if p != 'favicon']
firefox['background'] = {'scripts': ['brand.js', 'capture.js']}
firefox['browser_specific_settings'] = {
    'gecko': {
        'id': 'tablo@kuzmi4.github.io',
        'strict_min_version': '140.0',
        'data_collection_permissions': {'required': ['none']},
    }
}
for name in firefox['background']['scripts']:
    assert (root/name).is_file()
assert 'favicon' not in firefox['permissions']

build = pathlib.Path('build/firefox')
shutil.rmtree(build, ignore_errors=True)
build.mkdir(parents=True)
for f in files:
    shutil.copy2(f, build/f.name)
(build/'manifest.json').write_text(json.dumps(firefox, ensure_ascii=False, indent=2) + '\n')

with zipfile.ZipFile('tablo-firefox.zip','w',zipfile.ZIP_DEFLATED) as out:
    for f in sorted(build.iterdir()):
        out.write(f,f.name)
with zipfile.ZipFile('tablo-firefox.zip') as archive:
    assert archive.testzip() is None
    stored = json.loads(archive.read('manifest.json'))
    assert stored['background'] == {'scripts': ['brand.js', 'capture.js']}
    assert stored['browser_specific_settings']['gecko']['id'] == 'tablo@kuzmi4.github.io'
    assert 'favicon' not in stored['permissions']
PY
if [ -d .git ] && [ -n "$(git status --porcelain -- docs/demo)" ]; then
  echo "docs/demo is out of sync with extension; commit the updated demo files." >&2
  exit 1
fi
