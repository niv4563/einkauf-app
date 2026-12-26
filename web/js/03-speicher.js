/* Einkauf – Speicher auf dem Gerät und gemeinsamer Speicher auf dem eigenen NAS (gleiche Technik wie MenuPilot 2.14).
   Auf dem NAS liegt nur ein verschlüsselter Block (AES-256-GCM); der Schlüssel bleibt auf den Geräten. */
const KEY = 'einkauf-daten', NAS_KEY = 'einkauf-nas', TEST = window.APP_BUILD?.channel === 'test';
let S = leer(), speicherOk = true;
const lies = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } };
S = zusammen(S, lies(KEY));
function schreibe() {
  S = zusammen(S, lies(KEY));                                                      // zweites Fenster hat vielleicht schon gespeichert
  try { localStorage.setItem(KEY, JSON.stringify(S)); speicherOk = true; } catch (e) { speicherOk = false; }
}
function sichern() { schreibe(); zeichne(); clearTimeout(sichern.t); if (nasCfg()) sichern.t = setTimeout(nasAb, 1200); if (!speicherOk) toast('Speichern nicht möglich: Der Speicher des Browsers ist voll oder gesperrt.'); }
addEventListener('storage', e => { if (e.key === KEY) { S = zusammen(S, lies(KEY)); zeichne(); } });

