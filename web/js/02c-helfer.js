/* Einkauf – Helfer gegen Spontankäufe (ohne Oberfläche, läuft auch in Node).
   Neue Angaben liegen in den bestehenden Tabellen «log» und «set», damit ältere Versionen auf anderen Geräten sie beim Abgleich behalten. */
if (typeof require !== 'undefined' && typeof einkaufsplan === 'undefined') Object.assign(globalThis, require('./02b-aktionen.js'));
const monatVon = d => d.slice(0, 7), tageIm = m => new Date(Date.UTC(+m.slice(0, 4), +m.slice(5), 0)).getUTCDate(), montag = d => plusTage(d, -((wtag(d) + 6) % 7));

/* ---------- Budget: Rest des Monats, verteilt auf die verbleibenden Einkaufstage ---------- */
const kassen = (S, m) => Object.values(S.log).filter(l => l.art === 'kasse' && !l.x && l.d.startsWith(m));
/** Fängst du mitten im Monat an, gilt im ersten Monat nur der Anteil der restlichen Tage. */
function budget(S, now = Date.now()) {
  const b = S.set.budget?.w; if (!b || !(b.monat > 0)) return null; const h = tagIso(now), m = monatVon(h), n = tageIm(m);
  const gesamt = monatVon(b.ab) === m ? Math.round(b.monat * (n - +b.ab.slice(8) + 1) / n) : b.monat, aus = kassen(S, m).filter(k => !k.ohne).reduce((s, k) => s + k.chf, 0), rest = gesamt - aus;
  const T = planSetz(S).tage; let tage = 0; for (let d = h; monatVon(d) === m; d = plusTage(d, 1)) if (T.includes(wtag(d)) && !(d === h && kassen(S, m).some(k => k.d === h))) tage++;
  if (!T.includes(wtag(h)) && !tage) tage = 1;
  return { gesamt, aus, rest, tage, pro: tage ? Math.max(0, Math.floor(rest / tage)) : 0 };
}
const budgetSetzen = (S, monat, now = Date.now()) => { S.set.budget = { w: monat > 0 ? { monat, ab: S.set.budget?.w?.ab || tagIso(now) } : {}, t: now }; };
function kasse(S, chf, laden, ohne, now = Date.now()) { const id = neueId(); S.log[id] = { art: 'kasse', n: saeubern(laden, 40), chf, d: tagIso(now), ...(ohne ? { ohne: 1 } : {}), t: now }; return id; }
const kasseWeg = (S, id, now = Date.now()) => { if (S.log[id]) S.log[id] = { ...S.log[id], x: 1, t: now }; };

/* ---------- Gelüste: freie Plätze pro Woche (Montag bis Sonntag) ---------- */
const geluestZahl = S => S.set.geluest?.w ?? 2;
function geluest(S, now = Date.now()) { const w = montag(tagIso(now)), L = Object.values(S.items).filter(i => i.gl === w && i.o !== 'x'); return { zahl: geluestZahl(S), weg: L.length, frei: Math.max(0, geluestZahl(S) - L.length), L }; }
/** Eingeplantes Gelüst: normaler Artikel auf der Liste, zählt nicht als Spontankauf. null = kein Platz mehr frei. */
function geluestPlanen(S, name, spec, now = Date.now(), gekauft = false) {
  if (!geluest(S, now).frei) return null; const e = einordnen(S, name); if (!e.n) return null; const id = neueId();
  S.items[id] = { id, ...e, s: saeubern(spec, 160), q: 'eigen', o: 'o', a: now, t: now, gl: montag(tagIso(now)) }; if (gekauft) kaufen(S, [id], now); return id;
}

