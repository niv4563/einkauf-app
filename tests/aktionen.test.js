'use strict';
const test = require('node:test'), assert = require('node:assert/strict'), L = require('../web/js/02-logik.js'), A = require('../web/js/02b-aktionen.js');
const T = Date.parse('2026-12-26T14:00:00Z'), iso = ms => new Date(ms).toISOString();   // Samstag; Texte sind erfunden, nur der Aufbau entspricht den Seiten
const EINS = `Angebote bis Donnerstag, 31.12.\nFrüchte & Gemüse\n25% günstiger\n25%\n,\n4 Franken 45,\n4.45\nstatt 5.95\n5 Franken 95,\nMuster\nHeidelbeeren\n,\n250 Gramm\n250g\n,\nAb 2 Stück\nAb 2 Stück\n15% günstiger\n15%\n,\nEin Franken 28,\n1.28\nstatt 1.50\nEin Franken 50,\nMuster\nMango\n,\n1Stück\n1 Stück\n,\nHit\nHit\n,\n4 Franken 95,\n4.95\nTestsalat\n,\n400g\n,\n1.24/100g\nFleisch & Fisch\n63 weitere Produkte ansehen`;
const ZWEI = `Wochenend-Knaller\n24.12.–27.12.2026\n49%\n2.99\nstatt 5.90*\nTest Rindshuft\nam Stück, ca. 800 g, per 100 g\n* Konkurrenzvergleich\nWochenaktionen\n24.12.–30.12.2026\n34%\n–.99\nstatt 1.50\nEisbergsalat\nSpanien, per Stück\n20%\n1.75\nstatt 2.20\nKarotten\n1 kg\nSPECIAL\n5.90\nTest Schinken\ngeschnitten, 2 x 100 g\n44%\n33.–\nstatt 59.70\nFlasche: 5.50 statt 9.95\nTestwein\n2024\n(1181)\nWeitere Produkte anzeigen`;
test('Seitenaufbau 1: Preis, statt, Name, Menge, ab 2 Stück, Datum', () => {
  assert.deepEqual(A.aktLesen(EINS, T), [{ n: 'Muster Heidelbeeren', m: '250 Gramm', p: 445, r: 595, von: '2026-12-26', bis: '2026-12-31' }, { n: 'Muster Mango', m: '1Stück', p: 128, r: 150, von: '2026-12-26', bis: '2026-12-31', ab: 2 }, { n: 'Testsalat', m: '400g', p: 495, von: '2026-12-26', bis: '2026-12-31' }]);
});
test('Seitenaufbau 2: Strichpreise, zwei Laufzeiten, Wein ohne Menge', () => {
  const R = A.aktLesen(ZWEI, T); assert.deepEqual(R.map(o => [o.n, o.p, o.r, o.bis]), [['Test Rindshuft', 299, 590, '2026-12-27'], ['Eisbergsalat', 99, 150, '2026-12-30'], ['Karotten', 175, 220, '2026-12-30'], ['Test Schinken', 590, undefined, '2026-12-30'], ['Testwein', 3300, 5970, '2026-12-30']]);
});
test('Jahreswechsel, fehlendes Datum und Text ohne Aktionen', () => {
  assert.equal(A.aktLesen('28.12.–06.01.2027\n1.–\nstatt 2.–\nX Reis\n1 kg', T)[0].bis, '2027-01-06'); assert.equal(A.aktLesen('1.–\nstatt 2.–\nX Reis\n1 kg', T)[0].bis, '2026-12-30');
  for (const x of ['', 'Hallo\nWelt', '3.50', null]) assert.deepEqual(A.aktLesen(x, T), []);
});
test('Zuordnung: ganze Wörter und gleiche Sachen, keine falschen Treffer', () => {
  for (const [n, o, x] of [['Rüebli', 'IP-SUISSE Karotten', true], ['Milch', 'Bio Vollmilch', true], ['Milch', 'Milchschokolade', false], ['Milch', 'Kokosmilch', false], ['Reis', 'Reiswaffeln', false], ['Reis', 'Uncle Basmatireis', true], ['Äpfel', 'Apfel Gala', true], ['Äpfel', 'Apfelsaft', false], ['WC-Papier', 'Hakle Toilettenpapier', true], ['Käse', 'Käsekuchen', false], ['Kartoffeln', 'Kartoffeln Raclette', true], ['Tomaten', 'Tomatensauce', false], ['Seife', 'Seife', true]]) assert.equal(A.passt(n, o), x, `${n} / ${o}`);
});
const o = (n, p, r, von, bis) => ({ n, m: '', p, r, von, bis });
test('Zwei Einkaufstage: Montag und Donnerstag', () => { assert.deepEqual(A.touren(L.leer(), T), ['2026-12-28', '2026-12-31']); });
test('Plan: spätere Aktion verschiebt, aber nie über das Datum hinaus', () => {
  const S = L.leer(); for (const n of ['Kaffee', 'Seife']) L.dazu(S, n, '', T); L.eingang(S, 'menupilot', { as_of: iso(T), items: [{ ref: crypto.randomUUID(), name: 'Reis', due: '2026-12-28' }] }, T);
  A.aktSpeichern(S, 'Coop', [o('Kaffee', 500, 800, '2026-12-31', '2027-01-06'), o('Reis', 100, 300, '2026-12-31', '2027-01-06')], T); const P = A.einkaufsplan(S, T);
  assert.deepEqual(P.touren.map(t => t.L.map(x => x.g.n).sort()), [['Reis', 'Seife'], ['Kaffee']]); assert.equal(P.touren[1].sp, 300); assert.equal(P.touren[0].sp, 0);
});
test('Zweiter Laden nur, wenn es sich lohnt', () => {
  const S = L.leer(); L.dazu(S, 'Kaffee', '', T); L.dazu(S, 'Reis', '', T); A.aktSpeichern(S, 'Denner', [o('Kaffee', 500, 800, '2026-12-24', '2026-12-30')], T);
  assert.deepEqual(A.einkaufsplan(S, T).laeden, ['Coop']); assert.equal(A.einkaufsplan(S, T).touren[0].sp, 0); A.aktSpeichern(S, 'Denner', [o('Kaffee', 500, 800, '2026-12-24', '2026-12-30'), o('Reis', 200, 400, '2026-12-24', '2026-12-30')], T);
  const P = A.einkaufsplan(S, T); assert.deepEqual(P.laeden, ['Coop', 'Denner']); assert.equal(P.touren[0].sp, 500);
  A.aktSpeichern(S, 'Coop', [o('Kaffee', 500, 800, '2026-12-24', '2026-12-30')], T); assert.deepEqual(A.einkaufsplan(S, T).laeden, ['Coop'], 'gleiche Ersparnis im Hauptladen zählt nicht doppelt');
});
test('Abgelaufenes zählt nicht; Überlegen und Später sind nicht im Plan', () => {
  const S = L.leer(); L.dazu(S, 'Reis', '', T); L.ueberlegen(S, 'Jacke', '', T); L.dazu(S, 'Lampe', '', T, { w: true }); A.aktSpeichern(S, 'Coop', [o('Reis', 100, 300, '2026-12-17', '2026-12-25')], T); const P = A.einkaufsplan(S, T); assert.equal(P.touren.flatMap(t => t.L).length, 1); assert.equal(P.touren[0].sp, 0);
});
