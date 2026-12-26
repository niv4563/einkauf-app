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

/** Neben dem Titel: Zahl der Artikel und nur dann ein Hinweis, wenn etwas noch nicht auf dem NAS ist. */
function abgleichZeigen() {
  const c = nasCfg(), warten = c && NAS.offen && NAS.fehler, el = $('stand'); if (!el) return;
  el.textContent = [UI.offen ? `${UI.offen} offen` : '', warten ? 'nicht abgeglichen' : ''].filter(Boolean).join(', ');
  const k = $('nasstand'); if (k) k.textContent = NAS.stopp ? 'Dieses Gerät ist auf dem NAS gesperrt.' : NAS.fehler ? `${NAS.fehler} Deine Änderungen sind auf diesem Gerät gespeichert und werden später von selbst übertragen.` : NAS.offen ? 'Wird abgeglichen …' : `Alles abgeglichen${NAS.at ? `, zuletzt um ${new Date(NAS.at).toLocaleTimeString('de-CH', { hour: '2-digit', minute: '2-digit' })}` : ''}.`;
}
function zeichne() {
  if (typeof ABT === 'undefined' || !$('liste')) return;
  const G = gruppen(S), jetzt = G.filter(g => !g.w), z = {}; for (const g of jetzt) z[ABT[g.c][0]] = (z[ABT[g.c][0]] || 0) + 1;
  const plan = einkaufsplan(S), P = plan.touren.flatMap(t => t.L); UI.akt = new Map(P.filter(x => x.o).map(x => [x.g.ids[0], x.o])); if (UI.tour && !plan.touren.some(t => t.d === UI.tour)) UI.tour = null;
  const inTour = UI.tour && new Set(plan.touren.find(t => t.d === UI.tour).L.map(x => x.g.ids[0]));
  const im = c => UI.ber === 'alle' || ABT[c][0] === UI.ber, L = jetzt.filter(g => im(g.c) && (!inTour || inTour.has(g.ids[0]))), sp = G.filter(g => g.w && !g.bis && im(g.c)), jetztMs = Date.now(), frage = entscheiden(S, jetztMs), ue = G.filter(g => g.bis > jetztMs && im(g.c)), est = L.filter(g => g.est != null);
  UI.offen = L.length; abgleichZeigen();
  $('ansicht').setAttribute('aria-pressed', UI.laden);
  $('filter').innerHTML = [['alle', 'Alles'], ...BEREICHE].map(([k, n]) => `<button data-a="ber" data-k="${k}" aria-pressed="${UI.ber === k}">${n}<b>${k === 'alle' ? jetzt.length || '' : z[k] || ''}</b></button>`).join('');
  // Gruppiert nach Abteilung in der Reihenfolge, wie du durch den Laden gehst (Mehr › Reihenfolge der Abteilungen)
  const block = T => reihenfolge(S).map(c => [c, T.filter(g => g.c === c)]).filter(([, A]) => A.length).map(([c, A]) => `<div class="abt gr" style="${farbe(c)}"><h2><i></i>${ABT[c][1]}<small>${A.length}</small></h2><div class="${UI.laden ? 'zeilen' : 'kacheln'}">${A.map(UI.laden ? reihe : kachel).join('')}</div></div>`).join('');
  const bsp = TEST && offen(S).some(i => i.q !== 'eigen');
  $('liste').innerHTML = (bsp ? '<div class="hinweis"><span>Erfundene Beispiel-Einkäufe aus drei Apps, damit du siehst, wie alles zusammenkommt.</span><button class="still" data-a="bspweg">Beispiele entfernen</button></div>' : '')
    + (!UI.laden ? frage.map(g => `<div class="frage"><div>${bild(g)}<p><b>${esc(g.n)}: brauchst du es noch?</b><br>${[g.s && esc(g.s), g.est != null && 'ca. ' + chf(g.est), 'überlegt seit ' + datum(tagIso(g.a))].filter(Boolean).join(', ')}</p></div><div class="kns"><button class="haupt" data-a="lassen" data-ids="${g.ids.join(' ')}">Nein, lassen</button><button class="still" data-a="doch" data-ids="${g.ids.join(' ')}">Ja, auf die Liste</button><button class="still" data-a="noch" data-ids="${g.ids.join(' ')}">Noch warten</button></div></div>`).join('') : '')
    + (UI.laden ? ladenHtml(L) : verbHtml() + planHtml(plan) + budgetHtml() + vorratHtml())
    + (L.length ? block(L) + (est.length ? `<p class="leise" style="margin-top:14px">Geplante Kosten für ${est.length} Artikel: ca. ${chf(est.reduce((s, g) => s + g.est, 0))}</p>` : '') : `<div class="leer"><h2>Hier ist alles eingekauft</h2><p class="leise">Tippe oben ein, was du brauchst, oder wähle einen Artikel aus. Einkäufe aus deinen anderen Apps erscheinen von selbst, sobald LifePilot verbunden ist.</p></div>`)
    + (sp.length ? `<h2>Für später</h2>${block(sp)}` : '')
    + (ue.length && !UI.laden ? `<h2>Überlegen</h2><div class="kacheln">${ue.map(g => `<button class="k" data-a="det" data-ids="${g.ids.join(' ')}">${bild(g)}<span lang="de">${esc(g.n)}</span><small>noch ${tageBis(g.bis)} ${tageBis(g.bis) === 1 ? 'Tag' : 'Tage'}</small></button>`).join('')}</div>` : '') + (UI.laden ? `<button class="haupt breit" data-a="fertig">Einkauf abschliessen</button>` : lohntHtml() + geluestHtml() + bilanzHtml());
  $('katalog').hidden = UI.laden; if (!UI.laden) katalog(im);
  suche();
}
function planHtml(plan) {
  if (plan.touren.length < 1 || !plan.touren.some(t => t.L.length)) return '';
  return `<div class="plan">${plan.touren.map((t, i) => { const A = t.L.filter(x => x.o).length, W = [...new Set(t.L.map(x => x.laden))];
    return `<button data-a="tour" data-d="${t.d}" aria-pressed="${UI.tour === t.d}"><b>${t.d === tagIso(Date.now()) ? 'Heute' : datum(t.d)}</b><span>${t.L.length ? `${t.L.length} Artikel${A ? `, ${A} in Aktion` : ''}` : 'nichts geplant'}</span><small>${t.L.length ? W.map(esc).join(' und ') : ''}${t.sp ? ` · ${chf(t.sp)} gespart` : ''}</small></button>`; }).join('')}</div>`;
}
const seit = () => budget(S);
function budgetHtml() {
  const b = seit(); if (!b) return S.set.budget?.nein ? '' : `<div class="karte"><span><b>Budget festlegen</b><br>Dann siehst du vor jedem Einkauf, wie viel du ausgeben kannst.</span><div class="kns"><button class="haupt" data-a="budget">Festlegen</button><button class="still" data-a="budgetnein">Ohne Budget</button></div></div>`;
  const p = Math.min(100, Math.max(0, Math.round(b.aus / Math.max(1, b.gesamt) * 100)));
  return `<button class="karte bud" data-a="budget"><span>${b.rest < 0 ? `<b>${chf(-b.rest)} über dem Budget</b>` : b.tage ? `<b>${chf(b.pro)}</b> pro Einkauf, noch ${b.tage} ${b.tage === 1 ? 'Einkauf' : 'Einkäufe'} in diesem Monat` : `<b>${chf(b.rest)}</b> übrig in diesem Monat`}</span><i class="bal"><i style="width:${p}%" class="${b.rest < 0 ? 'zuviel' : ''}"></i></i><small>${chf(b.aus)} von ${chf(b.gesamt)} ausgegeben</small></button>`;
}
function ladenHtml(L) {
  const b = seit(), e = L.filter(g => g.est != null), s = e.reduce((x, g) => x + g.est, 0); if (!b && !e.length) return '';
  return `<div class="karte lb">${b ? `<span>${b.rest < 0 ? `<b>${chf(-b.rest)} über dem Budget</b>` : `Heute höchstens <b>${chf(b.tage ? b.pro : b.rest)}</b>`}</span>` : ''}${e.length ? `<small>Noch auf der Liste: ca. ${chf(s)}${e.length < L.length ? `, ${L.length - e.length} Artikel ohne Preis` : ''}</small>` : ''}</div>`;
}
const vorratHtml = () => vorratFaellig(S) ? `<div class="karte"><span><b>Hast du noch genug zu Hause?</b><br>Prüfe kurz deine Vorräte, bevor du einkaufen gehst.</span><div class="kns"><button class="haupt" data-a="vorrat">Prüfen</button><button class="still" data-a="vorok">Nicht nötig</button></div></div>` : '';
function lohntHtml() { const A = vorratAktionen(S); return A.length ? `<h2>Lohnt sich auf Vorrat</h2>${A.map(({ r, o }) => `<div class="karte"><span><b>${esc(r.e)} ${esc(r.n)}, ${rabatt(o)} % günstiger</b><br>${esc(aktText(o))}, bis ${datum(o.bis)}</span><div class="kns"><button class="still" data-a="lohntja" data-n="${esc(r.n)}">Auf die Liste</button><button class="still" data-a="lohntnein" data-n="${esc(r.n)}" data-bis="${esc(o.bis)}">Nein</button></div></div>`).join('')}` : ''; }
function geluestHtml() { const g = geluest(S); return g.zahl ? `<h2>Gelüste diese Woche</h2><div class="karte ge"><span>${g.L.length ? `${g.L.map(i => esc(i.e + ' ' + i.n)).join(', ')}<br>` : ''}${g.frei ? `Noch ${g.frei} von ${g.zahl} frei. Eingeplant ist kein Spontankauf.` : 'Beide Plätze sind vergeben. Ab Montag gibt es neue.'.replace('Beide Plätze sind', g.zahl === 2 ? 'Beide Plätze sind' : 'Alle Plätze sind')}</span>${g.frei ? '<button class="still" data-a="geluest">Einplanen</button>' : ''}</div>` : ''; }
function bilanzHtml() {
  const b = bilanz(S, tagIso(Date.now()).slice(0, 7)); mu = muster(S); if (!b.gelassen.n && !b.spontan.n) return '';
  const t = (x, n) => `<div><b>${x.n}</b> ${n}${x.chf ? `<br>${chf(x.chf)}` : ''}</div>`;
  return `<h2>Dieser Monat</h2><div class="bil">${t(b.gelassen, 'nach Bedenkzeit gelassen')}${t(b.spontan, b.spontan.n === 1 ? 'Spontankauf' : 'Spontankäufe')}</div>${mu ? `<p class="leise" style="margin-top:10px">Häufigster Grund: ${GRUENDE[mu.g][0]}, ${mu.a} von ${mu.n} Mal. ${GRUENDE[mu.g][1]}</p>` : ''}`;
}
/** Artikel einer Abteilung mit Zwischentiteln; eigene Artikel zuerst, damit man sie nicht suchen muss. */
function untergruppen(A) { const G = new Map([['Eigene', []]]); for (const a of A) { const g = a.g || 'Eigene'; (G.get(g) || G.set(g, []).get(g)).push(a); } return [...G].filter(([, L]) => L.length).map(([g, L]) => `<h3>${esc(g)}</h3><div class="kacheln">${L.map(a => wahl(a)).join('')}</div>`).join(''); }
const falt = s => norm(s).replace(/ä/g, 'a').replace(/ö/g, 'o').replace(/ü/g, 'u');
const ANDERS = Object.entries(SYNONYME).map(([w, n]) => [falt(w), norm(n)]);
function katalog(im) {
  const da = new Set(offen(S).filter(i => !i.w || i.bis).map(i => norm(i.n))), frei = a => im(a.c) && !da.has(norm(a.n)), f = faellig(S).filter(frei);
  const letzte = Object.values(S.recent).filter(r => !r.x && frei(r) && !f.some(x => x.n === r.n)).sort((a, b) => b.t - a.t).slice(0, 12);
  const eigene = Object.values(S.recent).filter(r => !r.x && !ARTIKEL.some(a => norm(a.n) === norm(r.n)));
  $('katalog').innerHTML = (f.length ? `<h2>Wieder nötig?</h2><div class="kacheln">${f.map(a => wahl(a)).join('')}</div>` : '') + (letzte.length ? `<h2>Zuletzt gekauft</h2><div class="kacheln">${letzte.map(a => wahl(a)).join('')}</div>` : '')
    + `<h2>Artikel</h2>` + reihenfolge(S).filter(im).map((c, i) => { const A = [...ARTIKEL, ...eigene].filter(a => a.c === c && frei(a)); return A.length ? `<details class="abt" data-c="${c}" style="${farbe(c)}" ${UI.auf.has(c) ? 'open' : ''}><summary><i></i>${ABT[c][1]}</summary>${UI.auf.has(c) ? untergruppen(A) : ''}</details>` : ''; }).join('');
}
document.addEventListener('toggle', e => { const c = e.target.dataset?.c; if (!c || e.target.open === UI.auf.has(c)) return; e.target.open ? UI.auf.add(c) : UI.auf.delete(c); if (e.target.open) katalog(c => UI.ber === 'alle' || ABT[c][0] === UI.ber); }, true);
function suche() {
  const roh = $('suche').value, box = $('treffer'); if (!roh.trim()) { box.hidden = true; return; }
  const { n, s } = zerlegen(roh), q = norm(n), alle = new Map([...ARTIKEL, ...Object.values(S.recent).filter(r => !r.x)].map(a => [norm(a.n), a]));
  const f = falt(n), syn = new Set(f.length < 3 ? [] : ANDERS.filter(([w]) => w.startsWith(f)).map(x => x[1]));
  const rang = k => { const x = falt(k); return k === q ? 0 : syn.has(k) ? 1 : x.startsWith(f) ? 2 : x.split(/[ -]/).some(w => w.startsWith(f)) ? 3 : x.includes(f) ? 4 : 9; };
  const T = [...alle.entries()].map(([k, a]) => [rang(k), k, a]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1].length - b[1].length).slice(0, 17).map(x => x[2]);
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
function ladenFrage(e) { auf(`${esc(e.e)} ${esc(e.n)}`, `<p>Das steht nicht auf deiner Liste.</p><div class="stapel"><button class="haupt" data-a="lspaeter">Heute nicht, zuerst überlegen</button><button class="still" data-a="lvergessen">Vergessen, ich brauche es</button>${geluest(S).frei ? `<button class="still" data-a="lgeluest">Als Gelüst kaufen, noch ${geluest(S).frei} frei</button>` : ''}<button class="still" data-a="lspontan">Spontan kaufen</button></div><label class="feld" style="margin-top:18px">Preis ungefähr in CHF, freiwillig<input id="lpreis" inputmode="decimal" autocomplete="off"></label>`); }
function grundFrage(ids) { auf('Was war der Auslöser?', `<p class="leise">${ids.map(i => esc(S.items[i]?.n)).join(', ')} ist als Spontankauf gemerkt. Mit dem Grund erkennst du später dein Muster.</p><div class="stapel">${Object.entries(GRUENDE).map(([k, g]) => `<button class="still" data-a="grund" data-g="${k}" data-ids="${ids.map(esc).join(' ')}">${g[0]}</button>`).join('')}</div>`); }
function budgetDlg() {
  const b = budget(S), K = kassen(S, tagIso(Date.now()).slice(0, 7)).length ? Object.entries(S.log).filter(([, k]) => k.art === 'kasse' && !k.x && k.d.startsWith(tagIso(Date.now()).slice(0, 7))).sort((x, y) => y[1].t - x[1].t) : [];
  auf('Budget', `<label class="feld">Für Einkäufe pro Monat in CHF<input id="bm" inputmode="decimal" autocomplete="off" value="${b ? (S.set.budget.w.monat / 100).toFixed(2) : ''}" placeholder="z. B. 500"></label><p class="leise">Die App teilt den Rest auf deine verbleibenden Einkaufstage auf. Im ersten Monat gilt nur der Anteil der restlichen Tage. Grössere Anschaffungen kannst du beim Abschliessen ausnehmen.</p><div class="kns"><button class="haupt" data-a="budsave">Speichern</button>${b ? '<button class="still rot" data-a="budweg">Budget entfernen</button>' : ''}</div>${K.length ? `<h2>Einkäufe in diesem Monat</h2>${K.map(([id, k]) => `<div class="ord"><span>${datum(k.d)} ${esc(k.n)}<br><small class="leise">${chf(k.chf)}${k.ohne ? ', nicht im Budget' : ''}</small></span><button class="still rot" style="width:auto;padding:0 14px" data-a="kweg" data-id="${esc(id)}">Löschen</button></div>`).join('')}` : ''}`);
}
function fertigDlg() {
  const n = gruppen(S).filter(g => !g.w).length, b = budget(S);
  auf('Einkauf abschliessen', `<p class="leise">${n ? `${n} Artikel sind noch offen und bleiben auf der Liste.` : 'Alles auf der Liste ist eingekauft.'}${b && b.rest >= 0 ? ` Vorgesehen waren höchstens ${chf(b.tage ? b.pro : b.rest)}.` : ''}</p><label class="feld">Bezahlt in CHF<input id="fb" inputmode="decimal" autocomplete="off" placeholder="Betrag auf der Quittung"></label><label class="feld">Laden<select id="fl">${[...LAEDEN.map(l => l[0]), 'Anderer Laden'].map(l => `<option ${l === planSetz(S).laden ? 'selected' : ''}>${l}</option>`).join('')}</select></label><label class="wahl"><input type="checkbox" id="fo">Nicht zum Budget zählen, zum Beispiel Kleider oder Geräte</label><label class="feld">Spontan gekauft, einer pro Zeile<textarea id="fs" rows="2" placeholder="Leer lassen, wenn nichts dazukam"></textarea></label><button class="haupt breit" data-a="fertigsave">Fertig</button>`);
}
function fertigsave() {
  const r = rappen($('fb').value), Z = $('fs').value.split('\n').map(zerlegen).filter(z => z.n).slice(0, 30); if ($('fb').value.trim() && !r) return toast('Den Betrag kann ich nicht lesen. Beispiel: 54.80');
  if (r) kasse(S, r, $('fl').value, $('fo').checked); const ids = Z.map(z => spontan(S, z.n, z.s)); UI.laden = false; try { localStorage.setItem('einkauf-laden', 'false'); } catch (e) { } wachhalten(); $('dlg').close(); sichern(); scrollTo(0, 0);
  const b = budget(S); toast(r && b ? (b.rest < 0 ? `Gespeichert. Du bist ${chf(-b.rest)} über dem Budget.` : `Gespeichert. Übrig in diesem Monat: ${chf(b.rest)}.`) : 'Einkauf abgeschlossen.'); if (ids.length) grundFrage(ids);
}
function vorratDlg() {
  const V = vorraete(S); auf('Vorräte prüfen', `${V.length ? V.map(v => `<div class="vr"><b>${esc(v.e)} ${esc(v.n)}</b><div><button class="still" data-a="vgenug" data-n="${esc(v.n)}">Genug</button><button class="haupt" data-a="vkauf" data-n="${esc(v.n)}">Nachkaufen</button><button class="still" data-a="vnie" data-n="${esc(v.n)}" aria-label="${esc(v.n)} nicht mehr fragen">Nie</button></div></div>`).join('') : '<p>Alles geprüft.</p>'}<p class="leise" style="margin-top:14px">Bei «Genug» fragt die App in zwei Wochen wieder, bei «Nie» nicht mehr.</p><label class="feld">Eigenen Vorrat ergänzen<input id="vn" autocomplete="off" placeholder="z. B. Linsen"></label><div class="kns"><button class="still" data-a="vneu">Ergänzen</button><button class="haupt" data-a="vfertig">Fertig</button></div>`);
}
function geluestDlg() { const A = [...Object.values(S.recent).filter(r => !r.x && r.c === 'ss'), ...['Schokolade', 'Guetzli', 'Chips', 'Popcorn', 'Gummibärli', 'Glace', 'Nachos', 'Pralinés', 'Kuchen'].map(n => ARTIKEL.find(a => a.n === n))].filter((a, i, L) => L.findIndex(b => norm(b.n) === norm(a.n)) === i).slice(0, 9); auf('Gelüst einplanen', `<div class="kacheln">${A.map(a => wahl(a).replace('data-a="dazu"', 'data-a="gplan"')).join('')}</div><label class="feld" style="margin-top:16px">Etwas anderes<input id="gn" autocomplete="off" placeholder="z. B. Vermicelles"></label><button class="haupt" data-a="geigen">Einplanen</button>`); }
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
  <details><summary>Weniger Spontankäufe</summary><div class="inh"><div class="kns" style="margin:0 0 14px"><button class="still" data-a="budget">Budget</button><button class="still" data-a="vorrat">Vorräte prüfen</button></div><label class="feld">Gelüste pro Woche<select id="gz">${[0, 1, 2, 3, 4].map(n => `<option ${n === geluestZahl(S) ? 'selected' : ''}>${n}</option>`).join('')}</select></label><label class="wahl"><input type="checkbox" id="ban" ${bremse(S).an ? 'checked' : ''}>Bedenkzeit und Rückfrage im Laden</label><label class="feld">Bedenkzeit<select id="btage">${[1, 3, 7, 14, 30].map(n => `<option value="${n}" ${n === bremse(S).tage ? 'selected' : ''}>${n} ${n === 1 ? 'Tag' : 'Tage'}</option>`).join('')}</select></label><p><b>Gilt für</b></p>${BREMSE_ABT.map(c => `<label class="wahl"><input type="checkbox" data-babt="${c}" ${bremse(S).abt.includes(c) ? 'checked' : ''}>${ABT[c][1]}</label>`).join('')}<p class="leise">Verbrauchsmaterial wie Batterien, alles schon zweimal Gekaufte und Einkäufe aus deinen anderen Apps kommen immer direkt auf die Liste.</p></div></details>
  <details><summary>Reihenfolge der Abteilungen</summary><div class="inh"><p class="leise">So sortiert, wie du durch den Laden gehst.</p>${reihenfolge(S).map(k => `<div class="ord"><span>${ABT[k][1]}</span><button class="still" data-a="hoch" data-c="${k}" aria-label="${ABT[k][1]} nach oben">↑</button><button class="still" data-a="runter" data-c="${k}" aria-label="${ABT[k][1]} nach unten">↓</button></div>`).join('')}</div></details>
  <details><summary>LifePilot</summary><div class="inh" id="lpkarte">${typeof lpKarte === 'function' ? lpKarte() : ''}</div></details>
  <details><summary>Handy und PC gemeinsam</summary><div class="inh">${TEST ? '<p class="leise">In dieser Testversion bleiben die Einträge im Browser dieses Geräts.</p>' : c ? `<p>Verbunden mit ${esc(c.h)}.<br><span id="nasstand"></span></p><div class="kns"><button class="haupt" data-a="nasjetzt">Jetzt abgleichen</button><button class="still" data-a="nasein">Weiteres Gerät hinzufügen</button><button class="still" data-a="nasger">Geräte</button><button class="still rot" data-a="nasweg">Trennen</button></div><div id="nasout"></div>`
    : `<p>Dieses Gerät ist noch nicht verbunden. Verbunden zeigen Handy und PC dieselbe Liste.</p><button class="haupt" data-a="verb">Verbinden</button>`}</div></details>
  ${TEST ? '' : `<details><summary>Version und Updates</summary><div class="inh" id="updkarte">${updKarte()}</div></details>`}`);
  abgleichZeigen();
}
async function foto(f) {
  const url = URL.createObjectURL(f), im = new Image(); try { await new Promise((ok, no) => { im.onload = ok; im.onerror = no; im.src = url; }); const k = Math.min(1, 360 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
    const i = S.items[UI.det.id]; S.items[i.id] = { ...i, p: c.toDataURL('image/jpeg', .72), t: Date.now() }; sichern(); detail(UI.det.ids); } catch (e) { toast('Dieses Foto kann nicht gelesen werden.'); } finally { URL.revokeObjectURL(url); }
}
async function teilen() { const t = alsText(S); try { if (navigator.share) return await navigator.share({ text: t }); } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(t); toast('Liste kopiert. Du kannst sie jetzt einfügen.'); } catch (e) { auf('Liste als Text', `<label class="feld">Zum Kopieren<textarea rows="12">${esc(t)}</textarea></label>`); } }
// Adresse vorschlagen: vom NAS geöffnet dessen Name, in der Handy-App «einkauf» im selben privaten Netz wie LifePilot
function verbinden(erstes) {
  if (erstes === undefined) return auf('Handy und PC verbinden', `<p>Ist die Einkaufsliste schon auf einem anderen Gerät mit dem NAS verbunden?</p><div class="stapel"><button class="haupt" data-a="verb2">Ja, dieses Gerät dazunehmen</button><button class="still" data-a="verb1">Nein, das ist das erste Gerät</button></div>`);
  auf(erstes ? 'Erstes Gerät verbinden' : 'Gerät dazunehmen', `${erstes ? '<ol class="schr"><li>Öffne auf dem NAS den Container Manager, dann Container, einkauf-speicher und Protokoll.</li><li>Kopiere den untersten Einrichtcode und füge ihn hier ein.</li></ol>' : '<ol class="schr"><li>Öffne auf dem verbundenen Gerät Mehr, dann Handy und PC gemeinsam.</li><li>Tippe dort auf «Weiteres Gerät hinzufügen».</li><li>Gib den Code hier ein. Er gilt 10 Minuten.</li></ol>'}<label class="feld">Code<input id="nc" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX" autocomplete="off" autocapitalize="characters" spellcheck="false" style="text-transform:uppercase"></label><details ${nasVorschlag() ? '' : 'open'}><summary>Adresse des NAS</summary><label class="feld">Adresse<input id="nh" placeholder="einkauf.name.ts.net" autocomplete="off" value="${esc(nasVorschlag())}"></label></details><button class="haupt breit" data-a="${erstes ? 'nas1' : 'nas2'}">Verbinden</button><p id="nasout" role="status"></p>${HANDY ? '<p class="leise">Tailscale muss auf dem Handy eingeschaltet sein.</p>' : ''}`);
}
const verbHtml = () => TEST || nasCfg() || lies('einkauf-verbspaeter') > Date.now() ? '' : '<div class="karte"><span><b>Handy und PC verbinden</b><br>Dieses Gerät ist noch allein. Verbunden zeigen beide dieselbe Liste.</span><div class="kns"><button class="haupt" data-a="verb">Verbinden</button><button class="still" data-a="verbnein">Später</button></div></div>';
function nasVorschlag() { if (location.hostname.endsWith('.ts.net')) return location.hostname; const o = window.APP_BUILD?.lifepilot?.[0]; try { const h = new URL(o).hostname; return h.endsWith('.ts.net') ? 'einkauf.' + h.split('.').slice(1).join('.') : ''; } catch (e) { return ''; } }
let wach; async function wachhalten() { try { if (UI.laden && !document.hidden) wach = await navigator.wakeLock?.request('screen'); else { await wach?.release(); wach = null; } } catch (e) { } }

