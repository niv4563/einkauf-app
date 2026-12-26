'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), L = require('../web/js/02-logik.js');
const T = Date.parse('2027-01-12T09:00:00Z'), iso = ms => new Date(ms).toISOString(), U = () => crypto.randomUUID(), M = 60e3;
const w = (name, o = {}) => ({ ref: U(), name, ...o }), clone = x => JSON.parse(JSON.stringify(x));
test('Eingabe wird in Name und Angabe zerlegt', () => {
  for (const [z, n, s] of [['2 l Milch', 'Milch', '2 l'], ['Milch, 2 l', 'Milch', '2 l'], ['3x Batterien', 'Batterien', '3 ×'], ['6 Eier', 'Eier', '6 ×'], ['- Hemd (blau)', 'Hemd', 'blau'], ['WC-Papier', 'WC-Papier', ''], ['1.5 kg Rindfleisch', 'Rindfleisch', '1.5 kg']]) assert.deepEqual(L.zerlegen(z), { n, s }, z);
});
test('Unbekannte Artikel landen im richtigen Bereich', () => {
  const S = L.leer(); for (const [n, c] of [['Winterstiefel', 'kl'], ['HDMI-Kabel', 'el'], ['Bohrer', 'bm'], ['Hustensirup', 'ap'], ['Teppich', 'mo'], ['WC-Papier', 'hh'], ['Seife', 'hh'], ['Xyz', 'so']]) assert.equal(L.einordnen(S, n).c, c, n);
});
test('Drei Apps und eigene Einträge kommen zusammen, gleichnamige als eine Kachel', () => {
  const S = L.leer(); L.dazu(S, 'Milch', '1 l', T);
  assert.equal(L.eingang(S, 'menupilot', { as_of: iso(T), items: [w('Milch', { spec: '1 × 5 dl', cat: 'mk', est_minor: 120 }), w('Reis', { cat: 'vk' })] }, T).neu, 2);
  L.eingang(S, 'privatplaner', { as_of: iso(T), items: [w('WC-Papier', { cat: 'hh' })] }, T); L.eingang(S, 'arbeitsplaner', { as_of: iso(T), items: [w('Druckerpapier', { cat: 'bu' })] }, T);
  const G = L.gruppen(S); assert.equal(G.length, 4); const m = G.find(g => g.n === 'Milch'); assert.equal(m.s, '1 l + 1 × 5 dl'); assert.deepEqual(m.q, ['menupilot']); assert.equal(m.est, 120);
});
test('Neuer Stand ersetzt den alten; ein älterer oder doppelter ändert nichts', () => {
  const S = L.leer(), a = w('Reis', { spec: '1 kg' }), b = w('Linsen');
  L.eingang(S, 'menupilot', { as_of: iso(T), items: [a, b] }, T); L.eingang(S, 'menupilot', { as_of: iso(T + M), items: [{ ...a, spec: '2 kg' }] }, T + M);
  assert.deepEqual(L.gruppen(S).map(g => [g.n, g.s]), [['Reis', '2 kg']]); const v = L.stabil(S);
  assert.equal(L.eingang(S, 'menupilot', { as_of: iso(T), items: [a, b] }, T + 2 * M).ok, false); assert.equal(L.stabil(S), v);
  L.eingang(S, 'menupilot', { as_of: iso(T + 3 * M), items: [a, b] }, T + 3 * M); assert.equal(L.offen(S).length, 2, 'wieder nötig → wieder da');
});
test('Gekauftes und Entferntes kommt nicht zurück, auch wenn die Quelle es noch einmal schickt', () => {
  const S = L.leer(), a = w('Reis'), b = w('Linsen'), c = w('Mais'); L.eingang(S, 'menupilot', { as_of: iso(T), items: [a, b, c] }, T);
  L.kaufen(S, [a.ref], T + M); L.weg(S, [b.ref], T + M); L.eingang(S, 'menupilot', { as_of: iso(T + 2 * M), items: [a, b, c] }, T + 2 * M);
  assert.deepEqual(L.offen(S).map(i => i.n), ['Mais']);
});
test('Rückmeldung: erst nach 2 Minuten, einmal, nach 20 Stunden nochmals, endet mit der Bestätigung', () => {
  const S = L.leer(), a = w('Reis'); L.eingang(S, 'menupilot', { as_of: iso(T), items: [a] }, T); L.dazu(S, 'Seife', '', T);
  L.kaufen(S, L.offen(S).map(i => i.id), T); assert.deepEqual(L.ausgang(S, T + M), {}); const t2 = T + 2 * M;
  assert.deepEqual(L.ausgang(S, t2), { menupilot: [{ ref: a.ref, date: '2027-01-12' }] }, 'eigene Einträge werden nie gemeldet');
  L.gemeldet(S, [a.ref], t2); assert.deepEqual(L.ausgang(S, t2 + M), {}); assert.ok(L.ausgang(S, t2 + L.NOCHMAL_MS).menupilot);
  L.eingang(S, 'menupilot', { as_of: iso(t2 + 5 * M), items: [] }, t2 + 5 * M); assert.deepEqual(L.ausgang(S, t2 + L.NOCHMAL_MS), {});
});
test('Rückgängig: vorher vollständig, nach der Meldung als eigener Eintrag', () => {
  const S = L.leer(), a = w('Reis'); L.eingang(S, 'menupilot', { as_of: iso(T), items: [a] }, T); L.kaufen(S, [a.ref], T + 1); L.zurueck(S, [a.ref], T + 2);
  assert.equal(L.offen(S)[0].id, a.ref); assert.deepEqual(L.ausgang(S, T + 9 * M), {});
  L.kaufen(S, [a.ref], T + 3); L.gemeldet(S, [a.ref], T + 9 * M); L.zurueck(S, [a.ref], T + 10 * M); assert.equal(L.offen(S)[0].q, 'eigen');
});
test('Ungültiges wird abgelehnt und ändert nichts', () => {
  const S = L.leer(), v = L.stabil(S), ok = [w('Reis')];
  for (const [app, p] of [['fremd', { as_of: iso(T), items: ok }], ['constructor', { as_of: iso(T), items: ok }], ['menupilot', null], ['menupilot', { as_of: 'gestern', items: ok }], ['menupilot', { as_of: iso(T + 60 * M), items: ok }], ['menupilot', { as_of: iso(T), items: [{ ref: 'x', name: 'A' }] }], ['menupilot', { as_of: iso(T), items: [w('A', { cat: 'constructor' })] }], ['menupilot', { as_of: iso(T), items: [w('A', { est_minor: 1.5 })] }], ['menupilot', { as_of: iso(T), items: Array(201).fill(w('A')) }]]) assert.equal(L.eingang(S, app, p, T).ok, false);
  assert.equal(L.stabil(S), v);
});
test('Eine App kann Einträge einer anderen App nicht überschreiben', () => {
  const S = L.leer(), a = w('Reis'); L.eingang(S, 'menupilot', { as_of: iso(T), items: [a] }, T); L.eingang(S, 'arbeitsplaner', { as_of: iso(T), items: [{ ...a, name: 'Gift' }] }, T); assert.equal(L.offen(S)[0].n, 'Reis');
});
test('Handy und PC: Reihenfolge egal, nichts geht verloren (300 Zufallsläufe)', () => {
  let z = 7; const r = n => (z = (z * 48271) % 2147483647) % n;
  for (let k = 0; k < 300; k++) { const A = L.leer(); for (const n of ['Milch', 'Seife', 'Hemd']) L.dazu(A, n, '', T); const D = [clone(A), clone(A), clone(A)]; let t = T;
    for (let j = 0; j < 12; j++) { const S = D[r(3)], o = L.offen(S); t += r(3); [() => L.dazu(S, 'Neu' + r(5), String(r(9)), t), () => o.length && L.kaufen(S, [o[r(o.length)].id], t), () => o.length && L.weg(S, [o[r(o.length)].id], t)][r(3)](); }
    const [a, b, c] = D, z1 = L.stabil(L.zusammen(L.zusammen(a, b, t), c, t)); assert.equal(z1, L.stabil(L.zusammen(c, L.zusammen(b, a, t), t))); assert.equal(z1, L.stabil(L.zusammen(JSON.parse(z1), a, t)));
    const ids = new Set(D.flatMap(S => Object.keys(S.items))); assert.equal(Object.keys(JSON.parse(z1).items).length, ids.size); }
});
test('Wieder nötig: nach üblichem Abstand', () => {
  const S = L.leer(); for (const d of [0, 7, 14]) { L.dazu(S, 'Milch', '', T + d * 864e5); L.kaufen(S, L.offen(S).map(i => i.id), T + d * 864e5); }
  assert.equal(L.faellig(S, T + 16 * 864e5).length, 0); assert.equal(L.faellig(S, T + 21 * 864e5)[0].n, 'Milch');
});
test('Bedenkzeit: Grösseres wartet, Verbrauch, Wiederkauf und andere Apps nicht', () => {
  const S = L.leer(), D = 864e5; for (const [n, x] of [['Jacke', true], ['Kopfhörer', true], ['Stuhl', true], ['Batterien', false], ['Milch', false], ['WC-Papier', false]]) assert.equal(L.mussWarten(S, n), x, n);
  for (const d of [0, 90]) { L.dazu(S, 'Socken', '', T + d * D); L.kaufen(S, L.offen(S).map(i => i.id), T + d * D); } assert.equal(L.mussWarten(S, 'Socken'), false);
  L.eingang(S, 'privatplaner', { as_of: iso(T), items: [w('Lampe', { cat: 'mo' })] }, T); assert.equal(L.gruppen(S)[0].w, false);
  S.set.bremse = { w: { an: false }, t: T }; assert.equal(L.mussWarten(S, 'Jacke'), false);
});
test('Überlegen: Frage erst nach Ablauf; Nein, Ja und Rückgängig', () => {
  const S = L.leer(), D = 864e5, { id } = L.ueberlegen(S, 'Jacke', '', T, { est: 14900 }); assert.equal(L.entscheiden(S, T + 6.9 * D).length, 0); assert.equal(L.entscheiden(S, T + 7 * D).length, 1);
  assert.ok(!L.alsText(S).includes('Jacke')); L.lassen(S, [id], T + 7 * D); assert.deepEqual(L.bilanz(S, '2027-01').gelassen, { n: 1, chf: 14900 }); assert.equal(L.bilanz(S, '2027-02').gelassen.n, 0);
  L.zurueck(S, [id], T + 7 * D + 1); assert.equal(L.bilanz(S, '2027-01').gelassen.n, 0); assert.equal(L.entscheiden(S, T + 7 * D + 1).length, 1); L.aufListe(S, [id], T + 7 * D + 2); assert.equal(L.gruppen(S)[0].w, false);
});
test('Spontankauf wird gezählt, Rückgängig zählt nicht; Beträge in Rappen', () => {
  const S = L.leer(), id = L.spontan(S, 'Schokolade', '', 350, T); assert.deepEqual(L.bilanz(S, '2027-01').spontan, { n: 1, chf: 350 }); assert.deepEqual(L.ausgang(S, T + 9 * M), {});
  L.zurueck(S, [id], T + 1); assert.equal(L.bilanz(S, '2027-01').spontan.n, 0);
  for (const [s, r] of [['12', 1200], ['12.5', 1250], ['1’249,90', 124990], ['', undefined], ['x', undefined], ['0.05', 5]]) assert.equal(L.rappen(s), r, s);
});
test('Katalog: gross, eindeutig, vollständig', () => {
  const { ABT, ARTIKEL, SYNONYME } = require('../web/js/01-katalog.js'), namen = ARTIKEL.map(a => a.n.toLowerCase());
  assert.ok(ARTIKEL.length > 1000); assert.equal(new Set(namen).size, namen.length);
  for (const a of ARTIKEL) assert.ok(ABT[a.c] && a.g && a.e && a.n && a.n.length <= 40, JSON.stringify(a));
  for (const c of Object.keys(ABT)) assert.ok(ARTIKEL.some(a => a.c === c), c);
  for (const [w, n] of Object.entries(SYNONYME)) { assert.ok(namen.includes(n.toLowerCase()), n); assert.ok(!namen.includes(w.toLowerCase()), w); }
});
