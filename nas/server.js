'use strict';
/* Einkauf – gemeinsamer Speicher auf dem eigenen NAS (gleiche Technik wie MenuPilot 2.14 und Finanzen 2.7)
   • Kennt den Inhalt nicht: Die App verschlüsselt auf dem Gerät (AES-256-GCM). Hier liegt nur ein unlesbarer Block.
   • Jedes Gerät hat einen eigenen Zugang (gespeichert ist nur dessen Prüfsumme) und lässt sich einzeln sperren.
   • Geschrieben wird nur auf den Stand, den das Gerät kennt (If-Match). Sonst 409: Die App führt zuerst zusammen.
   • Eine neue Version wird vollständig geschrieben und erst dann umbenannt; frühere Stände bleiben eine Zeit lang liegen.
   Ohne Fremdpakete. Nach aussen nur über HTTPS (Tailscale) erreichbar, siehe compose.yml. */
/* Updates: Der Speicher holt neue Versionen selbst von GitHub. Angenommen wird nur ein Paket, das mit dem Schlüssel der Handy-App
   unterschrieben und neuer ist. Es liegt in daten/app und wird bei jedem Start erneut geprüft. Startet ein neuer Serverteil dreimal
   nicht richtig, läuft wieder der mitgelieferte. */
const os = require('os'), http = require('http'), fs = require('fs'), path = require('path'), C = require('crypto');
const DIR = process.env.DATEN || '/daten', PORT = +(process.env.PORT || 8080), HOST = process.env.HOST || '127.0.0.1';
const ORIGINS = new Set((process.env.HERKUNFT || 'https://niv4563.github.io,https://localhost').split(',').map(s => s.trim()));
const REL = process.env.UPDATE_QUELLE || 'https://github.com/niv4563/einkauf-app/releases', PUB = process.env.PAKET_PUB || `-----BEGIN PUBLIC KEY-----
MIICIjANBgkqhkiG9w0BAQEFAAOCAg8AMIICCgKCAgEAygWxyjTpERVUZo695MOE
6aj1XPJ7kfSl7Y7wBuAi/wYCrAQVf+mPK/15sq6irYQm27iLFr797Oq5Ex1y05M0
3+rulV0Khmg0QMy8eo1H1YVxesbL7jbBJhjmw69fFC/wtg3fP5cPGtvepFndMa29
6oDdm66cX/T1uqmU4KjXQKVlJ828CkqVqysTP7Q3rlG6kbd6bWIjZAKYXZXFWpOk
KmMNs+7UtFd9pkxJ8M8IamjzirugxakX9+QHNUGW9cA/++okfIPrYSc2AePSgKjh
3VNilnBzgjd/vj0HZlYbm8QIaIbdwUPXjYu+ggAkuUuSQcOBqcKZE0X/a3Uv9Ef9
iZqtKuOvD0+sHKCNVWmZLUzZuJxrcIa/I6P8F2BkKp2vR1fQzraPGaUVmrM7Q0KE
Khw/X2Us6Ilq92BHrzqHrIT9PSprjxnw1y98qBdhgBaPzL3eCCxQwCp1ipmcTkBJ
qX0P1feq5SHbpS5Nngn1Fr6psOtOjaEEqYyKYQySlBY9RnHbHCR28UggVbjGVIPp
TvfJNztsiVbxieKamXrgtXE1YCuIskt/QcKJ52y1R7Wps+NNik9i78yRJttDz9ED
sByT9vuqzfMyArubc7LZ0EDOhBKp/wPClivrnzbAoDTJxAHDn/rORxgVrmZtuAJH
T4o5KMlnyMGU0RXPbzvPvn8CAwEAAQ==
-----END PUBLIC KEY-----`;
const PD = path.join(DIR, 'app'), PF = path.join(PD, 'paket.json'), PS = PF + '.sig', PV = path.join(PD, 'versuch.json'), WWW = process.env.WWW || '/app/www';
const neuer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for(let i = 0; i < 3; i++) if(x[i] !== y[i]) return x[i] > y[i]; return false; };
function pruefe(buf, sig){                                              // wirft, wenn etwas nicht stimmt
  if(!C.verify('sha256', buf, PUB, Buffer.from(String(sig).trim(), 'base64'))) throw new Error('Unterschrift ungültig');
  const p = JSON.parse(buf.toString('utf8')); if(!/^\d+\.\d+\.\d+$/.test(p.version) || typeof p.server !== 'string' || !p.files?.['index.html'] || !Array.isArray(p.neu)) throw new Error('Paket unvollständig'); return p; }
