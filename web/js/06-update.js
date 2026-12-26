/* Einkauf – Updates in der App. Handy: lädt die neue Version und installiert sie nach einem Tipp (Android prüft die Signatur).
   PC: Das NAS holt neue, signierte Versionen selbst; die Seite bietet sie an oder lädt sich neu, sobald sie im Hintergrund ist. */
const BUILD = window.APP_BUILD || {}, REPO = 'niv4563/einkauf-app', HANDY = BUILD.channel === 'direct';
const UPD = { v: '', neu: [], laeuft: false, text: '', fehler: '', um: 0 };
const neuer = (a, b) => { const x = String(a).split('.').map(Number), y = String(b).split('.').map(Number); for (let i = 0; i < 3; i++) if (x[i] !== y[i]) return x[i] > y[i]; return false; };
const punkte = L => L.length ? `<ul class="neues">${L.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : '';
const updSetz = o => { try { localStorage.setItem('einkauf-update', JSON.stringify({ ...(lies('einkauf-update') || {}), ...o })); } catch (e) { } };
async function updateSuche(selbst) {
  if (!BUILD.version || TEST) return; const u = lies('einkauf-update') || {}, t = Date.now(); if (!selbst && u.t > t - 36e5) { UPD.v = u.v || ''; UPD.neu = u.neu || []; UPD.um = u.t; return updZeigen(); }
  try {
    if (HANDY) {
      const r = await fetch(`https://api.github.com/repos/${REPO}/releases/latest`, { credentials: 'omit', cache: 'no-store', signal: AbortSignal.timeout(10000) }); if (!r.ok) throw 0; const j = await r.json(), v = /^v(\d+\.\d+\.\d+)$/.exec(j.tag_name || ''); if (!v) throw 0;
      UPD.v = v[1]; UPD.neu = String(j.body || '').split('\n---')[0].split('\n').filter(z => /^- /.test(z)).map(z => z.slice(2).trim()).slice(0, 8);
    } else { const r = await fetch('/app-version' + (selbst ? '?jetzt=1' : ''), { cache: 'no-store', signal: AbortSignal.timeout(60000) }); if (!r.ok) throw 0; const j = await r.json(); UPD.v = j.v; UPD.neu = j.neu || []; if (selbst && j.fehler) throw 0; }
    UPD.fehler = ''; UPD.um = t; updSetz({ v: UPD.v, neu: UPD.neu, t: HANDY ? t : 0 });
  } catch (e) { UPD.fehler = 'Ich konnte nicht nachsehen. Ist das Gerät online?'; }
  updZeigen();
}
const updDa = () => !!UPD.v && neuer(UPD.v, BUILD.version);
function updZeigen() {
  const u = lies('einkauf-update') || {}, zeig = UPD.laeuft || (updDa() && u.spaeter !== UPD.v + tagIso(Date.now())), k = $('updkarte'); if (k) k.innerHTML = updKarte();
  let d = $('neuv'); const willk = !zeig && u.gesehen && u.gesehen !== BUILD.version && BUILD.neu?.length;
  if (!zeig && !willk) { d?.remove(); if (!u.gesehen) updSetz({ gesehen: BUILD.version }); return; }
  if (!d) { d = document.createElement('div'); d.id = 'neuv'; d.setAttribute('role', 'status'); $('kopf').after(d); }
  d.className = 'hinweis neuv';
  d.innerHTML = willk ? `<div><b>Aktualisiert auf Version ${esc(BUILD.version)}</b>${punkte(BUILD.neu)}</div><button class="still" data-a="updok">Verstanden</button>`
    : `<div><b>${UPD.laeuft ? 'Update läuft' : `Neue Version ${esc(UPD.v)}`}</b>${UPD.text ? `<br><span id="updtext">${esc(UPD.text)}</span>` : UPD.laeuft ? '' : `<br>Deine Liste bleibt erhalten.<details><summary>Was ist neu?</summary>${punkte(UPD.neu)}</details>`}</div>${UPD.laeuft ? '' : `<div class="kns"><button class="haupt" data-a="updjetzt">Jetzt aktualisieren</button><button class="still" data-a="updspaeter">Später</button></div>${UPD.text ? `<a target="_blank" rel="noopener" href="https://github.com/${REPO}/releases/latest">Im Browser herunterladen</a>` : ''}`}`;
}
const updKarte = () => `<p>Installiert ist Version <b>${esc(BUILD.version)}</b>.<br>${UPD.sucht ? 'Ich sehe nach …' : UPD.fehler ? esc(UPD.fehler) : updDa() ? `<b>Version ${esc(UPD.v)} ist bereit.</b>` : UPD.um ? 'Du hast die neueste Version.' : ''}</p><div class="kns">${updDa() ? '<button class="haupt" data-a="updjetzt">Jetzt aktualisieren</button>' : ''}<button class="still" data-a="updsuche">Nach Updates suchen</button></div>${BUILD.neu?.length ? `<p style="margin-top:14px"><b>Neu in dieser Version</b></p>${punkte(BUILD.neu)}` : ''}`;
async function updStart() {
  if (UPD.laeuft || !updDa()) return; if ($('dlg').open) $('dlg').close(); schreibe();
  if (!HANDY) return location.reload();
  const P = window.Capacitor?.Plugins?.AppUpdate, link = `https://github.com/${REPO}/releases/latest`; if (!P) return window.open(link, '_blank');
  UPD.laeuft = true; UPD.text = 'Wird heruntergeladen …'; updZeigen(); let h;
  try {
    h = await P.addListener('fortschritt', x => { UPD.text = x.p < 100 ? `Wird heruntergeladen, ${x.p} %` : 'Wird installiert. Die App schliesst sich dabei kurz, öffne sie danach wieder.'; updZeigen(); });
    const r = await P.installieren({ version: UPD.v }); UPD.text = r?.status === 'erlaubnis' ? 'Schalte einmalig ein, dass Einkauf Updates installieren darf. Komm danach zurück und tippe nochmals auf «Jetzt aktualisieren».' : '';
  } catch (e) { UPD.text = e?.message || 'Das Update hat nicht geklappt.'; }
  h?.remove?.(); UPD.laeuft = false; updZeigen();
}
Object.assign(AKT, { updjetzt: updStart, updspaeter() { UPD.text = ''; updSetz({ spaeter: UPD.v + tagIso(Date.now()) }); updZeigen(); }, updok() { updSetz({ gesehen: BUILD.version }); updZeigen(); }, async updsuche() { UPD.sucht = true; updZeigen(); await updateSuche(true); UPD.sucht = false; updZeigen(); } });
zeichne(); setTimeout(updateSuche, 2500); setInterval(() => { if (!document.hidden) updateSuche(); }, 36e5);
document.addEventListener('visibilitychange', () => {
  if (!document.hidden) return updateSuche();
  if (!HANDY && updDa() && !$('dlg').open && !$('suche').value && !$('sperre')) { schreibe(); location.reload(); }      // im Hintergrund still aktualisieren
});
if ('serviceWorker' in navigator && BUILD.channel === 'web') navigator.serviceWorker.register('sw.js').catch(() => { });
