"""Build the website in app/ from the design files in design/.

Run from the repository root:  python3 web/build.py

Each design/<Name>.dc.html becomes app/<Name>.html (Main becomes app/index.html).
The screen markup goes into an inert <template>, its logic stays in <script type="text/x-dc">,
and web/runtime.js renders it. web/data.js (with config.js and the vendored
Supabase client) gives every screen its live data through window.SW. /_blob/<id> addresses are rewritten to the files listed in
assets/blob-map.json, and links between screens are rewritten to the built file names.
"""
import hashlib
import json
import pathlib
import re
import shutil

ROOT = pathlib.Path(__file__).resolve().parent.parent
DESIGN, OUT = ROOT / 'design', ROOT / 'app'
BLOBS = json.loads((ROOT / 'assets' / 'blob-map.json').read_text())['blobs']

PHONE_CSS = """<style>
/* Phone screens: full screen on phones; on laptops and desktops the same screen fills the window,
   with its content in a centred column and the app menu moved to the top. */
html body{margin:0;background:#F4F6F3}
#dc-root>div{width:100vw!important;height:100vh!important;height:100dvh!important;border-radius:0!important;box-shadow:none!important}
@media (min-width:600px){
  #dc-root>div>[style*="overflow:auto"]{padding-left:max(24px,calc(50% - 400px))!important;padding-right:max(24px,calc(50% - 400px))!important}
  #dc-root>div>:not([aria-hidden]):not(nav):not([style*="overflow:auto"]){width:auto!important;max-width:800px;margin-left:max(24px,calc(50% - 400px))!important;margin-right:max(24px,calc(50% - 400px))!important;box-sizing:border-box}
  #dc-root>div>nav{position:relative!important;z-index:3;order:-1;height:64px!important;padding:0 max(24px,calc(50% - 400px))!important;border-top:0!important;border-bottom:1px solid rgba(255,255,255,.8)}
  #dc-root>div>nav a{flex-direction:row!important;gap:8px!important;font-size:14px!important}
  #dc-root>div{--bs:1.6}
  #dc-root ul[style*="repeat(2,minmax(0,1fr))"]{grid-template-columns:repeat(auto-fill,minmax(180px,1fr))!important}
}
</style>"""


def page_name(name):
    return 'index.html' if name == 'Main' else name + '.html'


def convert(src):
    text = src.read_text()
    for blob, path in BLOBS.items():
        text = text.replace(blob, '../' + path)
    text = re.sub(r'\b([A-Z][A-Za-z]+)\.dc\.html', lambda m: page_name(m.group(1)), text)

    title = re.search(r'<title>(.*?)</title>', text, re.S).group(1)
    head = re.search(r'<head>(.*?)</head>', text, re.S).group(1)
    head_scripts = [s for s in re.findall(r'<script[^>]*></script>', head) if 'support.js' not in s]
    body = re.search(r'<x-dc>(.*)</x-dc>', text, re.S).group(1)
    script = re.search(r'(<script type="text/x-dc".*?</script>)', text, re.S).group(1)
    props = json.loads(re.search(r"data-props='([^']*)'", script).group(1))
    phone = props.get('$preview', {}).get('width') == 390

    return f'''<!doctype html>
<html lang="en"{' class="sw-phone"' if phone else ''}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title}</title>
<link rel="icon" href="../assets/brand/logo.svg" type="image/svg+xml">
<link rel="manifest" href="manifest.webmanifest">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<meta name="theme-color" content="#F4F6F3">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-title" content="Sewalah">
{chr(10).join(head_scripts)}
{PHONE_CSS if phone else ''}
</head>
<body>
<div id="dc-root"></div>
<template id="dc-tpl">{body}</template>
{script}
<script src="vendor/supabase-2.120.0.js?v={STAMP}"></script>
<script src="config.js?v={STAMP}"></script>
<script src="data.js?v={STAMP}"></script>
<script src="fx.js?v={STAMP}"></script>
<script src="runtime.js?v={STAMP}"></script>
</body>
</html>
'''


# One stamp per build: a new service worker cache, and ?v= on scripts so browsers fetch new code.
STAMP = hashlib.sha1(b''.join(f.read_bytes() for f in sorted((ROOT / 'web').rglob('*')) + sorted(DESIGN.glob('*')) if f.is_file())).hexdigest()[:10]


def main():
    if OUT.exists():
        shutil.rmtree(OUT)
    OUT.mkdir()
    for f in ('runtime.js', 'config.js', 'data.js', 'fx.js'):
        shutil.copy(ROOT / 'web' / f, OUT / f)
    shutil.copytree(ROOT / 'web' / 'vendor', OUT / 'vendor')
    for f in (ROOT / 'web' / 'pwa').iterdir():
        shutil.copy(f, OUT / f.name)
    sw = OUT / 'sw.js'
    sw.write_text(sw.read_text().replace('__VERSION__', STAMP))
    for src in sorted(DESIGN.glob('*.dc.html')):
        name = src.name[:-len('.dc.html')]
        (OUT / page_name(name)).write_text(convert(src))
        print('built', page_name(name))


if __name__ == '__main__':
    main()