const versuch = () => { try{ return JSON.parse(fs.readFileSync(PV, 'utf8')); }catch(e){ return {}; } };
const platte = (() => { try{ return /"version": "(\d+\.\d+\.\d+)"/.exec(fs.readFileSync(path.join(WWW, 'build-info.js'), 'utf8'))[1]; }catch(e){ return '0.0.0'; } })();
let QUELLTEXT = globalThis.EINKAUF_QUELLE || fs.readFileSync(__filename, 'utf8'), paket = null;
try{ if(fs.existsSync(PF)){ const p = pruefe(fs.readFileSync(PF), fs.readFileSync(PS, 'utf8')), v = versuch(); if(neuer(p.version, platte) && !(v.v === p.version && v.n >= 3)) paket = p; else if(neuer(p.version, platte)) console.error('Version ' + p.version + ' startet nicht, bleibe bei ' + platte); } }catch(e){ console.error('Update-Paket nicht benutzt:', e.message); }
if(paket && !globalThis.EINKAUF_QUELLE && paket.server !== QUELLTEXT){      // neuerer Serverteil aus dem geprüften Paket
  const v = versuch(); fs.writeFileSync(PV, JSON.stringify({ v: paket.version, n: (v.v === paket.version ? v.n : 0) + 1 })); globalThis.EINKAUF_QUELLE = paket.server;
  const M = require('module'), m = new M(__filename, module); m.filename = __filename; m.paths = module.paths; m._compile(paket.server, __filename); return;
}
if(globalThis.EINKAUF_QUELLE) setTimeout(() => { try{ fs.rmSync(PV, { force: true }); }catch(e){} }, +(process.env.BEWAEHRT || 30) * 1000).unref();
const MAX = 40e6, WAIT = +(process.env.WARTEN || 25) * 1000, INV_MS = 10 * 60e3;
const VER = path.join(DIR, 'verlauf'); fs.mkdirSync(VER, { recursive: true, mode: 0o700 });
const sha = s => C.createHash('sha256').update(s).digest('hex'), rnd = n => C.randomBytes(n).toString('base64url');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && C.timingSafeEqual(x, y); };
function write(f, txt){ const p = path.join(DIR, f), t = p + '.neu', h = fs.openSync(t, 'w', 0o600); try{ fs.writeFileSync(h, txt); fs.fsyncSync(h); } finally { fs.closeSync(h); } fs.renameSync(t, p); try{ const d = fs.openSync(path.dirname(p), 'r'); fs.fsyncSync(d); fs.closeSync(d); }catch(e){} }
const read = f => { const p = path.join(DIR, f); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : null; };   // beschädigte Datei: lieber nicht starten als Daten verwerfen

