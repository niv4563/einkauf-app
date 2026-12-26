/* Einkauf – Oberfläche */
const $ = id => document.getElementById(id), esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const UI = { ber: 'alle', laden: lies('einkauf-laden') === true, auf: new Set(), tour: null };
const chf = r => 'CHF ' + (r / 100).toLocaleString('de-CH', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const WT = ['So', 'Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa'], datum = d => { const [y, m, t] = d.split('-').map(Number); return `${WT[new Date(y, m - 1, t).getDay()]} ${t}.${m}.`; };
const quelle = q => QUELLEN[q]?.n || '';
const aktText = o => `${o.laden}: ${o.n}${o.m ? ', ' + o.m : ''}, ${chf(o.p)}${o.r ? ' statt ' + (o.r / 100).toFixed(2) : ''}${o.ab ? `, ab ${o.ab} Stück` : ''}`;
const zusatz = g => [g.s, g.due && 'bis ' + datum(g.due), g.q.map(quelle).join(', ')].filter(Boolean).map(esc);
const bild = g => g.p ? `<img src="${esc(g.p)}" alt="">` : `<em>${esc(g.e)}</em>`;
const kachel = g => `<div class="tk abt" style="${farbe(g.c)}"><button class="k auf" data-a="kauf" data-ids="${g.ids.map(esc).join(' ')}" aria-label="${esc(g.n)} gekauft">${UI.akt.has(g.ids[0]) ? '<i class="ak">Aktion</i>' : ''}${bild(g)}<span lang="de">${esc(g.n)}</span><small>${[g.s, g.q.map(quelle).join(', ')].filter(Boolean).map(esc).join('<br>')}</small></button><button class="det" data-a="det" data-ids="${g.ids.map(esc).join(' ')}" aria-label="Angaben zu ${esc(g.n)}">…</button></div>`;
const tageBis = t => Math.max(1, Math.ceil((t - Date.now()) / TAG));
const reihe = g => `<div class="z"><button class="ok" data-a="kauf" data-ids="${g.ids.map(esc).join(' ')}">${bild(g).replace('<img', '<img width="40" height="40" style="border-radius:8px;object-fit:cover"')}<span><b>${esc(g.n)}</b><small>${zusatz(g).join(' · ')}</small>${UI.akt.has(g.ids[0]) ? `<small class="ap">${esc(aktText(UI.akt.get(g.ids[0])))}</small>` : ''}</span></button><button class="det" data-a="det" data-ids="${g.ids.map(esc).join(' ')}" aria-label="Angaben zu ${esc(g.n)}">…</button></div>`;
const wahl = (a, spec = '') => `<button class="k" data-a="dazu" data-n="${esc(a.n)}" data-s="${esc(spec)}"><em>${esc(a.e)}</em><span lang="de">${esc(a.n)}</span>${spec ? `<small>${esc(spec)}</small>` : ''}</button>`;
const farbe = c => `--h:${ABT[c][2]}`;

function zeichne() {
  if (typeof ABT === 'undefined' || !$('liste')) return;
  const G = gruppen(S), jetzt = G.filter(g => !g.w), z = {}; for (const g of jetzt) z[ABT[g.c][0]] = (z[ABT[g.c][0]] || 0) + 1;
  const plan = einkaufsplan(S), P = plan.touren.flatMap(t => t.L); UI.akt = new Map(P.filter(x => x.o).map(x => [x.g.ids[0], x.o])); if (UI.tour && !plan.touren.some(t => t.d === UI.tour)) UI.tour = null;
  const inTour = UI.tour && new Set(plan.touren.find(t => t.d === UI.tour).L.map(x => x.g.ids[0]));
  const im = c => UI.ber === 'alle' || ABT[c][0] === UI.ber, L = jetzt.filter(g => im(g.c) && (!inTour || inTour.has(g.ids[0]))), sp = G.filter(g => g.w && !g.bis && im(g.c)), jetztMs = Date.now(), frage = entscheiden(S, jetztMs), ue = G.filter(g => g.bis > jetztMs && im(g.c)), est = L.filter(g => g.est != null);
  $('stand').textContent = !L.length ? '' : `${L.length} offen`;
  $('ansicht').setAttribute('aria-pressed', UI.laden);
  $('filter').innerHTML = [['alle', 'Alles'], ...BEREICHE].map(([k, n]) => `<button data-a="ber" data-k="${k}" aria-pressed="${UI.ber === k}">${n}<b>${k === 'alle' ? jetzt.length || '' : z[k] || ''}</b></button>`).join('');
  // Gruppiert nach Abteilung in der Reihenfolge, wie du durch den Laden gehst (Mehr › Reihenfolge der Abteilungen)
  const block = T => reihenfolge(S).map(c => [c, T.filter(g => g.c === c)]).filter(([, A]) => A.length).map(([c, A]) => `<div class="abt gr" style="${farbe(c)}"><h2><i></i>${ABT[c][1]}<small>${A.length}</small></h2><div class="${UI.laden ? 'zeilen' : 'kacheln'}">${A.map(UI.laden ? reihe : kachel).join('')}</div></div>`).join('');
  const bsp = TEST && offen(S).some(i => i.q !== 'eigen');
  $('liste').innerHTML = (bsp ? '<div class="hinweis"><span>Erfundene Beispiel-Einkäufe aus drei Apps, damit du siehst, wie alles zusammenkommt.</span><button class="still" data-a="bspweg">Beispiele entfernen</button></div>' : '')
    + (!UI.laden ? frage.map(g => `<div class="frage"><div>${bild(g)}<p><b>${esc(g.n)}: brauchst du es noch?</b><br>${[g.s && esc(g.s), g.est != null && 'ca. ' + chf(g.est), 'überlegt seit ' + datum(tagIso(g.a))].filter(Boolean).join(', ')}</p></div><div class="kns"><button class="haupt" data-a="lassen" data-ids="${g.ids.join(' ')}">Nein, lassen</button><button class="still" data-a="doch" data-ids="${g.ids.join(' ')}">Ja, auf die Liste</button><button class="still" data-a="noch" data-ids="${g.ids.join(' ')}">Noch warten</button></div></div>`).join('') : '')
    + planHtml(plan)
    + (L.length ? block(L) + (est.length ? `<p class="leise" style="margin-top:14px">Geplante Kosten für ${est.length} Artikel: ca. ${chf(est.reduce((s, g) => s + g.est, 0))}</p>` : '') : `<div class="leer"><h2>Hier ist alles eingekauft</h2><p class="leise">Tippe oben ein, was du brauchst, oder wähle einen Artikel aus. Einkäufe aus deinen anderen Apps erscheinen von selbst, sobald LifePilot verbunden ist.</p></div>`)
    + (sp.length ? `<h2>Für später</h2>${block(sp)}` : '')
    + (ue.length && !UI.laden ? `<h2>Überlegen</h2><div class="kacheln">${ue.map(g => `<button class="k" data-a="det" data-ids="${g.ids.join(' ')}">${bild(g)}<span lang="de">${esc(g.n)}</span><small>noch ${tageBis(g.bis)} ${tageBis(g.bis) === 1 ? 'Tag' : 'Tage'}</small></button>`).join('')}</div>` : '') + bilanzHtml();
  $('katalog').hidden = UI.laden; if (!UI.laden) katalog(im);
  suche();
}
function planHtml(plan) {
  if (plan.touren.length < 1 || !plan.touren.some(t => t.L.length)) return '';
  return `<div class="plan">${plan.touren.map((t, i) => { const A = t.L.filter(x => x.o).length, W = [...new Set(t.L.map(x => x.laden))];
    return `<button data-a="tour" data-d="${t.d}" aria-pressed="${UI.tour === t.d}"><b>${t.d === tagIso(Date.now()) ? 'Heute' : datum(t.d)}</b><span>${t.L.length ? `${t.L.length} Artikel${A ? `, ${A} in Aktion` : ''}` : 'nichts geplant'}</span><small>${t.L.length ? W.map(esc).join(' und ') : ''}${t.sp ? ` · ${chf(t.sp)} gespart` : ''}</small></button>`; }).join('')}</div>`;
}
function bilanzHtml() {
  const b = bilanz(S, tagIso(Date.now()).slice(0, 7)); if (!b.gelassen.n && !b.spontan.n) return '';
  const t = (x, n) => `<div><b>${x.n}</b> ${n}${x.chf ? `<br>${chf(x.chf)}` : ''}</div>`;
  return `<h2>Dieser Monat</h2><div class="bil">${t(b.gelassen, 'nach Bedenkzeit gelassen')}${t(b.spontan, b.spontan.n === 1 ? 'Spontankauf' : 'Spontankäufe')}</div>`;
}
function katalog(im) {
  const da = new Set(offen(S).filter(i => !i.w || i.bis).map(i => norm(i.n))), frei = a => im(a.c) && !da.has(norm(a.n)), f = faellig(S).filter(frei);
  const letzte = Object.values(S.recent).filter(r => !r.x && frei(r) && !f.some(x => x.n === r.n)).sort((a, b) => b.t - a.t).slice(0, 12);
  const eigene = Object.values(S.recent).filter(r => !r.x && !ARTIKEL.some(a => norm(a.n) === norm(r.n)));
  $('katalog').innerHTML = (f.length ? `<h2>Wieder nötig?</h2><div class="kacheln">${f.map(a => wahl(a)).join('')}</div>` : '') + (letzte.length ? `<h2>Zuletzt gekauft</h2><div class="kacheln">${letzte.map(a => wahl(a)).join('')}</div>` : '')
    + `<h2>Artikel</h2>` + reihenfolge(S).filter(im).map((c, i) => { const A = [...ARTIKEL, ...eigene].filter(a => a.c === c && frei(a)); return A.length ? `<details class="abt" data-c="${c}" style="${farbe(c)}" ${UI.auf.has(c) ? 'open' : ''}><summary><i></i>${ABT[c][1]}</summary><div class="kacheln">${UI.auf.has(c) ? A.map(a => wahl(a)).join('') : ''}</div></details>` : ''; }).join('');
}
document.addEventListener('toggle', e => { const c = e.target.dataset?.c; if (!c || e.target.open === UI.auf.has(c)) return; e.target.open ? UI.auf.add(c) : UI.auf.delete(c); if (e.target.open) katalog(c => UI.ber === 'alle' || ABT[c][0] === UI.ber); }, true);
function suche() {
  const roh = $('suche').value, box = $('treffer'); if (!roh.trim()) { box.hidden = true; return; }
  const { n, s } = zerlegen(roh), q = norm(n), alle = new Map([...ARTIKEL, ...Object.values(S.recent).filter(r => !r.x)].map(a => [norm(a.n), a]));
  const T = [...alle.entries()].filter(([k]) => k.includes(q)).sort((a, b) => b[0].startsWith(q) - a[0].startsWith(q) || a[0].length - b[0].length).slice(0, 11).map(x => x[1]);
  box.hidden = false; box.innerHTML = `<div class="kacheln">${T.map(a => wahl(a, s)).join('')}${alle.has(q) || !q ? '' : wahl({ ...einordnen(S, n) }, s)}</div>`;
  const h = tagIso(Date.now()), O = q.length < 3 ? [] : alleAktionen(S, h).filter(o => norm(o.n).includes(q)).sort((a, b) => rabatt(b) - rabatt(a)).slice(0, 8);
  if (O.length) box.innerHTML += `<h2>In Aktion</h2>${O.map(aktZeile).join('')}`;
}
const aktZeile = o => `<div class="ord"><span>${esc(aktText(o))}<br><small class="leise">${o.von > tagIso(Date.now()) ? 'ab ' + datum(o.von) + ' ' : ''}bis ${datum(o.bis)}</small></span>${rabatt(o) ? `<b>−${rabatt(o)} %</b>` : ''}</div>`;
let toastT; function toast(txt, ids, akt = 'undo', wort = 'Rückgängig') { const t = $('toast'); t.hidden = false; t.innerHTML = `<span>${esc(txt)}</span>${ids ? `<button data-a="${akt}" data-ids="${ids.map(esc).join(' ')}">${wort}</button>` : ''}`; if (!ids) t.style.paddingRight = '18px'; else t.style.paddingRight = ''; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ids ? 7000 : 4500); }
function setze(n, s, direkt) {
  const e = einordnen(S, n); if (!e.n) return; const da = offen(S).find(i => i.q === 'eigen' && norm(i.n) === norm(e.n));
  if (da?.bis) { $('suche').value = ''; zeichne(); toast(`${da.n} steht schon bei «Überlegen».`, [da.id], 'doch', 'Brauche ich jetzt'); return; }
  if (!direkt && !da && bremse(S).an && UI.laden && !offen(S).some(i => !i.w && norm(i.n) === norm(e.n))) { UI.neu = { n: e.n, s }; ladenFrage(e); return; }
  if (!direkt && !da && mussWarten(S, n)) { const r = ueberlegen(S, n, s); $('suche').value = ''; sichern(); toast(`${e.n}: ${bremse(S).tage} ${bremse(S).tage === 1 ? 'Tag' : 'Tage'} überlegen`, [r.id], 'doch', 'Brauche ich jetzt'); return; }
  const r = dazu(S, n, s); if (!r) return; $('suche').value = ''; sichern(); if (!r.neu) toast(`${S.items[r.id].n} steht schon auf der Liste.`); }