const nasCfg = () => lies(NAS_KEY), nasSetz = c => c ? localStorage.setItem(NAS_KEY, JSON.stringify(c)) : localStorage.removeItem(NAS_KEY);
const NAS = { laeuft: false, nochmal: false, fehler: '', at: 0, wacht: false, stopp: false };
const TE = new TextEncoder(), TD = new TextDecoder();
const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode.apply(null, u.subarray(i, i + 32768)); return btoa(s); };
const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const shaHex = async s => [...new Uint8Array(await crypto.subtle.digest('SHA-256', TE.encode(s)))].map(b => b.toString(16).padStart(2, '0')).join('');
const packen = async (u, C) => new Uint8Array(await new Response(new Blob([u]).stream().pipeThrough(new C('gzip'))).arrayBuffer());
const schluessel = k => crypto.subtle.importKey('raw', unb64(k), 'AES-GCM', false, ['encrypt', 'decrypt']);
const aad = (ep, rev) => TE.encode(`einkauf-nas-v1|${ep}|${rev}`);
function nasHost(s) {
  const h = String(s || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/[/?#].*$/, '');
  if (!/^[a-z0-9-]+(\.[a-z0-9-]+)+\.ts\.net$/.test(h)) throw new Error('Die Adresse endet auf .ts.net, zum Beispiel einkauf.name.ts.net.'); return h;
}
async function nasFrage(c, pfad, o = {}, ms = 30000) {
  let r, j; const url = (window.APP_BUILD?.nasTest || 'https://' + c.h) + pfad;
  try { r = await fetch(url, { method: o.m || 'GET', body: o.b ? JSON.stringify(o.b) : undefined, signal: o.ab ? AbortSignal.any([o.ab, AbortSignal.timeout(ms)]) : AbortSignal.timeout(ms), cache: 'no-store', credentials: 'omit', redirect: 'error', headers: { ...(c.t ? { Authorization: 'Bearer ' + c.t } : {}), ...(o.b ? { 'Content-Type': 'application/json' } : {}), ...o.h } }); j = await r.json().catch(() => null); }
  catch (e) { throw new Error('Das NAS ist nicht erreichbar. Läuft es, und ist Tailscale auf diesem Gerät eingeschaltet?'); }
  if (r.ok && j) return j; if (r.status === 409) return { konflikt: true };
  throw Object.assign(new Error({ 401: 'Dieses Gerät ist auf dem NAS gesperrt.', 403: j?.f, 404: 'leer', 429: 'Zu viele Fehlversuche. Bitte 10 Minuten warten.' }[r.status] || `Fehler auf dem NAS (${r.status}).`), { s: r.status });
}
async function nasHol(c) {
  let f; try { f = await nasFrage(c, '/v1/daten'); } catch (e) { if (e.s === 404) return; throw e; }
  let pt; try { pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(f.iv), additionalData: aad(f.ep, f.rev) }, await schluessel(c.k), unb64(f.ct)); }
  catch (e) { throw new Error('Die Daten auf dem NAS lassen sich mit dem Schlüssel dieses Geräts nicht lesen. Es wurde nichts geändert.'); }
  const fern = JSON.parse(TD.decode(await packen(new Uint8Array(pt), DecompressionStream)));
  S = zusammen(S, fern); schreibe(); c.ep = f.ep; c.rev = f.rev; c.lh = await shaHex(stabil(fern)); nasSetz(c); zeichne();
}
async function nasAb() {
  if (NAS.stopp || !nasCfg()) return; if (NAS.laeuft) { NAS.nochmal = true; return; } NAS.laeuft = true;
  try {
    for (let i = 0; i < 6; i++) {
      const c = nasCfg(), txt = stabil(S), h = await shaHex(txt); NAS.offen = h !== c.lh; if (!NAS.offen) break; nasZeige();
      const iv = crypto.getRandomValues(new Uint8Array(12)), ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: aad(c.ep, c.rev + 1) }, await schluessel(c.k), await packen(TE.encode(txt), CompressionStream));
      const r = await nasFrage(c, '/v1/daten', { m: 'PUT', b: { iv: b64(iv), ct: b64(new Uint8Array(ct)) }, h: { 'If-Match': c.ep + ':' + c.rev } }, 60000);
      if (r.konflikt) { await nasHol(c); continue; }
      nasSetz({ ...c, ep: r.ep, rev: r.rev, lh: h }); NAS.offen = false; break;
    }
    NAS.fehler = ''; NAS.at = Date.now();
  } catch (e) { NAS.fehler = e.message; if (e.s === 401) NAS.stopp = true; }
  finally { NAS.laeuft = false; nasZeige(); if (NAS.nochmal) { NAS.nochmal = false; setTimeout(nasAb, 200); } }
}
/* Warten, das sich wecken lässt: Netz wieder da, App wieder vorne oder «Jetzt abgleichen» → sofort statt erst nach der Wartezeit */
let weck = null;
const pause = ms => new Promise(r => { const t = setTimeout(fertig, ms); function fertig() { clearTimeout(t); if (weck === fertig) weck = null; r(); } weck = fertig; });
function nasJetzt() { if (!nasCfg() || NAS.stopp) return; NAS.frisch = true; NAS.frage?.abort(); weck?.(); nasAb(); nasWache(); }
addEventListener('online', nasJetzt); addEventListener('pageshow', nasJetzt); document.addEventListener('visibilitychange', () => { if (!document.hidden) nasJetzt(); });
async function nasWache() {
  if (NAS.wacht) return; NAS.wacht = true; let f = 0;
  while (nasCfg() && !NAS.stopp) {
    if (document.hidden) { await pause(600000); continue; }
    const c = nasCfg(); NAS.frisch = false; NAS.frage = new AbortController();
    try {
      const h = await nasFrage(c, `/v1/neu?ep=${encodeURIComponent(c.ep)}&rev=${c.rev}`, { ab: NAS.frage.signal }, 40000); f = 0;
      if (h.ep !== nasCfg()?.ep || h.rev !== nasCfg()?.rev) { if (NAS.laeuft) { await pause(500); continue; } NAS.laeuft = true; try { await nasHol(nasCfg()); } finally { NAS.laeuft = false; } }
      await nasAb();                                                              // auch wenn das NAS nichts Neues hat: hier kann noch etwas auf den Versand warten
    } catch (e) { if (NAS.frisch) { f = 0; continue; } NAS.fehler = e.message; nasZeige(); if (e.s === 401) { NAS.stopp = true; break; } await pause(Math.min(30000, 2000 * ++f)); }
  }
  NAS.wacht = false;
}
const nasZeige = () => { if (typeof abgleichZeigen === 'function') abgleichZeigen(); };
const nasStart = () => { if (nasCfg()) { NAS.stopp = false; nasAb(); nasWache(); } };
const geraetName = () => matchMedia('(max-width:860px)').matches ? 'Handy' : 'PC';
const ABC32 = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', zufall = n => Array.from(crypto.getRandomValues(new Uint8Array(n)), b => ABC32[b & 31]).join('');
const einlKey = async (id, sec) => crypto.subtle.importKey('raw', await crypto.subtle.digest('SHA-256', TE.encode(`einkauf-einladung|${id}|${sec}`)), 'AES-GCM', false, ['encrypt', 'decrypt']);
async function nasErstes(host, code) {
  const h = nasHost(host), r = await nasFrage({ h }, '/v1/einrichten', { m: 'POST', b: { code: code.replace(/[\s-]/g, '').toUpperCase(), name: geraetName() } });
  if (r.rev > 0) throw new Error('Auf dem NAS liegen schon Daten. Verbinde dieses Gerät mit dem Code eines anderen Geräts.');
  nasSetz({ h, t: r.zugang, k: b64(crypto.getRandomValues(new Uint8Array(32))), ep: r.ep, rev: 0, lh: '' }); NAS.stopp = false; await nasAb(); nasWache();
}
async function nasEinladen() {
  const c = nasCfg(), id = zufall(4), sec = zufall(16), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await einlKey(id, sec), TE.encode(c.k));
  await nasFrage(c, '/v1/einladung', { m: 'POST', b: { id, h: await shaHex(sec), box: { iv: b64(iv), ct: b64(new Uint8Array(ct)) } } }); return (id + sec).match(/.{4}/g).join('-');
}
async function nasBeitreten(host, code) {
  const h = nasHost(host), x = code.replace(/[\s-]/g, '').toUpperCase(); if (!/^[0-9A-Z]{20}$/.test(x)) throw new Error('Der Code hat 20 Zeichen.');
  const id = x.slice(0, 4), sec = x.slice(4), r = await nasFrage({ h }, '/v1/beitreten', { m: 'POST', b: { id, beweis: sec, name: geraetName() } });
  const k = TD.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(r.box.iv) }, await einlKey(id, sec), unb64(r.box.ct))), c = { h, t: r.zugang, k, ep: '', rev: 0, lh: '' };
  c.ep = (await nasFrage(c, '/v1/neu?sofort=1&ep=&rev=0')).ep; nasSetz(c); await nasHol(c); NAS.stopp = false; await nasAb(); nasWache();
}
