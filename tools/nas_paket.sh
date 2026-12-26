#!/bin/sh
# Baut Einkauf-NAS.zip (Ordner «einkauf» für /docker auf dem NAS). Enthält keine Schlüssel und keine Daten.
set -e; cd "$(dirname "$0")/.."
LIFEPILOT_ORIGINS="https://ds920.tail169204.ts.net:8445 https://ds920.tail169204.ts.net:8443" python3 tools/build_www.py web
T=$(mktemp -d); mkdir -p "$T/einkauf/daten" "$T/einkauf/tailscale"; cp -r nas/. www "$T/einkauf/"; rm -f Einkauf-NAS.zip; (cd "$T" && zip -qr "$OLDPWD/Einkauf-NAS.zip" einkauf); rm -rf "$T"