/* ---------- Vorräte prüfen ---------- */
const VORRAT = ['Reis', 'Olivenöl', 'Salz', 'Kaffee', 'WC-Papier', 'Abwaschmittel', 'Waschmittel', 'Abfallsäcke', 'Zahnpasta', 'Seife'], HALTBAR = new Set(['vk', 'gs', 'as', 'gt', 'hh', 'dh', 'ap']);
/** Eigene und regelmässig gekaufte Vorräte. Ist MenuPilot verbunden, verwaltet er die Lebensmittel, hier bleibt der Haushalt. */
function vorraete(S, now = Date.now(), alle = false) {
  const h = tagIso(now), M = new Map(), da = new Set(offen(S).filter(i => !i.w).map(i => norm(i.n))), setz = n => { const e = einordnen(S, n), k = norm(e.n); if (!M.has(k)) M.set(k, { k, ...e }); };
  VORRAT.forEach(setz); Object.values(S.recent).filter(r => !r.x && r.d.length >= 2 && HALTBAR.has(r.c)).forEach(r => setz(r.n)); Object.entries(S.set).filter(([k, v]) => k.startsWith('vor|') && v.eigen).forEach(([, v]) => setz(v.n));
  return [...M.values()].filter(v => { const s = S.set['vor|' + v.k]; if (s?.nie) return false; if (S.src.menupilot && ABT[v.c][0] === 'le' && !s?.eigen) return false; return alle || (!(s?.bis > h) && !da.has(v.k)); });
}
const vorratGenug = (S, n, now = Date.now()) => { const k = 'vor|' + norm(n); S.set[k] = { ...S.set[k], n, bis: plusTage(tagIso(now), 14), t: now }; };
const vorratNie = (S, n, now = Date.now()) => { const k = 'vor|' + norm(n); S.set[k] = { ...S.set[k], n, nie: 1, eigen: undefined, t: now }; };
const vorratNeu = (S, n, now = Date.now()) => { const e = einordnen(S, n); if (e.n) S.set['vor|' + norm(e.n)] = { n: e.n, eigen: 1, t: now }; };
/** Karte nur am Einkaufstag und am Tag davor, bis geprüft oder weggeklickt. */
function vorratFaellig(S, now = Date.now()) { const h = tagIso(now), T = planSetz(S).tage; return (T.includes(wtag(h)) || T.includes(wtag(plusTage(h, 1)))) && (S.set.vorcheck?.w || '') < h && vorraete(S, now).length > 0; }
const vorratErledigt = (S, now = Date.now()) => { const h = tagIso(now), T = planSetz(S).tage; S.set.vorcheck = { w: T.includes(wtag(h)) ? h : plusTage(h, 1), t: now }; };

/* ---------- Auf Vorrat: nur Haltbares, das du regelmässig kaufst, ab 25 % Rabatt ---------- */
function vorratAktionen(S, now = Date.now()) {
  const h = tagIso(now), A = alleAktionen(S, h).filter(o => o.von <= h && rabatt(o) >= 25), da = new Set(offen(S).map(i => norm(i.n)));
  return Object.values(S.recent).filter(r => !r.x && r.d.length >= 2 && HALTBAR.has(r.c) && !da.has(norm(r.n)) && !((S.set['nein|' + norm(r.n)]?.bis || '') >= h)).map(r => ({ r, o: angebote(S, r.n, h, A)[0] })).filter(x => x.o).sort((a, b) => rabatt(b.o) - rabatt(a.o)).slice(0, 3);
}
const vorratNein = (S, n, bis, now = Date.now()) => { S.set['nein|' + norm(n)] = { bis, t: now }; };

/* ---------- Auslöser ---------- */
const GRUENDE = { hunger: ['Hunger', 'Iss vor dem Einkauf eine Kleinigkeit.'], aktion: ['Aktion', 'Frag dich, ob du es auch zum normalen Preis gekauft hättest.'], stress: ['Stress', 'Geh nach Möglichkeit an einem ruhigeren Tag oder mit kurzer Liste.'], lust: ['Lust darauf', 'Plane es als Gelüst ein, dann gehört es dazu.'], zeit: ['Gesehen im Regal', 'Geh nur in die Abteilungen auf deiner Liste.'] };
const grundSetzen = (S, ids, g, now = Date.now()) => { for (const id of ids) if (S.log[id] && Object.hasOwn(GRUENDE, g)) S.log[id] = { ...S.log[id], w: g, t: now }; };
/** Muster erst ab drei Spontankäufen mit Grund in den letzten 60 Tagen. */
function muster(S, now = Date.now()) { const ab = plusTage(tagIso(now), -60), z = {}; let n = 0; for (const l of Object.values(S.log)) if (l.art === 'spontan' && !l.x && l.w && l.d >= ab) { z[l.w] = (z[l.w] || 0) + 1; n++; } if (n < 3) return null; const [g, a] = Object.entries(z).sort((x, y) => y[1] - x[1])[0]; return a / n >= .4 ? { g, a, n } : null; }
if (typeof module !== 'undefined') module.exports = { budget, budgetSetzen, kasse, kasseWeg, kassen, geluest, geluestPlanen, vorraete, vorratGenug, vorratNie, vorratNeu, vorratFaellig, vorratErledigt, vorratAktionen, vorratNein, grundSetzen, muster, montag };
