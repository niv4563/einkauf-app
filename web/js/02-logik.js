/* Einkauf – Logik ohne Oberfläche (läuft auch in Node für die Tests).
   Alle Einträge liegen in Tabellen {Schlüssel: Eintrag mit t = Zeitpunkt der letzten Änderung}. Zwei Stände werden Eintrag für Eintrag
   zusammengeführt, die neuere Änderung gilt. Dadurch kann kein Gerät den Stand des anderen überschreiben. */
if (typeof require !== 'undefined' && typeof ABT === 'undefined') Object.assign(globalThis, require('./01-katalog.js'));
const QUELLEN = { menupilot: { n: 'MenuPilot', q: 'menu' }, privatplaner: { n: 'Privatplaner', q: 'privat' }, arbeitsplaner: { n: 'Arbeitsplaner', q: 'arbeit' } };
const TABELLEN = ['items', 'recent', 'out', 'src', 'set', 'log', 'akt'], TAG = 864e5, HALTEN = 180 * TAG, WARTEN_MS = 120e3, NOCHMAL_MS = 20 * 3600e3;
const leer = () => ({ v: 1, items: {}, recent: {}, out: {}, src: {}, set: {}, log: {}, akt: {} });
const norm = s => String(s).toLowerCase().normalize('NFC').replace(/\s+/g, ' ').trim();
const saeubern = (s, max) => String(s ?? '').replace(/[\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const tagIso = ms => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const neueId = () => crypto.randomUUID();
const stabil = x => Array.isArray(x) ? '[' + x.map(stabil).join(',') + ']' : x && typeof x === 'object' ? '{' + Object.keys(x).filter(k => x[k] !== undefined).sort().map(k => JSON.stringify(k) + ':' + stabil(x[k])).join(',') + '}' : JSON.stringify(x);

function zusammen(a, b, now = Date.now()) {
  const o = leer();
  const alle = new Set([...TABELLEN, ...[a, b].flatMap(s => Object.keys(s || {}).filter(k => k !== 'v' && k !== '__proto__' && s[k] && typeof s[k] === 'object' && !Array.isArray(s[k])))]);
  for (const T of alle) for (const s of [a, b]) for (const [k, e] of Object.entries((s && s[T]) || {})) {
    if (k === '__proto__' || !e || typeof e.t !== 'number') continue;
    const x = (o[T] ||= {})[k]; if (!x || e.t > x.t || (e.t === x.t && stabil(e) > stabil(x))) o[T][k] = e;
  }
  for (const [k, i] of Object.entries(o.items)) if (i.o !== 'o' && now - i.t > HALTEN) delete o.items[k];
  for (const [k, i] of Object.entries(o.out)) if (now - i.t > HALTEN) delete o.out[k];
  return o;
}
const finde = (S, name) => { const n = norm(name); return Object.values(S.recent).find(r => norm(r.n) === n) || ARTIKEL.find(a => norm(a.n) === n); };
function einordnen(S, name) {
  const f = finde(S, name); if (f) return { n: f.n, e: f.e, c: f.c };
  const n = saeubern(name, 80), r = RATEN.find(([re]) => re.test(n)), c = r ? r[1] : 'so';
  return { n: n.charAt(0).toUpperCase() + n.slice(1), e: ABT[c][3], c };
}
/** «2 l Milch laktosefrei», «Milch, 2 l», «3x Batterien», «Hemd (blau)» → Name und Angabe */
function zerlegen(z) {
  let n = saeubern(String(z).replace(/^[\s\-–*•☐☑✓]+/, ''), 240), s = [];
  const nimm = (re, f) => { const m = re.exec(n); if (m && f(m)) return; };
  nimm(/^(.+?)\s*\(([^)]*)\)$/, m => { n = m[1]; s.push(m[2]); return 1; });
  nimm(/^([^,]+),\s*(.+)$/, m => { if (/^\d+$/.test(m[1])) return; n = m[1]; s.unshift(m[2]); return 1; });
  nimm(/^(\d+(?:[.,]\d+)?)\s*(x|×|stk\.?|stück|g|kg|l|dl|cl|ml|pack|packung(?:en)?|paar|rollen?|büchsen?|flaschen?)?\s+(.+)$/i, m => { s.unshift(m[2] ? (/^[x×]$/i.test(m[2]) ? m[1] + ' ×' : m[1] + ' ' + m[2]) : m[1] + ' ×'); n = m[3]; return 1; });
  return { n: n.trim().slice(0, 80), s: s.map(x => x.trim()).filter(Boolean).join(', ').slice(0, 160) };
}
const offen = S => Object.values(S.items).filter(i => i.o === 'o');
/** Gleichnamige offene Einträge (z. B. Milch aus MenuPilot und von Hand) erscheinen als eine Kachel. */
function gruppen(S) {
  const m = new Map();
  for (const i of offen(S).sort((a, b) => (b.q === 'eigen') - (a.q === 'eigen') || a.a - b.a || (a.id < b.id ? -1 : 1))) { const k = norm(i.n) + (i.bis ? '|b' : i.w ? '|w' : ''); (m.get(k) || m.set(k, []).get(k)).push(i); }
  return [...m.values()].map(L => { const h = L.find(i => i.u || i.q === 'eigen') || L[0], due = L.map(i => i.due).filter(Boolean).sort()[0];
    return { ids: L.map(i => i.id), n: h.n, e: h.e, c: h.c, w: !!h.w, bis: h.bis, a: h.a, p: L.find(i => i.p)?.p, s: [...new Set(L.map(i => i.s).filter(Boolean))].join(' + '), q: [...new Set(L.map(i => i.q))].filter(q => q !== 'eigen'), due,
      est: L.some(i => i.est != null) ? L.reduce((x, i) => x + (i.est || 0), 0) : null }; });
}
function dazu(S, name, spec, now = Date.now(), extra = {}) {
  const e = einordnen(S, name); if (!e.n) return null;
  const da = offen(S).find(i => i.q === 'eigen' && norm(i.n) === norm(e.n) && !!i.w === !!extra.w);
  if (da) { if (spec && spec !== da.s) S.items[da.id] = { ...da, s: spec, t: now }; return { id: da.id, neu: false }; }
  const id = neueId(); S.items[id] = { id, ...e, s: saeubern(spec, 160), q: 'eigen', o: 'o', a: now, t: now, ...extra }; return { id, neu: true };
}
function kaufen(S, ids, now = Date.now()) {
  for (const id of ids) { const i = S.items[id]; if (!i || i.o !== 'o') continue;
    S.items[id] = { ...i, o: 'b', bt: now, t: now, p: undefined };
    if (i.q !== 'eigen') S.out[id] = { app: i.q, date: tagIso(now), at: now, t: now };
    const k = norm(i.n), r = S.recent[k] || { d: [] }, d = tagIso(now); S.recent[k] = { n: i.n, e: i.e, c: i.c, d: (r.d.includes(d) ? r.d : [...r.d, d]).slice(-12), t: now }; }
}
/** Rückgängig, solange «gekauft» noch nicht gemeldet ist; danach kommt der Artikel als eigener Eintrag zurück. */
function zurueck(S, ids, now = Date.now()) {
  for (const id of ids) { const i = S.items[id]; if (!i || i.o === 'o') continue; const o = S.out[id];
    if (S.log[id]) S.log[id] = { ...S.log[id], x: 1, t: now };
    if (o && o.sent) { dazu(S, i.n, i.s, now); continue; }
    if (o) S.out[id] = { ...o, x: 1, t: now }; S.items[id] = { ...i, o: 'o', bt: undefined, g: undefined, t: now }; }
}
const weg = (S, ids, now = Date.now()) => { for (const id of ids) if (S.items[id]?.o === 'o') S.items[id] = { ...S.items[id], o: 'x', p: undefined, t: now }; };
/* ---------- Weniger Spontankäufe ----------
   Bedenkzeit: Grösseres (Kleider, Geräte, Möbel) kommt zuerst zu «Überlegen» und erst nach der Frist auf ein Ja hin auf die Liste.
   Ausgenommen: Verbrauchsmaterial und alles, was schon zweimal gekauft wurde. Einkäufe aus anderen Apps sind geplant und warten nie. */
const EILIG = new Set(['batterien', 'glühbirne', 'druckerpatronen', 'staubsaugerbeutel']), BREMSE_ABT = ['kl', 'el', 'mo', 'bm', 'dh', 'so'];
const bremse = S => ({ an: true, tage: 7, abt: ['kl', 'el', 'mo'], ...(S.set.bremse?.w || {}) });
function mussWarten(S, name) { const b = bremse(S), e = einordnen(S, name), k = norm(e.n); return b.an && b.abt.includes(e.c) && !EILIG.has(k) && !((S.recent[k]?.d.length || 0) >= 2); }
function ueberlegen(S, name, spec, now = Date.now(), extra = {}) { return dazu(S, name, spec, now, { ...extra, w: true, bis: now + bremse(S).tage * TAG }); }
const entscheiden = (S, now = Date.now()) => gruppen(S).filter(g => g.bis && g.bis <= now);
const aufListe = (S, ids, now = Date.now()) => { for (const id of ids) if (S.items[id]?.o === 'o') S.items[id] = { ...S.items[id], w: undefined, bis: undefined, t: now }; };
const nochWarten = (S, ids, now = Date.now()) => { for (const id of ids) if (S.items[id]?.o === 'o') S.items[id] = { ...S.items[id], bis: now + bremse(S).tage * TAG, t: now }; };
function merken(S, id, art, now) { const i = S.items[id]; S.log[id] = { art, n: i.n, chf: i.est ?? null, d: tagIso(now), t: now }; }
function lassen(S, ids, now = Date.now()) { for (const id of ids) if (S.items[id]?.o === 'o') { merken(S, id, 'gelassen', now); weg(S, [id], now); } }
function spontan(S, name, spec, est, now = Date.now()) { const e = einordnen(S, name), id = neueId(); S.items[id] = { id, ...e, s: saeubern(spec, 160), q: 'eigen', o: 'o', a: now, t: now, ...(est ? { est } : {}) }; merken(S, id, 'spontan', now); kaufen(S, [id], now); return id; }
/** Monatszahlen; der Betrag zählt nur Artikel, bei denen ein Preis eingetragen ist. */
function bilanz(S, monat) { const o = { gelassen: { n: 0, chf: 0 }, spontan: { n: 0, chf: 0 } }; for (const l of Object.values(S.log)) if (!l.x && l.d.startsWith(monat) && o[l.art]) { o[l.art].n++; o[l.art].chf += l.chf || 0; } return o; }
const rappen = s => { const m = /^\s*(\d{1,6})(?:[.,](\d{1,2}))?/.exec(String(s ?? '').replace(/['’\s]/g, '')); return m ? +m[1] * 100 + +(m[2] || '0').padEnd(2, '0') : undefined; };
/** «Wieder nötig?»: mindestens zweimal gekauft und der übliche Abstand ist fast um. */
function faellig(S, now = Date.now()) {
  const da = new Set(offen(S).map(i => norm(i.n))), T = d => Date.parse(d + 'T12:00:00Z') / TAG, heute = T(tagIso(now));
  return Object.values(S.recent).filter(r => !r.x && r.d.length >= 2 && !da.has(norm(r.n))).map(r => ({ ...r, iv: (T(r.d.at(-1)) - T(r.d[0])) / (r.d.length - 1), seit: heute - T(r.d.at(-1)) })).filter(r => r.seit >= Math.max(2, r.iv * .9)).sort((a, b) => b.d.length - a.d.length).slice(0, 8);
}

/* ---------- LifePilot: Eingang (Kontrollstufe 3 – die App prüft selbst nochmals) ---------- */
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const isoOk = v => typeof v === 'string' && /^\d{4}-\d\d-\d\dT.*Z$/.test(v) && !isNaN(Date.parse(v));
function wunschOk(w) {
  const txt = (v, m) => v == null || (typeof v === 'string' && v.length <= m && !/[\u0000-\u001f]/.test(v));
  return w && typeof w === 'object' && UUID_RE.test(w.ref || '') && typeof w.name === 'string' && w.name.trim() && txt(w.name, 80) && txt(w.spec, 160) && txt(w.store, 40)
    && (w.cat == null || Object.hasOwn(ABT, w.cat)) && (w.due == null || /^\d{4}-\d\d-\d\d$/.test(w.due)) && (w.est_minor == null || (Number.isSafeInteger(w.est_minor) && w.est_minor >= 0));
}
/** Ganzer offener Stand einer App. Älterer Stand wird ignoriert; was fehlt, verschwindet; Gekauftes und Entferntes kommt nicht zurück. */
function eingang(S, app, p, now = Date.now()) {
  if (!Object.hasOwn(QUELLEN, app) || !p || !isoOk(p.as_of) || Date.parse(p.as_of) > now + 10 * 60e3 || !Array.isArray(p.items) || p.items.length > 200 || !p.items.every(wunschOk)) return { ok: false, grund: 'ungültig' };
  if (S.src[app] && S.src[app].as_of >= p.as_of) return { ok: false, grund: 'veraltet' };
  S.src[app] = { as_of: p.as_of, n: p.items.length, t: now };
  const refs = new Set(); let neu = 0;
  for (const w of p.items) {
    const id = w.ref.toLowerCase(), i = S.items[id]; refs.add(id);
    if (i && (i.q !== app || (i.o !== 'o' && !i.g))) continue;                       // fremder, gekaufter oder bewusst entfernter Eintrag
    const k = einordnen(S, w.name), roh = { due: w.due ?? undefined, st: w.store ? saeubern(w.store, 40) : undefined, est: w.est_minor ?? undefined };
    const eigene = i?.u ? { n: i.n, s: i.s, c: i.c, e: i.e } : { n: saeubern(w.name, 80), s: saeubern(w.spec, 160), c: w.cat || k.c, e: finde(S, w.name) ? k.e : (w.cat ? ABT[w.cat][3] : k.e) };
    const n = { ...(i || { id, q: app, a: now }), ...eigene, ...roh, o: 'o', g: undefined };
    if (!i || i.o !== 'o') neu++;
    if (!i || stabil({ ...n, t: 0 }) !== stabil({ ...i, t: 0 })) S.items[id] = { ...n, t: now };
  }
  for (const i of offen(S)) if (i.q === app && !refs.has(i.id)) S.items[i.id] = { ...i, o: 'x', g: 1, t: now };
  for (const [id, o] of Object.entries(S.out)) if (o.app === app && !o.x && o.sent && Date.parse(p.as_of) > o.sent && !refs.has(id)) S.out[id] = { ...o, x: 1, t: now };
  return { ok: true, neu };
}
/** Was gemeldet werden muss: nach 2 Minuten (Zeit für Rückgängig) und nochmals, falls die Quelle nicht reagiert. */
function ausgang(S, now = Date.now()) {
  const m = {};
  for (const [ref, o] of Object.entries(S.out)) if (!o.x && now - o.at >= WARTEN_MS && now - o.at < 30 * TAG && (!o.sent || now - o.sent >= NOCHMAL_MS)) (m[o.app] ||= []).push({ ref, date: o.date });
  return Object.fromEntries(Object.entries(m).map(([a, L]) => [a, L.slice(0, 200)]));
}
const gemeldet = (S, refs, now = Date.now()) => { for (const r of refs) if (S.out[r]) S.out[r] = { ...S.out[r], sent: now, t: now }; };
const reihenfolge = S => { const o = S.set.order?.w || []; const alle = Object.keys(ABT); return [...o.filter(c => alle.includes(c)), ...alle.filter(c => !o.includes(c))]; };
function alsText(S) { const G = gruppen(S).filter(g => !g.w); return 'Einkauf\n' + reihenfolge(S).flatMap(c => G.filter(g => g.c === c).map(g => `- ${g.n}${g.s ? ` (${g.s})` : ''}`)).join('\n'); }
if (typeof module !== 'undefined') module.exports = { neueId, saeubern, norm, TAG, QUELLEN, leer, zusammen, stabil, zerlegen, einordnen, gruppen, dazu, kaufen, zurueck, weg, faellig, eingang, ausgang, gemeldet, reihenfolge, alsText, offen, bremse, mussWarten, ueberlegen, entscheiden, aufListe, nochWarten, lassen, spontan, bilanz, rappen, tagIso, WARTEN_MS, NOCHMAL_MS };
