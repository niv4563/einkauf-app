/* Einkauf – Aktionen und Einkaufsplan (ohne Oberfläche, läuft auch in Node).
   Die Läden bieten keine freie Schnittstelle. Darum fügst du die Aktionsseite eines Ladens als Text ein; gelesen wird auf dem Gerät.
   S.akt[Laden] = { t, L: [{ n, m, p, r, von, bis, ab }] } – p/r in Rappen, ein neuer Stand ersetzt den alten desselben Ladens. */
if (typeof require !== 'undefined' && typeof norm === 'undefined') Object.assign(globalThis, require('./02-logik.js'));
const LAEDEN = [['Coop', 'https://www.coop.ch/de/aktionen/aktuelle-aktionen/c/m_1011'], ['Migros', 'https://www.migros.ch/de/offers/home'], ['Denner', 'https://www.denner.ch/de/aktionen/aktuelle-aktionen'], ['Aldi Suisse', 'https://www.aldi-suisse.ch/'], ['Lidl Schweiz', 'https://www.lidl.ch/']];
const PREIS = /^(?:CHF\s*)?(\d{1,4}|[–-])[.,](\d{2}|[–-])\*?$/, STATT = /^statt\s+(\d{1,4}|[–-])[.,](\d{2}|[–-])/i;
const zahl = m => (/\d/.test(m[1]) ? +m[1] : 0) * 100 + (/\d/.test(m[2]) ? +m[2] : 0);
const MASS = /(?:ca\.\s*)?\d+(?:[.,]\d+)?(?:\s*[x×]\s*\d+(?:[.,]\d+)?)?\s*(?:kg|g|ml|cl|dl|l|liter|stück|stk\.?|rollen|blatt|gramm)\b|per (?:stück|100 g)/i;
const LAERM = /^(,|\d+\s*%.*|hit|special|neu|½ preis|.*\bfranken\b.*|\* .*|\(\d+\)|flasche:.*|\d{4})$/i, HALT = /^(\d+\s*%.*|hit|special|½ preis|wochen.*|\d{1,2}\.\d{1,2}\..*|.*produkte?n? (ansehen|anzeigen).*|ab \d+ stück)$/i;
function datumAus(t, m, now) { const j = new Date(now).getFullYear(); let best = null; for (const y of [j - 1, j, j + 1]) { const d = `${y}-${String(m).padStart(2, '0')}-${String(t).padStart(2, '0')}`, a = Math.abs(Date.parse(d + 'T12:00:00Z') - now); if (!best || a < best.a) best = { d, a }; } return best.d; }
const plusTage = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * TAG).toISOString().slice(0, 10), wtag = d => new Date(d + 'T12:00:00Z').getUTCDay();
const naechsterMi = d => plusTage(d, (3 - wtag(d) + 7) % 7);
/** Text einer Aktionsseite → Aktionen. Ohne Datum im Text gilt bis zum nächsten Mittwoch (Aktionswoche Donnerstag bis Mittwoch). */
function aktLesen(text, now = Date.now()) {
  const Z = String(text).split(/\n/).map(z => z.replace(/[\u00a0\u202f]/g, ' ').replace(/[\u0000-\u001f]/g, ' ').trim()).filter(Boolean).slice(0, 40000), heute = tagIso(now), L = [], da = new Set();
  let von = heute, bis = naechsterMi(heute), ab = 0;
  for (let i = 0; i < Z.length; i++) {
    let m;
    if ((m = /^(\d{1,2})\.(\d{1,2})\.(?:\d{2,4})?\s*[–-]\s*(\d{1,2})\.(\d{1,2})\.(?:\d{2,4})?$/.exec(Z[i]))) { von = datumAus(m[1], m[2], now); bis = datumAus(m[3], m[4], now); continue; }
    if ((m = /\bbis\b.*?(\d{1,2})\.(\d{1,2})\.(?:\d{2,4})?$/i.exec(Z[i])) && Z[i].length < 60) { von = heute; bis = datumAus(m[1], m[2], now); continue; }
    if ((m = /^ab (\d+) stück$/i.exec(Z[i]))) { ab = +m[1]; continue; }
    if (!(m = PREIS.exec(Z[i]))) continue;
    const p = zahl(m); let j = i + 1, r; const s = STATT.exec(Z[j] || ''); if (s) { r = zahl(s); j++; }
    const N = []; let mg = '';
    for (; j < Z.length && N.length < 5; j++) {
      const z = Z[j]; if (PREIS.test(z) || HALT.test(z)) break; if (LAERM.test(z) || STATT.test(z)) continue;
      const g = MASS.exec(z); if (g && g[0].length >= z.length - 1) { mg = z; break; }
      if (g) { mg = z; break; } if (z.length > 90) break; N.push(z);
    }
    if (N.length && N.length < 5 && p > 0 && (r === undefined || r > p) && da.size < 1500) { const n = N.join(' ').replace(/\s+,/g, ',').slice(0, 120), k = n + '|' + mg + '|' + p; if (!da.has(k)) { da.add(k); L.push({ n, m: mg.slice(0, 80), p, ...(r ? { r } : {}), von, bis, ...(ab ? { ab } : {}) }); } }
    ab = 0;
  }
  return L;
}
const aktSpeichern = (S, laden, L, now = Date.now()) => { S.akt[laden] = { L, t: now }; };
/* Zuordnung über ganze Wörter: «Milch» trifft «Bio Milch», nicht «Milchschokolade» oder «Kokosmilch». */
const GLEICH = [['rüebli', 'karotten', 'karotte'], ['poulet', 'pouletbrust', 'pouletschenkel', 'pouletgeschnetzeltes', 'pouletbrustfilet'], ['wc-papier', 'toilettenpapier'], ['milch', 'vollmilch', 'milchdrink'], ['rahm', 'vollrahm', 'halbrahm'], ['teigwaren', 'pasta', 'penne', 'hörnli', 'spaghetti', 'fusilli'], ['broccoli', 'brokkoli'], ['guetzli', 'biscuits', 'kekse'], ['abwaschmittel', 'handabwaschmittel', 'geschirrspülmittel'], ['geschirrspültabs', 'spülmaschinentabs'], ['salat', 'eisbergsalat', 'kopfsalat', 'eichblattsalat'], ['äpfel', 'apfel'], ['reis', 'basmatireis', 'langkornreis', 'jasminreis'], ['hackfleisch', 'rindshackfleisch', 'gehacktes'], ['rindfleisch', 'rindshuft', 'rindsplätzli', 'rindsgeschnetzeltes'], ['schweinefleisch', 'schweinshuft', 'schweinsnierstück', 'schweinsplätzli'], ['tomaten', 'cherrytomaten', 'rispentomaten'], ['mineralwasser'], ['waschmittel', 'vollwaschmittel'], ['duschgel', 'dusch'], ['orangen', 'blondorangen'], ['käse', 'gruyère', 'emmentaler', 'appenzeller'], ['kaffee', 'kaffeebohnen', 'bohnenkaffee']];
const worte = s => norm(s).split(/[^a-zäöüéèàâêç0-9-]+/).filter(w => w.length > 1);
const stamm = w => w.replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u').replace(/(?<=.{3})(en|er|e|n|s)$/, '');
function passt(name, angebot) {
  const W = worte(angebot).map(stamm), n = norm(name), g = GLEICH.find(x => x.includes(n));
  return (g || [n]).some(x => { const T = worte(x).map(stamm); return T.length && T.every(t => W.includes(t)); });
}
const gueltig = (o, d) => o.von <= d && d <= o.bis;
function alleAktionen(S, ab) { return Object.entries(S.akt).flatMap(([laden, a]) => (a.L || []).filter(o => o.bis >= ab).map(o => ({ ...o, laden }))); }
const rabatt = o => o.r ? Math.round((1 - o.p / o.r) * 100) : 0;
const angebote = (S, name, ab, A = alleAktionen(S, ab)) => A.filter(o => passt(name, o.n)).sort((a, b) => rabatt(b) - rabatt(a) || a.p - b.p);