const bremsSetz = o => { S.set.bremse = { w: { ...bremse(S), ...o }, t: Date.now() }; sichern(); };
const planSp = o => { S.set.plan = { w: { ...planSetz(S), ...o }, t: Date.now() }; sichern(); };
const AKT = {
  tour(b) { UI.tour = UI.tour === b.dataset.d ? null : b.dataset.d; zeichne(); },
  aktein() { const l = $('al').value, L = aktLesen($('at').value); if (!L.length) return toast('Darin habe ich keine Aktionen gefunden. Hast du die ganze Seite kopiert?'); aktSpeichern(S, l, L); $('dlg').close(); sichern(); const h = tagIso(Date.now()), n = gruppen(S).filter(g => !g.w && angebote(S, g.n, h).some(o => o.laden === l)).length; toast(`${L.length} Aktionen von ${l} eingelesen, ${n} passen zu deiner Liste.`); },
  lassen(b, ids) { const n = S.items[ids[0]]?.n; lassen(S, ids); sichern(); toast(`${n} gelassen`, ids); }, doch(b, ids) { aufListe(S, ids); if ($('dlg').open) $('dlg').close(); $('toast').hidden = true; sichern(); }, noch(b, ids) { nochWarten(S, ids); sichern(); toast(`Ich frage in ${bremse(S).tage} Tagen wieder.`); },
  lspaeter() { const est = rappen($('lpreis').value), r = ueberlegen(S, UI.neu.n, UI.neu.s, Date.now(), est ? { est } : {}); neuFertig(`${S.items[r.id].n} steht bei «Überlegen».`); }, lvergessen() { const { n, s } = UI.neu; $('dlg').close(); setze(n, s, true); }, lspontan() { const id = spontan(S, UI.neu.n, UI.neu.s, rappen($('lpreis').value)); $('suche').value = ''; sichern(); grundFrage([id]); },
  lgeluest() { const id = geluestPlanen(S, UI.neu.n, UI.neu.s, Date.now(), true); if (id) neuFertig(`${S.items[id].n} als Gelüst gekauft`, [id]); },
  grund(b, ids) { grundSetzen(S, ids, b.dataset.g); $('dlg').close(); sichern(); toast('Gemerkt.', ids); },
  budget: budgetDlg, budgetnein() { S.set.budget = { w: {}, nein: 1, t: Date.now() }; sichern(); }, budsave() { const r = rappen($('bm').value); if (!r) return toast('Bitte einen Betrag eingeben, zum Beispiel 600.'); budgetSetzen(S, r); $('dlg').close(); sichern(); }, budweg() { AKT.budgetnein(); $('dlg').close(); }, kweg(b) { kasseWeg(S, b.dataset.id); sichern(); budgetDlg(); },
  fertig: fertigDlg, fertigsave, vorrat: vorratDlg, vorok() { vorratErledigt(S); sichern(); }, vgenug(b) { vorratGenug(S, b.dataset.n); sichern(); vorratDlg(); }, vkauf(b) { dazu(S, b.dataset.n, ''); sichern(); vorratDlg(); }, vnie(b) { vorratNie(S, b.dataset.n); sichern(); vorratDlg(); }, vneu() { const n = $('vn').value.trim(); if (!n) return; vorratNeu(S, n); sichern(); vorratDlg(); }, vfertig() { vorratErledigt(S); $('dlg').close(); sichern(); },
  lohntja(b) { dazu(S, b.dataset.n, ''); sichern(); }, lohntnein(b) { vorratNein(S, b.dataset.n, b.dataset.bis); sichern(); }, geluest: geluestDlg, gplan(b) { const id = geluestPlanen(S, b.dataset.n, ''); $('dlg').close(); sichern(); if (id) toast(`${S.items[id].n} ist eingeplant.`); }, geigen() { const z = zerlegen($('gn').value), id = z.n && geluestPlanen(S, z.n, z.s); if (id) { $('dlg').close(); sichern(); toast(`${S.items[id].n} ist eingeplant.`); } },
  kauf(b, ids) { const n = S.items[ids[0]]?.n; kaufen(S, ids); sichern(); toast(`${n} gekauft`, ids); }, det: (b, ids) => detail(ids), undo(b, ids) { zurueck(S, ids); $('toast').hidden = true; sichern(); },
  dazu: b => setze(b.dataset.n, b.dataset.s), ber(b) { UI.ber = b.dataset.k; zeichne(); }, ansicht() { UI.laden = !UI.laden; try { localStorage.setItem('einkauf-laden', UI.laden); } catch (e) { } zeichne(); scrollTo(0, 0); wachhalten(); },
  verb: () => verbinden(), verb1: () => verbinden(true), verb2: () => verbinden(false), verbnein() { localStorage.setItem('einkauf-verbspaeter', Date.now() + 7 * TAG); zeichne(); },
  mehr, zu: () => $('dlg').close(), teilen, viele() { const Z = $('viele').value.split('\n').map(zerlegen).filter(z => z.n); for (const z of Z) mussWarten(S, z.n) ? ueberlegen(S, z.n, z.s) : dazu(S, z.n, z.s); $('dlg').close(); sichern(); toast(`${Z.length} Artikel übernommen.`); },
  dsave() { const i = S.items[UI.det.id], n = saeubern($('dn').value, 80) || i.n, c = $('dc').value; S.items[i.id] = { ...i, n, s: saeubern($('ds').value, 160), c, e: norm(n) === norm(i.n) && c === i.c ? i.e : (finde(S, n)?.e || ABT[c][3]), u: 1, ...($('dp') ? { est: rappen($('dp').value) } : {}), t: Date.now() };
    if ($('dw')) for (const id of UI.det.ids) S.items[id] = { ...S.items[id], w: $('dw').checked || undefined, t: Date.now() }; $('dlg').close(); sichern(); },
  dweg() { S.items[UI.det.id].bis ? lassen(S, UI.det.ids) : weg(S, UI.det.ids); $('dlg').close(); sichern(); }, dfweg() { const i = S.items[UI.det.id]; S.items[i.id] = { ...i, p: undefined, t: Date.now() }; sichern(); detail(UI.det.ids); },
  hoch: b => schieb(b.dataset.c, -1), runter: b => schieb(b.dataset.c, 1), bspweg() { beispiel(true); for (const i of offen(S)) if (i.bsp) weg(S, [i.id]); if (S.akt.Coop?.L.some(o => o.n.startsWith('Beispiel'))) S.akt.Coop = { t: Date.now(), L: [] }; sichern(); },
  nas1: () => nasTun(() => nasErstes($('nh').value, $('nc').value)), nas2: () => nasTun(() => nasBeitreten($('nh').value, $('nc').value)),
  async nasein() { try { $('nasout').innerHTML = `<p style="margin-top:12px">Am anderen Gerät eingeben, 10 Minuten gültig:</p><pre style="font-size:18px">${await nasEinladen()}</pre>`; } catch (e) { $('nasout').textContent = e.message; } },
  async nasger() { try { const L = await nasFrage(nasCfg(), '/v1/geraete'); $('nasout').innerHTML = L.map(d => `<div class="ord"><span>${esc(d.name)}${d.ich ? ' (dieses Gerät)' : ''}</span>${d.ich ? '' : `<button class="still rot" style="width:auto;padding:0 14px" data-a="nassperr" data-id="${esc(d.id)}">Sperren</button>`}</div>`).join(''); } catch (e) { $('nasout').textContent = e.message; } },
  async nassperr(b) { try { await nasFrage(nasCfg(), '/v1/geraete/' + b.dataset.id, { m: 'DELETE' }); AKT.nasger(); } catch (e) { toast(e.message); } }, nasjetzt() { nasJetzt(); }, nasweg() { nasSetz(null); mehr(); toast('Getrennt. Die Liste bleibt auf diesem Gerät.'); },
};
async function nasTun(f) { $('nasout').textContent = 'Verbinde …'; try { await f(); $('dlg').close(); zeichne(); toast('Verbunden. Beide Geräte zeigen dieselbe Liste.'); } catch (e) { $('nasout').textContent = e.message; } }
function schieb(c, d) { const o = reihenfolge(S), i = o.indexOf(c), j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; S.set.order = { w: o, t: Date.now() }; sichern(); const y = $('dlg').scrollTop; mehr(); for (const D of $('dlg').querySelectorAll('details')) D.open = D.querySelector('summary').textContent.startsWith('Reihenfolge'); $('dlg').scrollTop = y; $('dlg').querySelector(`[data-c="${c}"][data-a="${d < 0 ? 'hoch' : 'runter'}"]`)?.focus(); }
document.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && Object.hasOwn(AKT, b.dataset.a)) AKT[b.dataset.a](b, (b.dataset.ids || '').split(' ').filter(Boolean)); });
document.addEventListener('change', e => { if (e.target.id === 'dfoto' && e.target.files[0]) foto(e.target.files[0]);
  if (e.target.dataset?.ptag) { const t = [...$('dlg').querySelectorAll('[data-ptag]:checked')].map(x => +x.dataset.ptag); if (t.length) planSp({ tage: t }); else e.target.checked = true; }
  if (e.target.id === 'pl') planSp({ laden: e.target.value }); if (e.target.id === 'px') planSp({ extra: +e.target.value });
  if (e.target.id === 'gz') { S.set.geluest = { w: +e.target.value, t: Date.now() }; sichern(); }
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
wachhalten(); setTimeout(nasStart, 500);
/* Handy-App: Zurück-Taste schliesst zuerst Dialog, Suche, Laden-Ansicht. */
const CapApp = window.Capacitor?.Plugins?.App;
if (window.APP_BUILD?.channel === 'direct' && CapApp) CapApp.addListener('backButton', () => { if ($('sperre')) return CapApp.exitApp(); if ($('dlg').open) return $('dlg').close(); if ($('suche').value) { $('suche').value = ''; return zeichne(); } if (UI.laden) return AKT.ansicht(); CapApp.exitApp(); });
/* Symbole in Statusleiste und Navigationstasten: dunkel auf Gelb/Weiss, hell im Dunkelmodus, bei offenem Dialog und bei der Sperre */
function balken() { const B = window.Capacitor?.Plugins?.SystemBars; if (window.APP_BUILD?.channel !== 'direct' || !B?.setStyle) return; const zu = $('dlg').open || !!$('sperre'), nacht = matchMedia('(prefers-color-scheme:dark)').matches; const s = (bar, d) => B.setStyle({ bar, style: d ? 'DARK' : 'LIGHT' })?.catch?.(() => { }); s('StatusBar', zu); s('NavigationBar', zu || nacht); }
new MutationObserver(balken).observe(document.body, { childList: true, subtree: false }); new MutationObserver(balken).observe($('dlg'), { attributes: true, attributeFilter: ['open'] }); matchMedia('(prefers-color-scheme:dark)').addEventListener('change', balken); balken();
