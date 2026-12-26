# Einkauf

Eine Einkaufsliste für alles: Lebensmittel, Haushalt, Drogerie und Apotheke, Kleider, Elektronik, Baumarkt und Möbel, Büro.
Aktionen (eingefügter Text der Ladenseiten) und ein Plan für zwei Einkäufe pro Woche. Die App wird vom eigenen NAS ausgeliefert (`tools/nas_paket.sh`).
Bedenkzeit für Grösseres und Rückfrage im Laden helfen gegen Spontankäufe.
Sammelt offene Einkäufe über LifePilot (MenuPilot, Privatplaner, Arbeitsplaner) und meldet nur «gekauft» zurück.

- Bauen: `npm install && LIFEPILOT_ORIGINS="<hub> <security-center>" python3 tools/build_www.py web` (Ergebnis in `www/`)
- Prüfen: `npm test` und `python3 tests/e2e.py ../lifepilot ../menupilot-app`
- `web/js/lifepilot-client.js` ist eine unveränderte Kopie aus `lifepilot/clients`.
- Gemeinsamer Speicher für Handy und PC: `nas/` (eigener Container, Daten nur verschlüsselt). Einrichtung: `nas/ANLEITUNG.md`.
- Neue Quelle: zwei Zeilen in `lifepilot/packages/hub-core/contracts.js`, eine Zeile `QUELLEN` in `web/js/02-logik.js`, Freigabe in der Verwaltungsseite.

Regeln: `lifepilot/AGENTS.md`. Keine Kosten, keine persönlichen Daten im Repository.
