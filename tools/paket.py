#!/usr/bin/env python3
"""Update-Paket für das NAS: App (www, Kanal web) und server.js in einer Datei. Aufruf: python3 tools/paket.py <ziel.json>
Danach mit dem Schlüssel der Handy-App unterschreiben (siehe android.yml). Das NAS prüft die Unterschrift."""
import base64, json, pathlib, re, sys
root = pathlib.Path(__file__).resolve().parent.parent; www = root / 'www'
info = json.loads(re.search(r'freeze\((.*)\);', (www / 'build-info.js').read_text(encoding='utf-8'))[1]); assert info['channel'] == 'web'
files = {p.relative_to(www).as_posix(): base64.b64encode(p.read_bytes()).decode() for p in sorted(www.rglob('*')) if p.is_file()}
pathlib.Path(sys.argv[1]).write_text(json.dumps({'version': info['version'], 'neu': info['neu'], 'server': (root / 'nas/server.js').read_text(encoding='utf-8'), 'files': files}, ensure_ascii=False), encoding='utf-8')
print('Paket', info['version'], len(files), 'Dateien')