let G = read('geraete.json') || { L: [] }, st = read('stand.json');
let head = st ? { ep: st.ep, rev: st.rev, at: st.at } : { ep: rnd(9), rev: 0, at: null }; st = null;
let setup = null; const inv = new Map(), waiters = new Set(), bad = [];
const ABC = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', codeOf = n => Array.from(C.randomBytes(n), b => ABC[b & 31]).join('');
if(!G.L.length || process.env.NEUER_EINRICHTCODE === '1'){ const c = codeOf(20); setup = { h: sha(c), n: 0 }; console.log('\n==============================================\n Einrichtcode: ' + c.match(/.{4}/g).join('-') + '\n Gilt einmal, bis zum nächsten Start.\n==============================================\n'); }
const failed = () => { const t = Date.now(); bad.push(t); while(bad.length && t - bad[0] > 600e3) bad.shift(); };
const blocked = () => bad.filter(t => Date.now() - t < 600e3).length >= 30;
function newDev(name){ const id = rnd(6), tok = rnd(32); G.L.push({ id, h: sha(tok), name: String(name || 'Gerät').replace(/[^\p{L}\p{N} .·()-]/gu, '').slice(0, 40) || 'Gerät', at: new Date().toISOString(), seen: null }); write('geraete.json', JSON.stringify(G)); return { geraet: id, zugang: id + '.' + tok }; }
function auth(q){ const m = /^Bearer ([\w-]{6,12})\.([\w-]{40,50})$/.exec(q.headers.authorization || ''), d = m && G.L.find(x => x.id === m[1]); if(!d || !same(d.h, sha(m[2]))) return null; d.seen = new Date().toISOString(); return d; }
const body = (q, max) => new Promise((ok, no) => { const L = []; let n = 0; q.on('data', c => { n += c.length; if(n > max){ no(Object.assign(new Error('zu gross'), { s: 413 })); q.destroy(); } else L.push(c); }); q.on('end', () => { try{ ok(JSON.parse(Buffer.concat(L).toString('utf8'))); }catch(e){ no(Object.assign(new Error('Inhalt ungültig'), { s: 400 })); } }); q.on('error', no); });
function keep(){                                                     // frühere Stände: die letzten 20 und je einer pro Tag (30 Tage)
  try{ const p = path.join(DIR, 'stand.json'); if(!fs.existsSync(p)) return; fs.copyFileSync(p, path.join(VER, `${new Date().toISOString().slice(0, 10)}_${String(head.rev).padStart(9, '0')}.json`));
    const L = fs.readdirSync(VER).filter(f => /^\d{4}-\d\d-\d\d_\d+\.json$/.test(f)).sort().reverse(), day = new Set(); L.forEach((f, i) => { const d = f.slice(0, 10), first = !day.has(d); day.add(d); if(i >= 20 && !(first && day.size <= 30)) fs.unlinkSync(path.join(VER, f)); });
  }catch(e){ console.error('Verlauf:', e.message); } }
/* Die App selbst (nur diese Dateien, beim Start gelesen; kein Zugriff auf andere Pfade) */
const ART = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let APP = new Map(), appV = platte, appNeu = [];
function setzeApp(p){                                                  // p = geprüftes Paket oder null (Ordner www)
  const A = new Map(), rein = (w, b) => { const t = ART[path.extname(w)]; if(t) A.set('/' + w, { b, t }); };
  if(p) for(const [w, b] of Object.entries(p.files)) rein(w, Buffer.from(b, 'base64'));
  else (function lade(d, w){ if(!fs.existsSync(d)) return; for(const e of fs.readdirSync(d, { withFileTypes: true })){ const f = path.join(d, e.name); if(e.isDirectory()) lade(f, w + e.name + '/'); else if(e.isFile()) rein(w + e.name, fs.readFileSync(f)); } })(WWW, '');
  if(A.has('/index.html')) A.set('/', A.get('/index.html')); APP = A; appV = p ? p.version : platte; appNeu = p ? p.neu.map(String).slice(0, 12) : [];
}
setzeApp(paket); paket = null;
const U = { t: 0, fehler: '', p: null };
async function hole(u, max){ const r = await fetch(u, { signal: AbortSignal.timeout(60e3) }); if(!r.ok) throw new Error('Antwort ' + r.status); const L = []; let n = 0; for await(const c of r.body){ n += c.length; if(n > max) throw new Error('zu gross'); L.push(c); } return Buffer.concat(L); }
function suche(){ return U.p ||= (async () => {
  U.t = Date.now();
  try{
    const r = await fetch(REL + '/latest', { redirect: 'manual', signal: AbortSignal.timeout(20e3) }), v = /\/tag\/v(\d+\.\d+\.\d+)$/.exec(r.headers.get('location') || '')?.[1]; if(!v) throw new Error('keine Version gefunden');
    const x = versuch(); if(neuer(v, appV) && !(x.v === v && x.n >= 3)){
      const buf = await hole(`${REL}/download/v${v}/Einkauf-App.json`, 12e6), sig = (await hole(`${REL}/download/v${v}/Einkauf-App.json.sig`, 5000)).toString('utf8'), p = pruefe(buf, sig); if(p.version !== v) throw new Error('falsche Version im Paket');
      fs.mkdirSync(PD, { recursive: true, mode: 0o700 }); fs.rmSync(PS, { force: true }); write('app/paket.json', buf); write('app/paket.json.sig', sig); setzeApp(p); console.log('App auf Version ' + v + ' aktualisiert');
      if(p.server !== QUELLTEXT){ console.log('Neuer Serverteil, starte neu'); setTimeout(() => process.kill(process.pid, 'SIGTERM'), 1500); }
    } U.fehler = '';
  }catch(e){ U.fehler = e.message; console.error('Update-Suche:', e.message); }
})().finally(() => { U.p = null; }); }
if(process.env.UPDATES !== '0'){ const T = 6 * 36e5; (function takt(){ suche().then(() => setTimeout(takt, U.fehler ? 30 * 60e3 : T).unref()); })(); }
const eigen = (o, q) => { try{ return new URL(o).host === q.headers.host; }catch(e){ return false; } };      // die App vom NAS selbst
const wake = () => { for(const w of [...waiters]) w(); };