/* ---------- Dialoge ---------- */
function ladenFrage(e) { auf(`${esc(e.e)} ${esc(e.n)}`, `<p>Das steht nicht auf deiner Liste.</p><div class="stapel"><button class="haupt" data-a="lspaeter">Heute nicht, zuerst überlegen</button><button class="still" data-a="lvergessen">Vergessen, ich brauche es</button><button class="still" data-a="lspontan">Spontan kaufen</button></div><label class="feld" style="margin-top:18px">Preis ungefähr in CHF, freiwillig<input id="lpreis" inputmode="decimal" autocomplete="off"></label>`); }
function neuFertig(txt, ids) { $('suche').value = ''; $('dlg').close(); sichern(); toast(txt, ids); }
const auf = (titel, html) => { $('dlg').innerHTML = `<div class="dk"><h2>${titel}</h2><button class="still" data-a="zu">Schliessen</button></div>${html}`; if (!$('dlg').open) $('dlg').showModal(); };
function detail(ids) {
  const L = ids.map(i => S.items[i]).filter(i => i?.o === 'o'); if (!L.length) return; const h = L.find(i => i.q === 'eigen') || L[0];
  UI.det = { ids: L.map(i => i.id), id: h.id };
  const her = L.filter(i => i.q !== 'eigen').map(i => `${quelle(i.q)}: ${[i.s, i.st, i.due && 'bis ' + datum(i.due), i.est != null && 'ca. ' + chf(i.est)].filter(Boolean).join(', ') || i.n}`);
  auf(`${esc(h.e)} ${esc(h.n)}`, `${h.p ? `<img class="gross" src="${esc(h.p)}" alt="Foto">` : ''}${her.length ? `<p class="leise">${her.map(esc).join('<br>')}</p>` : ''}
  ${angebote(S, h.n, tagIso(Date.now())).slice(0, 5).map(aktZeile).join('')}
  <label class="feld">Name<input id="dn" maxlength="80" value="${esc(h.n)}"></label><label class="feld">Menge, Marke, Grösse<input id="ds" maxlength="160" value="${esc(h.s)}" placeholder="z. B. 2 Stück, Grösse M"></label>
  <label class="feld">Abteilung<select id="dc">${BEREICHE.map(([b, n]) => `<optgroup label="${n}">${Object.entries(ABT).filter(([, a]) => a[0] === b).map(([k, a]) => `<option value="${k}" ${k === h.c ? 'selected' : ''}>${a[1]}</option>`).join('')}</optgroup>`).join('')}</select></label>
  ${h.q === 'eigen' ? `<label class="feld">Preis ungefähr in CHF<input id="dp" inputmode="decimal" autocomplete="off" value="${h.est != null ? (h.est / 100).toFixed(2) : ''}"></label>` : ''}
  ${h.bis ? `<p>Überlegen bis ${datum(tagIso(h.bis))}</p><button class="still" style="margin-bottom:14px" data-a="doch" data-ids="${ids.map(esc).join(' ')}">Brauche ich jetzt, auf die Liste</button>` : `<label class="wahl"><input type="checkbox" id="dw" ${h.w ? 'checked' : ''}>Für später, noch nicht beim nächsten Einkauf</label>`}
  <div class="kns"><button class="haupt" data-a="dsave">Speichern</button><span class="still datei">${h.p ? 'Foto ersetzen' : 'Foto hinzufügen'}<input type="file" id="dfoto" accept="image/*" aria-label="Foto wählen"></span>${h.p ? '<button class="still" data-a="dfweg">Foto entfernen</button>' : ''}<button class="still rot" data-a="dweg">Nicht mehr nötig</button></div>`);
}
function mehr() {
  const c = nasCfg();
  auf('Mehr', `<details open><summary>Liste teilen und einfügen</summary><div class="inh"><button class="still" data-a="teilen">Liste als Text teilen</button><label class="feld" style="margin-top:14px">Mehrere Artikel einfügen, einer pro Zeile<textarea id="viele" rows="4" placeholder="2 l Milch&#10;WC-Papier&#10;Batterien (AA)"></textarea></label><button class="haupt" data-a="viele">Auf die Liste</button></div></details>
  <details><summary>Aktionen und Einkaufstage</summary><div class="inh"><p><b>Aktionen einlesen</b></p><p class="leise">Aktionsseite des Ladens öffnen, alles markieren, kopieren und hier einfügen. Am PC geht es am einfachsten. Neue Aktionen starten bei Coop, Migros und Denner am Donnerstag.</p>
  ${LAEDEN.map(([l, u]) => { const a = S.akt[l], n = a ? a.L.filter(o => o.bis >= tagIso(Date.now())).length : 0; return `<div class="ord"><span>${l}<br><small class="leise">${n ? `${n} gültige Aktionen, eingelesen ${datum(tagIso(a.t))}` : 'keine gültigen Aktionen'}</small></span><a class="still" style="display:inline-flex;align-items:center;color:inherit;text-decoration:none" href="${u}" target="_blank" rel="noopener">Seite öffnen</a></div>`; }).join('')}
  <label class="feld" style="margin-top:14px">Laden<select id="al">${LAEDEN.map(([l]) => `<option>${l}</option>`).join('')}</select></label><label class="feld">Kopierter Text<textarea id="at" rows="4"></textarea></label><button class="haupt" data-a="aktein">Aktionen übernehmen</button>
  <p style="margin-top:22px"><b>Einkaufstage</b></p><div class="kns">${[1, 2, 3, 4, 5, 6, 0].map(d => `<label class="wahl" style="margin:0 8px 0 0"><input type="checkbox" data-ptag="${d}" ${planSetz(S).tage.includes(d) ? 'checked' : ''}>${WT[d]}</label>`).join('')}</div>
  <label class="feld" style="margin-top:14px">Hauptladen<select id="pl">${LAEDEN.map(([l]) => `<option ${l === planSetz(S).laden ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label class="feld">Zweiter Laden erst ab dieser Ersparnis<select id="px">${[200, 500, 1000, 2000].map(r => `<option value="${r}" ${r === planSetz(S).extra ? 'selected' : ''}>${chf(r)}</option>`).join('')}</select></label></div></details>
  <details><summary>Weniger Spontankäufe</summary><div class="inh"><label class="wahl"><input type="checkbox" id="ban" ${bremse(S).an ? 'checked' : ''}>Bedenkzeit und Rückfrage im Laden</label><label class="feld">Bedenkzeit<select id="btage">${[1, 3, 7, 14, 30].map(n => `<option value="${n}" ${n === bremse(S).tage ? 'selected' : ''}>${n} ${n === 1 ? 'Tag' : 'Tage'}</option>`).join('')}</select></label><p><b>Gilt für</b></p>${BREMSE_ABT.map(c => `<label class="wahl"><input type="checkbox" data-babt="${c}" ${bremse(S).abt.includes(c) ? 'checked' : ''}>${ABT[c][1]}</label>`).join('')}<p class="leise">Verbrauchsmaterial wie Batterien, alles schon zweimal Gekaufte und Einkäufe aus deinen anderen Apps kommen immer direkt auf die Liste.</p></div></details>
  <details><summary>Reihenfolge der Abteilungen</summary><div class="inh"><p class="leise">So sortiert, wie du durch den Laden gehst.</p>${reihenfolge(S).map(k => `<div class="ord"><span>${ABT[k][1]}</span><button class="still" data-a="hoch" data-c="${k}" aria-label="${ABT[k][1]} nach oben">↑</button><button class="still" data-a="runter" data-c="${k}" aria-label="${ABT[k][1]} nach unten">↓</button></div>`).join('')}</div></details>
  <details><summary>LifePilot</summary><div class="inh" id="lpkarte">${typeof lpKarte === 'function' ? lpKarte() : ''}</div></details>
  <details><summary>Handy und PC gemeinsam</summary><div class="inh">${TEST ? '<p class="leise">In dieser Testversion bleiben die Einträge im Browser dieses Geräts.</p>' : c ? `<p>${NAS.fehler ? esc(NAS.fehler) : 'Verbunden mit ' + esc(c.h) + '.'}</p><div class="kns"><button class="haupt" data-a="nasein">Weiteres Gerät hinzufügen</button><button class="still" data-a="nasger">Geräte</button><button class="still rot" data-a="nasweg">Trennen</button></div><div id="nasout"></div>`
    : `<p class="leise">Beide Geräte zeigen dieselbe Liste. Die Daten liegen verschlüsselt auf deinem NAS.</p><label class="feld">Adresse<input id="nh" placeholder="einkauf.name.ts.net" autocomplete="off" value="${esc(nasVorschlag())}"></label><label class="feld">Code<input id="nc" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autocomplete="off"></label><div class="kns"><button class="haupt" data-a="nas1">Erstes Gerät verbinden</button><button class="still" data-a="nas2">Mit Code eines anderen Geräts</button></div><p id="nasout" class="rot"></p>`}</div></details>`);
}
async function foto(f) {
  const url = URL.createObjectURL(f), im = new Image(); try { await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = url; }); const k = Math.min(1, 360 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const i = S.items[UI.det.id]; S.items[i.id] = { ...i, p: c.toDataURL('image/jpeg', .72), t: Date.now() }; sichern(); detail(UI.det.ids); } catch (e) { toast('Dieses Foto kann nicht gelesen werden.'); } finally { URL.revokeObjectURL(url); }
}
async function teilen() { const t = alsText(S); try { if (navigator.share) return await navigator.share({ text: t }); } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(t); toast('Liste kopiert. Du kannst sie jetzt einfügen.'); } catch (e) { auf('Liste als Text', `<label class="feld">Zum Kopieren<textarea rows="12">${esc(t)}</textarea></label>`); } }
// Adresse vorschlagen: vom NAS geöffnet dessen Name, in der Handy-App «einkauf» im selben privaten Netz wie LifePilot
function nasVorschlag() { if (location.hostname.endsWith('.ts.net')) return location.hostname; const o = window.APP_BUILD?.lifepilot?.[0]; try { const h = new URL(o).hostname; return h.endsWith('.ts.net') ? 'einkauf.' + h.split('.').slice(1).join('.') : ''; } catch (e) { return ''; } }
let wach; async function wachhalten() { try { if (UI.laden && !document.hidden) wach = await navigator.wakeLock?.request('screen'); else { await wach?.release(); wach = null; } } catch (e) { } }

const bremsSetz = o => { S.set.bremse = { w: { ...bremse(S), ...o }, t: Date.now() }; sichern(); };
const planSp = o => { S.set.plan = { w: { ...planSetz(S), ...o }, t: Date.now() }; sichern(); };
const AKT = {
  tour(b) { UI.tour = UI.tour === b.dataset.d ? null : b.dataset.d; zeichne(); },
  aktein() { const l = $('al').value, L = aktLesen($('at').value); if (!L.length) return toast('Darin habe ich keine Aktionen gefunden. Hast du die ganze Seite kopiert?'); aktSpeichern(S, l, L); $('dlg').close(); sichern(); const h = tagIso(Date.now()), n = gruppen(S).filter(g => !g.w && angebote(S, g.n, h).some(o => o.laden === l)).length; toast(`${L.length} Aktionen von ${l} eingelesen, ${n} passen zu deiner Liste.`); },
  lassen(b, ids) { const n = S.items[ids[0]]?.n; lassen(S, ids); sichern(); toast(`${n} gelassen`, ids); }, doch(b, ids) { aufListe(S, ids); if ($('dlg').open) $('dlg').close(); $('toast').hidden = true; sichern(); }, noch(b, ids) { nochWarten(S, ids); sichern(); toast(`Ich frage in ${bremse(S).tage} Tagen wieder.`); },
  lspaeter() { const est = rappen($('lpreis').value), r = ueberlegen(S, UI.neu.n, UI.neu.s, Date.now(), est ? { est } : {}); neuFertig(`${S.items[r.id].n} steht bei «Überlegen».`); }, lvergessen() { const { n, s } = UI.neu; $('dlg').close(); setze(n, s, true); }, lspontan() { const id = spontan(S, UI.neu.n, UI.neu.s, rappen($('lpreis').value)); neuFertig(`${S.items[id].n} spontan gekauft`, [id]); },
  kauf(b, ids) { const n = S.items[ids[0]]?.n; kaufen(S, ids); sichern(); toast(`${n} gekauft`, ids); }, det: (b, ids) => detail(ids), undo(b, ids) { zurueck(S, ids); $('toast').hidden = true; sichern(); },
  dazu: b => setze(b.dataset.n, b.dataset.s), ber(b) { UI.ber = b.dataset.k; zeichne(); }, ansicht() { UI.laden = !UI.laden; try { localStorage.setItem('einkauf-laden', UI.laden); } catch (e) { } zeichne(); scrollTo(0, 0); wachhalten(); },
  mehr, zu: () => $('dlg').close(), teilen, viele() { const Z = $('viele').value.split('\n').map(zerlegen).filter(z => z.n); for (const z of Z) mussWarten(S, z.n) ? ueberlegen(S, z.n, z.s) : dazu(S, z.n, z.s); $('dlg').close(); sichern(); toast(`${Z.length} Artikel übernommen.`); },
  dsave() { const i = S.items[UI.det.id], n = saeubern($('dn').value, 80) || i.n, c = $('dc').value; S.items[i.id] = { ...i, n, s: saeubern($('ds').value, 160), c, e: norm(n) === norm(i.n) && c === i.c ? i.e : (finde(S, n)?.e || ABT[c][3]), u: 1, ...($('dp') ? { est: rappen($('dp').value) } : {}), t: Date.now() };
    if ($('dw')) for (const id of UI.det.ids) S.items[id] = { ...S.items[id], w: $('dw').checked || undefined, t: Date.now() }; $('dlg').close(); sichern(); },
  dweg() { S.items[UI.det.id].bis ? lassen(S, UI.det.ids) : weg(S, UI.det.ids); $('dlg').close(); sichern(); }, dfweg() { const i = S.items[UI.det.id]; S.items[i.id] = { ...i, p: undefined, t: Date.now() }; sichern(); detail(UI.det.ids); },
  hoch: b => schieb(b.dataset.c, -1), runter: b => schieb(b.dataset.c, 1), bspweg() { beispiel(true); for (const i of offen(S)) if (i.bsp) weg(S, [i.id]); if (S.akt.Coop?.L.some(o => o.n.startsWith('Beispiel'))) S.akt.Coop = { t: Date.now(), L: [] }; sichern(); },
  nas1: () => nasTun(() => nasErstes($('nh').value, $('nc').value)), nas2: () => nasTun(() => nasBeitreten($('nh').value, $('nc').value)),
  async nasein() { try { $('nasout').innerHTML = `<p style="margin-top:12px">Am anderen Gerät eingeben, 10 Minuten gültig:</p><pre style="font-size:18px">${await nasEinladen()}</pre>`; } catch (e) { $('nasout').textContent = e.message; } },
  async nasger() { try { const L = await nasFrage(nasCfg(), '/v1/geraete'); $('nasout').innerHTML = L.map(d => `<div class="ord"><span>${esc(d.name)}${d.ich ? ' (dieses Gerät)' : ''}</span>${d.ich ? '' : `<button class="still rot" style="width:auto;padding:0 14px" data-a="nassperr" data-id="${esc(d.id)}">Sperren</button>`}</div>`).join(''); } catch (e) { $('nasout').textContent = e.message; } },
  async nassperr(b) { try { await nasFrage(nasCfg(), '/v1/geraete/' + b.dataset.id, { m: 'DELETE' }); AKT.nasger(); } catch (e) { toast(e.message); } }, nasweg() { nasSetz(null); mehr(); toast('Getrennt. Die Liste bleibt auf diesem Gerät.'); },
};
async function nasTun(f) { $('nasout').textContent = 'Verbinde …'; try { await f(); mehr(); toast('Gerät verbunden.'); } catch (e) { $('nasout').textContent = e.message; } }
function schieb(c, d) { const o = reihenfolge(S), i = o.indexOf(c), j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; S.set.order = { w: o, t: Date.now() }; sichern(); const y = $('dlg').scrollTop; mehr(); const D = $('dlg').querySelectorAll('details'); D[0].open = false; D[3].open = true; $('dlg').scrollTop = y; $('dlg').querySelector(`[data-c="${c}"][data-a="${d < 0 ? 'hoch' : 'runter'}"]`)?.focus(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && Object.hasOwn(AKT, b.dataset.a)) AKT[b.dataset.a](b, (b.dataset.ids || '').split(' ').filter(Boolean)); });
document.addEventListener('change', e => { if (e.target.id === 'dfoto' && e.target.files[0]) foto(e.target.files[0]);
  if (e.target.dataset?.ptag) { const t = [...$('dlg').querySelectorAll('[data-ptag]:checked')].map(x => +x.dataset.ptag); if (t.length) planSp({ tage: t }); else e.target.checked = true; }
  if (e.target.id === 'pl') planSp({ laden: e.target.value }); if (e.target.id === 'px') planSp({ extra: +e.target.value });
  if (e.target.id === 'ban') bremsSetz({ an: e.target.checked }); if (e.target.id === 'btage') bremsSetz({ tage: +e.target.value });
  if (e.target.dataset?.babt) bremsSetz({ abt: BREMSE_ABT.filter(c => $('dlg').querySelector(`[data-babt=${c}]`).checked) }); });
$('suche').addEventListener('input', suche);
$('eingabe').addEventListener('submit', e => { e.preventDefault(); const { n, s } = zerlegen($('suche').value); if (n) setze(n, s); else $('suche').focus(); });
document.addEventListener('visibilitychange', wachhalten);

/** Nur Testversion: erfundene Listen durch denselben Eingang, den LifePilot benutzt. */
function beispiel(weg) {
  const t = Date.now(), as_of = new Date(t).toISOString(), morgen = tagIso(t + 2 * TAG), I = (name, spec, cat, est_minor) => ({ ref: neueId(), name, spec, cat, ...(est_minor ? { est_minor, due: morgen } : {}) });
  const L = weg ? { menupilot: [], privatplaner: [], arbeitsplaner: [] } : { menupilot: [I('Kokosmilch', '2 × 4 dl', 'as', 390), I('Poulet', '1 × 400 g', 'ff', 895), I('Rüebli', '1 kg', 'fg', 240), I('Joghurt', '4 × 180 g', 'mk', 320), I('Reis', '1 kg', 'vk', 280)], privatplaner: [I('WC-Papier', '1 Pack', 'hh'), I('Waschmittel', '', 'hh'), I('Batterien', '4 × AA', 'el')], arbeitsplaner: [I('Notizheft', 'A5 kariert', 'bu')] };
  for (const [a, items] of Object.entries(L)) eingang(S, a, { as_of, items }, t);
}
if (TEST && !Object.keys(S.src).length && !Object.keys(S.items).length) { beispiel(); const t = Date.now(); ueberlegen(S, 'Kopfhörer', '', t - 7.1 * TAG, { est: 8900, bsp: 1 }); ueberlegen(S, 'Jacke', '', t - 2 * TAG, { est: 14900, bsp: 1 }); const h = tagIso(t), b = plusTage(h, 6); S.akt.Coop = { t, L: [{ n: 'Beispiel Rüebli', m: '1 kg', p: 180, r: 240, von: h, bis: b }, { n: 'Beispiel WC-Papier', m: '12 Rollen', p: 795, r: 1390, von: h, bis: b }] }; schreibe(); }
zeichne(); wachhalten(); setTimeout(nasStart, 500);
/* Handy-App: Zurück-Taste schliesst zuerst Dialog, Suche, Laden-Ansicht. Einmal pro Tag nach einer neuen Version schauen (nur die Versionsnummer wird abgefragt). */
const CapApp = window.Capacitor?.Plugins?.App;
if (window.APP_BUILD?.channel === 'direct' && CapApp) CapApp.addListener('backButton', () => { if ($('sperre')) return CapApp.exitApp(); if ($('dlg').open) return $('dlg').close(); if ($('suche').value) { $('suche').value = ''; return zeichne(); } if (UI.laden) return AKT.ansicht(); CapApp.exitApp(); });
/* Symbole in Statusleiste und Navigationstasten: dunkel auf Gelb/Weiss, hell im Dunkelmodus, bei offenem Dialog und bei der Sperre */
function balken() { const B = window.Capacitor?.Plugins?.SystemBars; if (window.APP_BUILD?.channel !== 'direct' || !B?.setStyle) return; const zu = $('dlg').open || !!$('sperre'), nacht = matchMedia('(prefers-color-scheme:dark)').matches; const s = (bar, d) => B.setStyle({ bar, style: d ? 'DARK' : 'LIGHT' })?.catch?.(() => { }); s('StatusBar', zu); s('NavigationBar', zu || nacht); }
new MutationObserver(balken).observe(document.body, { childList: true, subtree: false }); new MutationObserver(balken).observe($('dlg'), { attributes: true, attributeFilter: ['open'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', balken); balken();
const neuer = (a, b) => { const x = a.split('.').map(Number), y = b.split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
async function updateSuche() {
  if (window.APP_BUILD?.channel !== 'direct') return; const h = tagIso(Date.now()); let u = lies('einkauf-update') || {};
  if (u.d !== h) try { const r = await fetch('https://api.github.com/repos/niv4563/einkauf-app/releases/latest', { credentials: 'omit', signal: AbortSignal.timeout(8000) }), v = /^v(\d+\.\d+\.\d+)$/.exec((await r.json()).tag_name || ''); if (v) { u = { d: h, v: v[1] }; localStorage.setItem('einkauf-update', JSON.stringify(u)); } } catch (e) { }
  if (u.v && neuer(u.v, window.APP_BUILD.version) && !$('neuv')) { const d = document.createElement('div'); d.id = 'neuv'; d.className = 'hinweis'; d.style.cssText = 'max-width:1240px;margin:14px 16px 0'; d.innerHTML = `<span>Version ${esc(u.v)} ist da.</span><a class="still" style="display:inline-flex;align-items:center;color:inherit;text-decoration:none" target="_blank" rel="noopener" href="https://github.com/niv4563/einkauf-app/releases/latest">Herunterladen</a>`; $('kopf').after(d); }
}
setTimeout(updateSuche, 3000);
if ('serviceWorker' in navigator && window.APP_BUILD?.channel === 'web') navigator.serviceWorker.register('sw.js').catch(() => { });
