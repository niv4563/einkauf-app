# Einkauf auf dem eigenen NAS

Die App wird direkt vom NAS geöffnet, Handy und PC arbeiten auf demselben Stand. Auf dem NAS liegen die Daten nur verschlüsselt, der Schlüssel bleibt auf deinen Geräten. Von aussen ist nichts offen: Der Zugang geht nur über dein privates Tailscale-Netz. Einkauf läuft in einem eigenen Container, getrennt von Finanzen und MenuPilot.

Voraussetzung: Container Manager, Tailscale-Konto (MagicDNS und HTTPS Certificates eingeschaltet) und die Firewall-Regel für die Container sind schon eingerichtet – wie bei Finanzen (dort Schritte 1, 2, 3 und 5).

## Einmal einrichten

1. **Paket hochladen:** In der File Station den Ordner `docker` öffnen, `Einkauf-NAS.zip` hochladen, mit der rechten Maustaste darauf klicken und «Hier extrahieren» wählen. Es entsteht der Ordner `docker/einkauf`.
2. **Schlüssel:** In der Tailscale-Verwaltung unter Settings › Keys einen neuen «Auth key» erzeugen (einmalig, 1 Tag). Jeder Container braucht seinen eigenen Schlüssel – nicht einen alten wiederverwenden.
3. **Starten:** Container Manager › Projekt › Erstellen, Name `einkauf`, Pfad `docker/einkauf`, vorhandene `compose.yml` verwenden. In der Zeile `TS_AUTHKEY=${TS_AUTHKEY:-}` alles nach dem ersten `=` durch den kopierten Schlüssel ersetzen, also `- TS_AUTHKEY=tskey-auth-…`. Kein Webportal. Fertig.
4. **Adresse ablesen:** In der Tailscale-Verwaltung erscheint das Gerät `einkauf`. Seine Adresse hat die Form `einkauf.DEIN-NETZ.ts.net`. Dort beim Gerät «Disable key expiry» wählen.
5. **Handy:** Tailscale einschalten, in Chrome die Adresse aus Schritt 4 mit `https://` davor öffnen, im Menü «Zum Startbildschirm hinzufügen». In der App: «Verbinden» › «Nein, das ist das erste Gerät» › Code eingeben. Der Code steht im Container Manager › Container › einkauf-speicher › Protokoll.
6. **PC:** Am Handy «Weiteres Gerät hinzufügen» zeigt einen Code, 10 Minuten gültig. Am PC dieselbe Adresse öffnen und unter «Verbinden» › «Ja, dieses Gerät dazunehmen» den Code eingeben.
7. Der Schlüssel aus Schritt 2 ist danach verbraucht.

Tailscale «Funnel» nie einschalten: Damit wäre der Speicher öffentlich erreichbar.

## Gut zu wissen

- **NAS aus oder unterwegs ohne Tailscale:** Einkauf läuft normal weiter und gleicht ab, sobald das NAS wieder erreichbar ist.
- **Beide Geräte geändert:** Nichts wird überschrieben. Einkauf führt beide Stände zusammen; nur wenn dasselbe Feld auf beiden Geräten geändert wurde, gilt die neuere Änderung.
- **Gerät verloren:** Am anderen Gerät «Geräte» › «Sperren», dazu das Gerät in der Tailscale-Verwaltung entfernen.
- **Neuer Einrichtcode:** nur nötig, wenn kein Gerät mehr verbunden ist. Erscheint dann beim nächsten Start des Containers von selbst.
- Unter `daten/verlauf` liegen die letzten 20 Stände und je einer pro Tag (30 Tage), ebenfalls verschlüsselt.
- **Neue Version:** Ab 1.6.0 holt das NAS neue Versionen selbst (alle 6 Stunden oder über Mehr › Version und Updates). Es nimmt nur Pakete an, die mit deinem Schlüssel unterschrieben sind. Die Ordner `daten` und `tailscale` nie löschen.
