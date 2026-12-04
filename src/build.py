import base64, sys, os, json
# Rebuild: python3 build.py   (merges ../../Minimal/theme.css + fonts + you.css into ../theme.css)
SRC = os.path.dirname(os.path.abspath(__file__)); S = SRC
minimal = open(os.path.join(SRC, '..', '..', 'Minimal', 'theme.css'), encoding='utf-8').read()
layer = open(f'{S}/you.css', encoding='utf-8').read()
faces = []
for sub in ([] if os.environ.get('NO_ROBOTO', '1') == '1' else ['cyrillic-ext', 'cyrillic', 'latin-ext', 'latin']):
    b64 = base64.b64encode(open(f'{S}/fonts/rf-{sub}.woff2', 'rb').read()).decode()
    rng = open(f'{S}/fonts/rf-{sub}.range').read().strip()
    faces.append(f'@font-face {{\n  font-family: "Roboto Flex";\n  font-style: normal;\n  font-weight: 100 1000;\n  font-stretch: 100%;\n  font-display: swap;\n  src: url(data:font/woff2;base64,{b64}) format("woff2");\n  unicode-range: {rng};\n}}')
header = '''/*
Minimal You — a Material You flavoured edition of Minimal for Obsidian.
Built on Minimal 9.0.2 by @kepano (MIT). Uses Inter (bundled with Obsidian); colors and details inspired by Velocity.
*/
'''
minimal = minimal.replace('@charset "UTF-8";', '', 1)
out = '@charset "UTF-8";\n' + header + minimal + '\n\n/* ===== Roboto Flex (embedded, SIL Open Font License 1.1) ===== */\n' + '\n'.join(faces) + '\n' + layer
for dest in (sys.argv[1:] or [os.path.dirname(SRC)]):
    os.makedirs(dest, exist_ok=True)
    open(f'{dest}/theme.css', 'w', encoding='utf-8').write(out)
    json.dump({"name": "Minimal You", "version": "1.0.0", "minAppVersion": "1.13.0", "author": "gooozmen", "authorUrl": "https://github.com/gooozmen/minimal-you"}, open(f'{dest}/manifest.json', 'w'), indent='\t', ensure_ascii=False)
# keep a copy of the companion plugin in the repo (plugin/minimal-you-motion)
import shutil
plug_src = os.path.join(SRC, '..', '..', '..', 'plugins', 'minimal-you-motion')
plug_dst = os.path.join(os.path.dirname(SRC), 'plugin', 'minimal-you-motion')
if os.path.isdir(plug_src):
    os.makedirs(plug_dst, exist_ok=True)
    for f in ('main.js', 'manifest.json'):
        shutil.copy(os.path.join(plug_src, f), plug_dst)
print(len(out))