/* ---------- Einkaufsplan: die nächsten zwei Einkaufstage ---------- */
const planSetz = S => ({ tage: [1, 4], laden: 'Coop', extra: 500, ...(S.set.plan?.w || {}) });
function touren(S, now = Date.now()) { const T = planSetz(S).tage, o = []; for (let i = 0, d = tagIso(now); i < 15 && o.length < 2; i++, d = plusTage(d, 1)) if (T.includes(wtag(d))) o.push(d); return o; }
/** Jeder Artikel kommt auf den ersten Einkauf; nur eine Aktion, die erst beim zweiten gilt, verschiebt ihn – und nie über sein Datum hinaus.
    Ein zweites Geschäft kommt nur dazu, wenn die Ersparnis dort mindestens die Schwelle erreicht. */
function einkaufsplan(S, now = Date.now()) {
  const pl = planSetz(S), D = touren(S, now); if (!D.length) return { touren: [], laeden: [pl.laden] };
  const heute = tagIso(now), A = alleAktionen(S, heute), G = gruppen(S).filter(g => !g.w);
  const Z = G.map(g => ({ g, O: angebote(S, g.n, heute, A).flatMap(o => D.map((d, i) => ({ o, i, sp: o.r ? o.r - o.p : 0 })).filter(x => gueltig(o, D[x.i]) && (x.i === 0 || !g.due || D[x.i] <= g.due))) }));
  const summe = l => Z.reduce((s, z) => s + Math.max(0, ...z.O.filter(x => x.o.laden === l).map(x => x.sp)) - Math.max(0, ...z.O.filter(x => x.o.laden === pl.laden).map(x => x.sp)) * (z.O.some(x => x.o.laden === l) ? 1 : 0), 0);
  const zweit = [...new Set(A.map(o => o.laden))].filter(l => l !== pl.laden).map(l => ({ l, sp: summe(l) })).sort((a, b) => b.sp - a.sp)[0], laeden = [pl.laden, ...(zweit && zweit.sp >= pl.extra ? [zweit.l] : [])];
  const T = D.map(d => ({ d, L: [], sp: 0 }));
  for (const z of Z) { const x = z.O.filter(x => laeden.includes(x.o.laden)).sort((a, b) => b.sp - a.sp || a.i - b.i)[0], i = x ? x.i : 0; T[i].L.push({ g: z.g, o: x?.o, laden: x ? x.o.laden : pl.laden }); T[i].sp += x ? x.sp : 0; }
  return { touren: T, laeden };
}
if (typeof module !== 'undefined') module.exports = { plusTage, wtag, alleAktionen, aktLesen, aktSpeichern, passt, angebote, rabatt, touren, einkaufsplan, planSetz, LAEDEN, gueltig };