const srv = http.createServer(async (q, a) => {
  const o = q.headers.origin, H = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'", 'Referrer-Policy': 'no-referrer', Vary: 'Origin' };
  const erlaubt = !o || ORIGINS.has(o) || eigen(o, q);
  if(o && ORIGINS.has(o)) Object.assign(H, { 'Access-Control-Allow-Origin': o, 'Access-Control-Allow-Headers': 'authorization, content-type, if-match', 'Access-Control-Allow-Methods': 'GET, PUT, POST, DELETE', 'Access-Control-Max-Age': '600', 'Access-Control-Allow-Private-Network': 'true' });
  const send = (s, j) => { if(a.writableEnded || a.destroyed) return; a.writeHead(s, { ...H, 'Content-Type': 'application/json' }); a.end(j === undefined ? '' : typeof j === 'string' ? j : JSON.stringify(j)); };
  try{
    const u = new URL(q.url, 'http://x'), P = q.method + ' ' + u.pathname;
    if(P === 'GET /gesund') return send(200, { ok: true });
    if(P === 'GET /app-version'){ if(u.searchParams.get('jetzt') && process.env.UPDATES !== '0' && (U.p || Date.now() - U.t > 15e3)) await suche(); return send(200, { v: appV, neu: appNeu, geprueft: U.t, fehler: U.fehler }); }
    if(q.method === 'GET' || q.method === 'HEAD'){ const f = APP.get(u.pathname); if(f){ a.writeHead(200, { 'Content-Type': f.t, 'Cache-Control': 'no-cache', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer', 'X-Frame-Options': 'DENY' }); return a.end(q.method === 'HEAD' ? undefined : f.b); } }
    if(!erlaubt) return send(403, { f: 'Herkunft nicht erlaubt' });
    if(q.method === 'OPTIONS') return send(204);
    if(blocked()) return send(429, { f: 'Zu viele Fehlversuche' });
    if(P === 'POST /v1/einrichten'){ const b = await body(q, 4000); if(!setup || !same(setup.h, sha(String(b.code || '')))){ failed(); if(setup && ++setup.n >= 10) setup = null; return send(403, { f: 'Einrichtcode falsch oder schon benutzt' }); } setup = null; return send(200, { ...newDev(b.name), ep: head.ep, rev: head.rev }); }
    if(P === 'POST /v1/beitreten'){ const b = await body(q, 4000), i = inv.get(String(b.id)); if(!i || i.bis < Date.now() || !same(i.h, sha(String(b.beweis || '')))){ failed(); if(i && (++i.n >= 5 || i.bis < Date.now())) inv.delete(String(b.id)); return send(403, { f: 'Code falsch oder abgelaufen' }); } inv.delete(String(b.id)); return send(200, { ...newDev(b.name), box: i.box }); }
    const d = auth(q); if(!d){ failed(); return send(401, { f: 'Zugang ungültig oder gesperrt' }); }
    if(P === 'GET /v1/neu'){ const ep = u.searchParams.get('ep'), rev = +u.searchParams.get('rev') || 0; if(ep !== head.ep || rev !== head.rev || u.searchParams.get('sofort')) return send(200, head);
      let t; const done = () => { clearTimeout(t); waiters.delete(done); if(!G.L.includes(d)) return send(401, { f: 'gesperrt' }); send(200, head); }; t = setTimeout(done, WAIT); waiters.add(done); a.on('close', () => { clearTimeout(t); waiters.delete(done); }); return; }
    if(P === 'GET /v1/daten') return head.rev ? send(200, fs.readFileSync(path.join(DIR, 'stand.json'), 'utf8')) : send(404, { f: 'leer' });
    if(P === 'PUT /v1/daten'){ const b = await body(q, MAX); if(!/^[A-Za-z0-9+/]{16}$/.test(b.iv || '') || typeof b.ct !== 'string' || !/^[A-Za-z0-9+/]+={0,2}$/.test(b.ct)) return send(400, { f: 'Inhalt ungültig' }); if(!G.L.includes(d)) return send(401, { f: 'gesperrt' });
      if(q.headers['if-match'] !== head.ep + ':' + head.rev) return send(409, head); keep(); const n = { ep: head.ep, rev: head.rev + 1, at: new Date().toISOString() }; write('stand.json', JSON.stringify({ ...n, iv: b.iv, ct: b.ct })); head = n; send(200, head); wake(); return; }
    if(P === 'POST /v1/einladung'){ const b = await body(q, 4000); if(!/^[0-9A-Z]{4}$/.test(b.id || '') || !/^[0-9a-f]{64}$/.test(b.h || '') || typeof b.box?.ct !== 'string') return send(400, { f: 'ungültig' }); inv.clear(); inv.set(b.id, { h: b.h, box: b.box, bis: Date.now() + INV_MS, n: 0 }); return send(200, { ok: true }); }
    if(P === 'GET /v1/geraete') return send(200, G.L.map(x => ({ id: x.id, name: x.name, at: x.at, seen: x.seen, ich: x === d })));
    if(q.method === 'DELETE' && /^\/v1\/geraete\/[\w-]{6,12}$/.test(u.pathname)){ const id = u.pathname.split('/').pop(); G.L = G.L.filter(x => x.id !== id); write('geraete.json', JSON.stringify(G)); wake(); return send(200, { ok: true }); }
    return send(404, { f: 'unbekannt' });
  }catch(e){ if(!e.s) console.error(new Date().toISOString(), q.method, e.message); try{ send(e.s || 500, { f: e.s ? e.message : 'Fehler auf dem NAS' }); }catch(x){} }
});
srv.requestTimeout = 120e3; srv.headersTimeout = 20e3; srv.listen(PORT, HOST, () => console.log('Einkauf-Speicher bereit, Stand ' + head.rev + ', Geräte ' + G.L.length));
for(const s of ['SIGTERM', 'SIGINT']) process.on(s, () => { write('geraete.json', JSON.stringify(G)); srv.close(); srv.closeAllConnections?.(); setTimeout(() => process.exit(0), 200); });
/* Netzwache: Startet der Netz-Container (einkauf-netz) allein neu, etwa nach einem Stromausfall ohne Internet, bleibt dieser Dienst
   in dessen altem, totem Netz zurück. Dann beendet er sich, und Docker startet ihn im neuen Netz wieder. Daten sind immer schon geschrieben. */
if(process.env.NETZWACHE === '1' || (process.env.NETZWACHE !== '0' && fs.existsSync('/.dockerenv'))){ let weg = 0;
  setInterval(() => { weg = Object.values(os.networkInterfaces()).flat().some(i => i && !i.internal) ? 0 : weg + 1; if(weg >= 2){ console.error('Netz verloren, starte neu'); process.exit(1); } }, +(process.env.NETZTAKT || 5) * 1000); }
