/* Einkauf – Anbindung an LifePilot (standardmässig aus). Empfängt offene Einkäufe, meldet nur «gekauft» zurück.
   Bestätigte Sicherheitssperre: App gesperrt, auch offline. LifePilot nicht erreichbar: App läuft normal weiter (ADR-0006). */
const LP_ORIGINS = Array.isArray(window.APP_BUILD?.lifepilot) ? window.APP_BUILD.lifepilot : [];
const lpClient = LifePilot.createClient({ app: 'einkauf', allowedOrigins: LP_ORIGINS, onLock: (an, grund) => lpSperre(an, grund) });
function lpSperre(an, grund) {
  let el = $('sperre'); const rest = [...document.body.children].filter(x => x.id !== 'sperre');
  if (an) { if ($('dlg').open) $('dlg').close(); if (!el) { el = document.createElement('div'); el.id = 'sperre'; el.setAttribute('role', 'alertdialog'); document.body.append(el); }
    el.innerHTML = `<h2>LifePilot ist gesperrt</h2><p>${grund === 'device_blocked' ? 'Dieses Gerät ist gesperrt.' : grund === 'not_released' ? 'Einkauf ist in LifePilot noch nicht freigegeben.' : 'Die Sicherheitssperre ist aktiv.'} Die Freigabe erfolgt nur von Hand.</p><button class="haupt" id="lpnochmal">Erneut prüfen</button>`; $('lpnochmal').onclick = lpTakt; rest.forEach(x => { x.inert = true; }); }
  else if (el) { el.remove(); rest.forEach(x => { x.inert = false; }); }
}
const LP_EIN = Object.fromEntries(Object.entries(QUELLEN).map(([app, q]) => [q.q + '.shopping-list.v1', app]));
let lpLaeuft = false;
async function lpTakt() {
  if (!lpClient.enabled() || lpLaeuft) return; lpLaeuft = true;
  try {
    if ((await lpClient.checkStatus()).locked || !lpClient.exchangeAllowed()) return;
    let anders = false;
    await lpClient.receive(m => { const app = LP_EIN[m.message_type]; if (app && m.verified_source === app) { if (eingang(S, app, m.payload).ok) { anders = true; schreibe(); if (!speicherOk) throw new Error('nicht gespeichert'); } } return true; });   // quittiert wird erst nach dem Speichern
    for (const [app, items] of Object.entries(ausgang(S))) {
      const r = await lpClient.send(QUELLEN[app].q + '.shopping-bought.v1', app, { as_of: new Date().toISOString(), items }, 'Rückmeldung: gekauft');
      if (r.result === 'forward' || r.result === 'duplicate') { gemeldet(S, items.map(i => i.ref)); anders = true; }
    }
    if (anders) sichern();
  } catch (e) { } finally { lpLaeuft = false; }
}
function lpKarte() {
  if (!LP_ORIGINS.length) return `<p class="leise">${TEST ? 'Diese Testversion zeigt erfundene Beispiele. Mit LifePilot verbindet sich erst die fertige App.' : 'Diese Version wurde ohne LifePilot-Adresse gebaut.'}</p>`;
  const c = lpClient.cfg(), an = lpClient.enabled();
  return `<p class="leise">Holt offene Einkäufe aus MenuPilot, Privatplaner und Arbeitsplaner. Zurück geht nur, was du gekauft hast.</p>${an ? `<p>${lpClient.exchangeAllowed() ? 'Verbunden.' : 'LifePilot ist gerade nicht erreichbar. Die Liste funktioniert normal weiter.'}</p>${Object.entries(QUELLEN).map(([a, q]) => `<div class="ord"><span>${q.n}</span><span class="leise">${S.src[a] ? `${S.src[a].n} Artikel, Stand ${esc(new Date(S.src[a].as_of).toLocaleString('de-CH', { dateStyle: 'short', timeStyle: 'short' }))}` : 'noch nichts erhalten'}</span></div>`).join('')}` : ''}
  <label class="feld" style="margin-top:12px">Schlüssel-ID dieses Geräts<input id="lpk" value="${esc(c.keyId || '')}" placeholder="z. B. eink-s24" autocomplete="off"></label><div class="kns"><button class="haupt" data-a="lpein">${c.enabled ? 'Ausschalten' : 'Einschalten'}</button><button class="still" data-a="lpschl">Öffentlichen Schlüssel anzeigen</button></div><pre id="lpout" hidden style="margin-top:12px"></pre>${nasCfg() ? '' : '<p class="leise" style="margin-top:12px">Benutzt du Handy und PC? Dann zuerst «Handy und PC gemeinsam» einrichten, sonst sieht nur ein Gerät die neuen Einkäufe.</p>'}`;
}
AKT.lpein = () => { const an = !lpClient.cfg().enabled; try { lpClient.configure({ hub: LP_ORIGINS[0], sc: LP_ORIGINS[1], keyId: $('lpk').value.trim(), enabled: an }); if (an) lpTakt(); $('lpkarte').innerHTML = lpKarte(); } catch (e) { toast('Schlüssel-ID: 3 bis 64 Zeichen, nur a–z, 0–9 und Bindestrich.'); } };
AKT.lpschl = async () => { $('lpout').hidden = false; $('lpout').textContent = JSON.stringify(await lpClient.publicJwk()); };
if (lpClient.enabled()) { const g = lpClient.initialLock(); if (g) lpSperre(true, g); lpTakt(); }
setInterval(lpTakt, 60000); document.addEventListener('visibilitychange', () => { if (!document.hidden) lpTakt(); });
