#!/usr/bin/env python3
"""Einkauf, MenuPilot, LifePilot-Dienste und gemeinsamer Speicher zusammen im Browser. Nur erfundene Daten.
Aufruf: python3 tests/e2e.py <Ordner lifepilot> <Ordner menupilot-app>"""
import urllib.error, functools, http.server, json, os, pathlib, re, socket, socketserver, subprocess, sys, tempfile, threading, urllib.request
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; LP, MP = (pathlib.Path(a).resolve() for a in sys.argv[1:3]); fails = []; errs = []
def check(n, ok, info=''): print(('  ok    ' if ok else 'FEHLER  ') + n + ('' if ok else f'  {str(info)[:500]}')); ok or fails.append(n)
def port(): s = socket.socket(); s.bind(('127.0.0.1', 0)); p = s.getsockname()[1]; s.close(); return p
def serve(d, p=0):
    class Q(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    s = socketserver.ThreadingTCPServer(('127.0.0.1', p), functools.partial(Q, directory=str(d))); threading.Thread(target=s.serve_forever, daemon=True).start(); return f'http://127.0.0.1:{s.server_address[1]}'
tmp = tempfile.mkdtemp(); ps = [port() for _ in range(3)]; nasp = webp = port()
svc = subprocess.Popen(['node', str(LP / 'tests/run-services.js'), tmp, *map(str, ps)], stdout=subprocess.PIPE, text=True); D = json.loads(svc.stdout.readline())
env = {**os.environ, 'LIFEPILOT_ORIGINS': f"{D['hub']} {D['sc']}"}
subprocess.run([sys.executable, 'tools/build_www.py', 'web'], cwd=ROOT, env={**env, 'EINKAUF_NAS_TEST': f'http://127.0.0.1:{nasp}'}, check=True, capture_output=True)
nas = subprocess.Popen(['node', str(ROOT / 'nas/server.js')], stdout=subprocess.PIPE, text=True, env={**os.environ, 'DATEN': tmp + '/nas', 'PORT': str(nasp), 'WARTEN': '2', 'WWW': str(ROOT / 'www'), 'NETZWACHE': '0', 'UPDATES': '0'})
code = ''
while not code: m = re.search(r'Einrichtcode: (\S+)', nas.stdout.readline()); code = m[1] if m else ''
def admin(url, key, kid, meth, path, body=None):
    r = subprocess.run(['node', str(LP / 'tools/lp-admin.js'), 'call', url, key, kid, meth, path] + ([json.dumps(body)] if body is not None else []), capture_output=True, text=True)
    if r.returncode: raise RuntimeError(r.stderr); return
    return json.loads(r.stdout) if r.stdout.strip() else None
def register(kid, app, jwk):
    f = pathlib.Path(D['scReg']); g = json.loads(f.read_text()); g['keys'][kid] = {'principal': app, 'device': 'e2e', 'publicKey': jwk}; f.write_text(json.dumps(g))
    admin(D['core'], D['owner'], 'owner-1', 'POST', '/v1/admin/devices', {'key_id': kid, 'principal': app, 'device': 'e2e', 'public_key': jwk})
try:
    check('Client-Kopien unverändert', all((d / 'web/js/lifepilot-client.js').read_bytes() == (LP / 'clients/lifepilot-client.js').read_bytes() for d in (ROOT, MP)))
    subprocess.run([sys.executable, 'tools/build_www.py', 'web', '0.0.0', 'web'], cwd=MP, env=env, check=True, capture_output=True)
    for q in ('menu', 'privat', 'arbeit'):
        for k in ('list', 'bought'): admin(D['core'], D['owner'], 'owner-1', 'POST', '/v1/admin/shares', {'contract': f'{q}.shopping-{k}.v1', 'valid_until': '2099-01-01T00:00:00Z'})
    admin(D['core'], D['owner'], 'owner-1', 'POST', '/v1/admin/shares', {'contract': 'menu.food-costs.v1', 'valid_until': '2099-01-01T00:00:00Z'})
    ein, mpu = f'http://127.0.0.1:{nasp}', serve(MP / 'www')
    with sync_playwright() as pw:
        exe = '/usr/bin/google-chrome'; b = pw.chromium.launch(**({'executable_path': exe} if os.path.exists(exe) else {}))
        def page(u, w=390, h=844):
            p = b.new_context(viewport={'width': w, 'height': h}, service_workers='block').new_page(); p.on('pageerror', lambda e: errs.append(str(e))); p.on('console', lambda m: m.type == 'error' and 'Failed to load resource' not in m.text and errs.append(m.text)); p.goto(u + '/index.html'); p.wait_for_timeout(700); return p
        names = lambda p: p.evaluate('gruppen(S).map(g=>g.n).sort()')
        e = page(ein)
        # Bedienung
        e.fill('#suche', '2 l Milch'); e.click('#plus'); e.fill('#suche', 'Winterstiefel, Gr. 42'); e.press('#suche', 'Enter'); check('Kleider zuerst zu «Überlegen»', 'Überlegen' in e.inner_text('#liste') and e.inner_text('#stand') == '1 offen'); e.click('#toast button'); e.fill('#suche', 'batt'); e.click('#treffer .k')
        check('Eingabe, Enter und Vorschlag', names(e) == ['Batterien', 'Milch', 'Winterstiefel'], names(e))
        e.click('#filter [data-k=kl]'); check('Filter zeigt nur Kleider', e.locator('#liste .auf').count() == 1); e.click('#filter [data-k=alle]')
        e.click('#liste .auf[aria-label^=Milch]'); check('Antippen = gekauft', 'Milch' not in names(e)); e.click('#toast button'); check('Rückgängig', 'Milch' in names(e))
        e.click('.det[aria-label$=Winterstiefel]'); e.check('#dw'); e.click('[data-a=dsave]'); check('Für später', 'Für später' in e.inner_text('#liste') and e.inner_text('#stand') == '2 offen', e.inner_text('#stand'))
        e.reload(); e.wait_for_timeout(500); check('Nach Neuladen noch da', len(names(e)) == 3)
        e.fill('#suche', '<img src=x onerror=alert(1)>'); e.press('#suche', 'Enter'); check('Eingaben werden nie als Code ausgeführt', e.locator('#liste img').count() == 0); e.evaluate("weg(S,offen(S).filter(i=>i.n.includes('<')).map(i=>i.id));sichern()")
        e.click('#ansicht'); e.fill('#suche', 'Schokolade'); e.press('#suche', 'Enter'); check('Im Laden: Rückfrage', 'nicht auf deiner Liste' in e.inner_text('#dlg')); e.fill('#lpreis', '3.50'); e.click('[data-a=lspontan]'); check('Frage nach dem Auslöser', 'Auslöser' in e.inner_text('#dlg')); e.click('[data-g=hunger]'); e.click('#ansicht'); check('Spontankauf gezählt', 'CHF 3.50' in e.inner_text('.bil'), e.inner_text('#liste'))
        e.click('#ansicht'); e.fill('#suche', 'Chips'); e.press('#suche', 'Enter'); e.click('[data-a=lspaeter]'); e.click('#ansicht'); check('Im Laden: zuerst überlegen', 'Chips' in e.inner_text('#liste') and e.inner_text('#stand') == '2 offen')
        e.evaluate("{const i=offen(S).find(i=>i.n==='Chips');S.items[i.id]={...i,bis:Date.now()-1,t:Date.now()};sichern()}"); e.click('[data-a=lassen]'); check('Nein, lassen', 'gelassen' in e.inner_text('.bil') and 'Chips' not in names(e))
        e.click('[data-a=mehr]'); e.locator('#ban').evaluate('x=>{x.closest("details").open=true}'); e.uncheck('#ban'); e.click('[data-a=zu]'); e.evaluate("setze('Schal','')"); check('Ausschalten wirkt', e.inner_text('#stand') == '3 offen', e.inner_text('#stand')); e.evaluate("weg(S,offen(S).filter(i=>i.n==='Schal').map(i=>i.id));bremsSetz({an:true})")
        # Helfer
        e.click('.karte [data-a=budget]'); e.fill('#bm', '620'); e.click('[data-a=budsave]'); check('Budget sichtbar', 'pro Einkauf' in e.inner_text('.bud') or 'übrig' in e.inner_text('.bud'), e.inner_text('#liste'))
        e.click('#ansicht'); check('Im Laden: Grenze für heute', 'Heute höchstens' in e.inner_text('.lb')); e.click('[data-a=fertig]'); e.fill('#fb', "12.50"); e.fill('#fs', 'Popcorn'); e.click('[data-a=fertigsave]'); e.wait_for_timeout(100); check('Abschluss: Betrag, Spontankauf, Grund', 'Auslöser' in e.inner_text('#dlg') and e.evaluate('budget(S).aus') == 1250 and e.evaluate("bilanz(S,tagIso(Date.now()).slice(0,7)).spontan.n") == 2); e.click('[data-g=lust]'); check('Laden-Ansicht beendet', e.locator('.zeilen').count() == 0)
        e.click('.ge [data-a=geluest]'); e.locator('#dlg [data-a=gplan]').first.click(); check('Gelüst eingeplant', e.evaluate('geluest(S).frei') == 1 and e.evaluate("bilanz(S,tagIso(Date.now()).slice(0,7)).spontan.n") == 2); e.evaluate("weg(S,geluest(S).L.map(i=>i.id));sichern()")
        e.click('[data-a=mehr]'); e.locator('#gz').evaluate('x=>{x.closest("details").open=true}'); e.locator('#dlg [data-a=vorrat]').click(); v0 = e.locator('.vr').count(); e.locator('[data-a=vgenug]').first.click(); e.locator('[data-a=vkauf]').first.click(); check('Vorräte prüfen', v0 > 5 and e.locator('.vr').count() == v0 - 2); e.click('[data-a=vfertig]'); e.evaluate("weg(S,offen(S).filter(i=>i.n==='Olivenöl').map(i=>i.id));sichern()")
        # Aktionen und Plan
        def st(p, m='GET', h={}):
            try: return urllib.request.urlopen(urllib.request.Request(ein + p, method=m, headers=h)).status
            except urllib.error.HTTPError as x: return x.code
        check('NAS liefert nur die App, Daten nur mit Zugang', st('/') == 200 and st('/js/02-logik.js') == 200 and st('/../server.js') != 200 and st('/server.js') != 200 and st('/%2e%2e/server.js') != 200 and st('/v1/daten') == 401 and st('/v1/daten', h={'Origin': 'https://boese.example'}) == 403)
        e.click('[data-a=mehr]'); e.locator('#at').evaluate('x=>{x.closest("details").open=true}'); e.select_option('#al', 'Denner'); e.fill('#at', '30%\n3.50\nstatt 5.–\nTest Vollmilch\nSchweiz, 2 Liter\n30%\n9.–\nstatt 12.–\nMilchschokolade\n10 x 100 g'); e.click('[data-a=aktein]')
        check('Aktion eingelesen und zugeordnet', '2 Aktionen von Denner' in e.inner_text('#toast') and '1 passen' in e.inner_text('#toast'), e.inner_text('#toast')); e.evaluate("planSp({laden:'Denner'})"); check('Kachel zeigt Aktion, Plan zeigt zwei Tage', e.locator('.ak').count() == 1 and e.locator('.plan button').count() == 2 and '1 in Aktion' in e.inner_text('.plan'), e.inner_text('.plan'))
        e.locator('.plan button').nth(1).click(); n2 = e.locator('#liste .auf').count(); e.locator('.plan button').nth(1).click(); check('Plan filtert die Liste', n2 < e.locator('#liste .auf').count()); e.fill('#suche', 'schoko'); check('Suche findet Aktionen', 'Milchschokolade' in e.inner_text('#treffer')); e.fill('#suche', '')
        # Gemeinsamer Speicher
        e.evaluate("c=>nasErstes('einkauf.test.ts.net',c)", code); inv = e.evaluate('nasEinladen()'); pc = page(ein, 1280, 850); pc.evaluate("setze('Seife','')"); pc.evaluate("c=>nasBeitreten('einkauf.test.ts.net',c)", inv); e.wait_for_timeout(2500)
        check('PC und Handy zeigen dieselbe Liste', names(e) == names(pc) and 'Seife' in names(e) and 'Milch' in names(pc), (names(e), names(pc)))
        e.evaluate("setze('Hammer','');setze('Leim','')"); pc.evaluate("setze('Reis','')"); e.wait_for_timeout(4500); check('Gleichzeitig geändert: nichts verloren', names(e) == names(pc) and {'Hammer', 'Leim', 'Reis'} <= set(names(e)), (names(e), names(pc)))
        blob = pathlib.Path(tmp + '/nas/stand.json').read_text(); check('Auf dem NAS nur verschlüsselt', 'Milch' not in blob and set(json.loads(blob)) == {'ep', 'rev', 'at', 'iv', 'ct'})
        e.context.set_offline(True); e.wait_for_timeout(300); e.evaluate("setze('Couverts','')"); e.wait_for_timeout(2500); check('Ohne Netz: Hinweis', 'nicht abgeglichen' in e.inner_text('#stand'), e.inner_text('#stand')); e.context.set_offline(False); e.wait_for_timeout(5000)
        check('Ohne Netz geändert, danach auf dem PC', 'Couverts' in names(pc) and 'nicht' not in e.inner_text('#stand'), (names(pc), e.inner_text('#stand')))
        # LifePilot
        cfg = lambda p, k: p.evaluate(f"lpClient.configure({{hub:'{D['hub']}',sc:'{D['sc']}',keyId:'{k}',enabled:true}})")
        m = page(mpu, 1280, 850); m.evaluate("()=>{fresh();S.settings.planStart=TODAY;generate(TODAY,21,{seed:3});ensureL();lAdd('Entkalker','1 Flasche');save()}")
        for p, k, a in ((m, 'menu-e2e', 'menupilot'), (e, 'eink-e2e', 'einkauf')): cfg(p, k); register(k, a, p.evaluate('lpClient.publicJwk()'))
        m.evaluate('lpTick()'); m.wait_for_timeout(300); soll = m.evaluate('lpShopList()'); e.evaluate('lpTakt()'); e.wait_for_timeout(500)
        ist = e.evaluate("offen(S).filter(i=>i.q==='menupilot').map(i=>i.id)")
        check(f'MenuPilot-Liste kommt vollständig an ({len(soll)} Artikel)', len(soll) > 3 and sorted(ist) == sorted(x['ref'] for x in soll) and 'Entkalker' in names(e), (len(ist), len(soll), m.evaluate('S.lpShop')))
        e.wait_for_timeout(3500); check('Auch der PC zeigt sie', set(ist) <= set(pc.evaluate('offen(S).map(i=>i.id)')))
        ref = next(x['ref'] for x in soll if x.get('est_minor')); key = m.evaluate("r=>Object.keys(S.refs).find(k=>S.refs[k]===r).split('|').pop()", ref); vor = m.evaluate('k=>S.pantry.filter(p=>p.key===k).length', key)
        e.evaluate('r=>{kaufen(S,[r],Date.now()-130e3);sichern()}', ref); e.evaluate('lpTakt()'); e.wait_for_timeout(300); m.evaluate('lpTick()'); m.wait_for_timeout(500)
        check('Gekauft → in MenuPilot im Vorrat', m.evaluate('k=>S.pantry.filter(p=>p.key===k).length', key) == vor + 1 and not m.evaluate("r=>lpShopList().some(x=>x.ref===r)", ref))
        n1 = m.evaluate('S.pantry.length'); m.evaluate("r=>{lpBought({items:[{ref:r,date:TODAY}]});lpBought({items:[{ref:'x'},null,{ref:crypto.randomUUID(),date:TODAY}]})}", ref); check('Doppelte und fremde Meldung ohne Wirkung', m.evaluate('S.pantry.length') == n1)
        e.evaluate('lpTakt()'); e.wait_for_timeout(400); check('Bestätigung: wird nicht nochmals gemeldet', e.evaluate("Object.keys(ausgang(S,Date.now()+21*3600e3)).length") == 0, e.evaluate('S.out'))
        for k, a, q, n in (('privat-sim', 'privatplaner', 'privat', 'WC-Papier'), ('arbeit-sim', 'arbeitsplaner', 'arbeit', 'Notizheft')):
            pem = f'{tmp}/{k}.pem'; register(k, a, json.loads(subprocess.run(['node', str(LP / 'tools/lp-admin.js'), 'keygen', pem], capture_output=True, text=True, check=True).stdout))
            msg = e.evaluate("([a,q,n])=>{const t=Date.now(),z=x=>new Date(x).toISOString();return{message_id:crypto.randomUUID(),correlation_id:crypto.randomUUID(),causation_id:null,source_application:a,target_application:'einkauf',message_type:q+'.shopping-list.v1',schema_version:'v1',data_version:1,created_at:z(t),expires_at:z(t+36e5),purpose:'E2E',security_epoch:lpClient.status().epoch,payload:{as_of:z(t),items:[{ref:crypto.randomUUID(),name:n}]}}}", [a, q, n]); admin(D['hub'], pem, k, 'POST', '/v1/messages', msg)
        e.evaluate('lpTakt()'); e.wait_for_timeout(500); check('Privatplaner und Arbeitsplaner (simuliert) kommen dazu', {'WC-Papier', 'Notizheft'} <= set(names(e)), names(e))
        e.click('[data-a=mehr]'); e.wait_for_timeout(100); check('LifePilot-Karte zeigt die Quellen', 'noch nichts erhalten' not in (e.text_content('#lpkarte') or 'noch nichts erhalten')); e.click('[data-a=zu]')
        e.route(D['sc'] + '/**', lambda r: r.abort()); e.evaluate("lpTakt()"); e.wait_for_timeout(300); e.evaluate("setze('Kerzen','')"); check('LifePilot weg: Liste geht weiter', e.locator('#sperre').count() == 0 and 'Kerzen' in names(e)); e.unroute(D['sc'] + '/**')
        admin(D['sc'], D['owner'], 'owner-1', 'POST', '/v1/admin/lockdown', {'reason': 'E2E'}); e.evaluate('lpTakt()'); e.wait_for_timeout(400); check('Sicherheitssperre sperrt die App', e.locator('#sperre').count() == 1); e.reload(); e.wait_for_timeout(600); check('Sperre bleibt nach Neuladen', e.locator('#sperre').count() == 1)
        for w in (360, 768): pc.set_viewport_size({'width': w, 'height': 800}); check(f'Kein seitliches Scrollen bei {w} px', pc.evaluate('document.documentElement.scrollWidth') <= w)
        check('Keine Programmfehler', not errs, errs[:4]); b.close()
finally: svc.terminate(); nas.terminate()
print('\nAlle Prüfungen bestanden' if not fails else f'\n{len(fails)} fehlgeschlagen'); sys.exit(bool(fails))
