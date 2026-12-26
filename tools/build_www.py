#!/usr/bin/env python3
"""Baut Einkauf nach www/. Aufruf: python3 tools/build_www.py web   (App vom NAS) | … direct <version>   (Android) | python3 tools/build_www.py test <datei.html>   (eine Datei mit Beispielen)
LifePilot: erlaubte Adressen nur aus LIFEPILOT_ORIGINS (Hub, Security Center). Ohne Angabe bleibt LifePilot aus."""
import base64, json, os, pathlib, re, shutil, sys
from PIL import Image, ImageDraw
root = pathlib.Path(__file__).resolve().parent.parent; src = root / 'web'; kanal = sys.argv[1]; assert kanal in ('web', 'test', 'direct')
version = sys.argv[2] if kanal == 'direct' else json.loads((root / 'package.json').read_text())['version']; assert re.fullmatch(r'\d+\.\d+\.\d+', version)
lp = os.environ.get('LIFEPILOT_ORIGINS', '').split() if kanal != 'test' else []
for o in lp: assert re.fullmatch(r'https://[a-z0-9.-]+(:\d+)?|http://(127\.0\.0\.1|localhost)(:\d+)?', o), f'ungültige Adresse {o}'
m = re.search(r'^## ' + re.escape(version) + r'\s*\n(.*?)(?=^## |\Z)', (root / 'CHANGELOG.md').read_text(encoding='utf-8'), re.S | re.M)
info = {'version': version, 'channel': kanal, 'lifepilot': lp, 'neu': [z[2:].strip() for z in (m[1] if m else '').splitlines() if z.startswith('- ')]}
nas = os.environ.get('EINKAUF_NAS_TEST', '')            # nur für automatische Tests
if nas: assert re.fullmatch(r'http://127\.0\.0\.1:\d+', nas); info['nasTest'] = nas
bi = 'window.APP_BUILD = Object.freeze(' + json.dumps(info, ensure_ascii=False) + ');\n'
font = lambda w: root / f'node_modules/@fontsource/figtree/files/figtree-latin-{w}-normal.woff2'
face = lambda w, u: f"@font-face{{font-family:Figtree;font-weight:{w};font-display:swap;src:url({u}) format('woff2')}}\n"
html = (src / 'index.html').read_text(encoding='utf-8')
if kanal == 'test':
    css = ''.join(face(w, 'data:font/woff2;base64,' + base64.b64encode(font(w).read_bytes()).decode()) for w in (500, 700)) + (src / 'app.css').read_text(encoding='utf-8')
    html = re.sub(r'<link rel="(manifest|icon)"[^>]*>\n', '', html).replace('<link rel="stylesheet" href="fonts.css">\n', '').replace('<link rel="stylesheet" href="app.css">', '<style>\n' + css + '</style>')
    html = re.sub(r'<script src="([^"]+)"></script>', lambda m: '<script>\n' + (bi if m[1] == 'build-info.js' else (src / m[1]).read_text(encoding='utf-8')) + '</script>', html)
    pathlib.Path(sys.argv[2]).write_text(html, encoding='utf-8'); print('Testversion:', sys.argv[2]); sys.exit()
out = root / 'www'; shutil.rmtree(out, ignore_errors=True); (out / 'fonts').mkdir(parents=True); (out / 'icons').mkdir()
shutil.copytree(src / 'js', out / 'js')
for f in ('app.css', 'manifest.webmanifest'): shutil.copy(src / f, out / f)
for w in (500, 700): shutil.copy(font(w), out / 'fonts')
(out / 'fonts.css').write_text(''.join(face(w, 'fonts/' + font(w).name) for w in (500, 700)))
(out / 'build-info.js').write_text(bi, encoding='utf-8')
def vorne(n):                                           # Vordergrund für das Android-Symbol: Tasche in der sicheren Mitte, Rest durchsichtig
    s = n * 4; k = s / 100 * .78; o = s * .11; im = Image.new('RGBA', (s, s), (0, 0, 0, 0)); d = ImageDraw.Draw(im); I = '#161616'; X = lambda *v: [o + x * k for x in v]
    d.arc(X(37, 22, 63, 58), 180, 360, fill=I, width=round(5*k)); d.rounded_rectangle(X(26, 40, 74, 78), 6*k, fill=I); d.line([tuple(X(40, 59)), tuple(X(48, 67)), tuple(X(62, 51))], fill=(0, 0, 0, 0), width=round(5.5*k), joint='curve'); return im.resize((n, n), Image.LANCZOS)
def icon(n):                                            # Einkaufstasche auf gelbem Grund
    s = n * 4; k = s / 100; im = Image.new('RGB', (s, s), '#ffd21f'); d = ImageDraw.Draw(im); I = '#161616'
    d.arc([37*k, 22*k, 63*k, 58*k], 180, 360, fill=I, width=round(5*k)); d.rounded_rectangle([26*k, 40*k, 74*k, 78*k], 6*k, fill=I)
    d.line([(40*k, 59*k), (48*k, 67*k), (62*k, 51*k)], fill='#ffd21f', width=round(5.5*k), joint='curve'); return im.resize((n, n), Image.LANCZOS)
for n in (192, 512): icon(n).save(out / 'icons' / f'icon-{n}.png')
csp = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src " + ' '.join(["'self'", 'https://*.ts.net', *lp, *(['https://api.github.com'] if kanal == 'direct' else []), *([nas] if nas else [])]) + "; object-src 'none'; base-uri 'none'; form-action 'none'; frame-src 'none'; worker-src 'self'; manifest-src 'self'"
html = html.replace('<meta charset="utf-8">', f'<meta charset="utf-8">\n<meta http-equiv="Content-Security-Policy" content="{csp}">\n<meta name="referrer" content="no-referrer">', 1); assert '<script>' not in html
if kanal == 'direct':                                   # Symbole für Android
    html = html.replace('<link rel="manifest" href="manifest.webmanifest">\n', ''); (out / 'manifest.webmanifest').unlink()
    for name, px in {'mdpi': 48, 'hdpi': 72, 'xhdpi': 96, 'xxhdpi': 144, 'xxxhdpi': 192}.items():
        d = root / 'build/android-res' / f'mipmap-{name}'; d.mkdir(parents=True, exist_ok=True)
        vorne(px * 108 // 48).save(d / 'ic_launcher_vorne.png')
        for f in ('ic_launcher', 'ic_launcher_round'): icon(px).save(d / f'{f}.png')
(out / 'index.html').write_text(html, encoding='utf-8')
files = sorted(p.relative_to(out).as_posix() for p in out.rglob('*') if p.is_file())
if kanal == 'web': (out / 'sw.js').write_text((src / 'sw.js').read_text(encoding='utf-8').replace('__VERSION__', f"{version}-{os.environ.get('GITHUB_RUN_NUMBER', '0')}").replace('__FILES__', json.dumps(['./'] + files)), encoding='utf-8')
print('www gebaut, Version', version)
