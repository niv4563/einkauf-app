'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), L = require('../web/js/02-logik.js'), A = require('../web/js/02b-aktionen.js'), H = require('../web/js/02c-helfer.js');
const T = Date.parse('2027-01-11T09:00:00Z'), D = 864e5;   // Montag
test('Budget: Rest auf verbleibende Einkaufstage, anteiliger erster Monat', () => {
  const S = L.leer(); assert.equal(H.budget(S, T), null); H.budgetSetzen(S, 62000, T); let b = H.budget(S, T); assert.equal(b.gesamt, 42000, '21 von 31 Tagen'); assert.equal(b.tage, 6, '11., 14., 18., 21., 25., 28.'); assert.equal(b.pro, 7000);
  H.kasse(S, 10000, 'Coop', false, T); b = H.budget(S, T); assert.deepEqual([b.rest, b.tage, b.pro], [32000, 5, 6400]); const id = H.kasse(S, 90000, 'Möbel', true, T); assert.equal(H.budget(S, T).rest, 32000, 'zählt nicht zum Budget'); H.kasseWeg(S, id, T + 1);
  H.kasse(S, 50000, 'Coop', false, T + D); b = H.budget(S, T + D); assert.equal(b.rest, -18000); assert.equal(b.pro, 0); assert.equal(H.budget(S, T + 25 * D).gesamt, 62000, 'nächster Monat voll');
  H.budgetSetzen(S, 0, T); assert.equal(H.budget(S, T), null);
});
test('Budget am Monatsende ohne Einkaufstag', () => { const S = L.leer(); H.budgetSetzen(S, 31000, Date.parse('2027-01-01T09:00:00Z')); const b = H.budget(S, Date.parse('2027-01-30T09:00:00Z')); assert.equal(b.tage, 1); assert.equal(b.pro, 31000); });
test('Gelüste: zwei Plätze pro Woche, zählen nicht als Spontankauf', () => {
  const S = L.leer(); const a = H.geluestPlanen(S, 'Schokolade', '', T); H.geluestPlanen(S, 'Chips', '', T, true); assert.equal(H.geluest(S, T).frei, 0); assert.equal(H.geluestPlanen(S, 'Glace', '', T), null); assert.equal(L.bilanz(S, '2027-01').spontan.n, 0);
  L.weg(S, [a], T + 1); assert.equal(H.geluest(S, T).frei, 1, 'gestrichen = wieder frei'); assert.equal(H.geluest(S, T + 7 * D).frei, 2, 'neue Woche'); assert.equal(H.geluest(S, T + 6 * D).frei, 1, 'Sonntag gleiche Woche');
});
test('Vorräte: genug = 14 Tage Ruhe, nie, eigene, auf der Liste, MenuPilot', () => {
  const S = L.leer(), n = (t = T) => H.vorraete(S, t).map(v => v.n); assert.ok(n().includes('Reis') && n().includes('WC-Papier')); H.vorratGenug(S, 'Reis', T); assert.ok(!n().includes('Reis')); assert.ok(n(T + 14 * D).includes('Reis')); H.vorratNie(S, 'Kaffee', T); assert.ok(!n(T + 99 * D).includes('Kaffee'));
  L.dazu(S, 'Seife', '', T); assert.ok(!n().includes('Seife')); H.vorratNeu(S, 'Tamarinde', T); assert.ok(n().includes('Tamarinde')); S.src.menupilot = { as_of: 'x', t: T }; assert.ok(!n().includes('Salz') && n().includes('WC-Papier') && n().includes('Tamarinde'));
});
test('Vorratskarte am Einkaufstag und am Vortag, einmal', () => { const S = L.leer(); assert.equal(H.vorratFaellig(S, T), true); H.vorratErledigt(S, T); assert.equal(H.vorratFaellig(S, T), false); assert.equal(H.vorratFaellig(S, T + D), false, 'Dienstag'); assert.equal(H.vorratFaellig(S, T + 2 * D), true, 'Mittwoch vor Donnerstag'); H.vorratErledigt(S, T + 2 * D); assert.equal(H.vorratFaellig(S, T + 3 * D), false); assert.equal(H.vorratFaellig(S, T + 6 * D), true); });
test('Auf Vorrat nur Haltbares, regelmässig gekauft, ab 25 %', () => {
  const S = L.leer(), o = (n, p, r) => ({ n, m: '', p, r, von: '2027-01-07', bis: '2027-01-13' }); for (const n of ['Waschmittel', 'Milch', 'Reis']) for (const d of [-60, -20]) { L.dazu(S, n, '', T + d * D); L.kaufen(S, L.offen(S).map(i => i.id), T + d * D); } L.dazu(S, 'Kaffee', '', T - D); L.kaufen(S, L.offen(S).map(i => i.id), T - D);
  A.aktSpeichern(S, 'Coop', [o('Waschmittel', 1000, 2000), o('Milch', 100, 200), o('Reis', 180, 200), o('Kaffee', 500, 1000)], T); assert.deepEqual(H.vorratAktionen(S, T).map(x => x.r.n), ['Waschmittel']); H.vorratNein(S, 'Waschmittel', '2027-01-13', T); assert.equal(H.vorratAktionen(S, T).length, 0);
});
test('Auslöser: Muster erst ab drei, fremde Gründe ignoriert', () => { const S = L.leer(), I = [1, 2, 3].map(i => L.spontan(S, 'X' + i, '', 100, T)); H.grundSetzen(S, I.slice(0, 2), 'hunger', T); H.grundSetzen(S, [I[2]], 'constructor', T); assert.equal(H.muster(S, T), null); H.grundSetzen(S, [I[2]], 'lust', T); assert.deepEqual(H.muster(S, T), { g: 'hunger', a: 2, n: 3 }); });
test('Abgleich behält Tabellen, die diese Version nicht kennt', () => { const S = L.leer(); S.zukunft = { a: { t: 1, v: 'x' } }; assert.equal(L.zusammen(L.leer(), S, T).zukunft.a.v, 'x'); assert.equal(L.zusammen(S, L.leer(), T).zukunft.a.v, 'x'); });
