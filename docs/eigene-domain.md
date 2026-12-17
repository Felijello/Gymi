# Gymi auf eigener Domain

Benötigt werden ein Linux-Server mit Docker und Compose v2 und eine Domain, die auf diesen Server zeigt. Im DNS den A-Eintrag, bei tatsächlich erreichbarem IPv6 auch AAAA, setzen. Für Caddy TCP 80 und 443 erreichbar machen. Die App selbst wird nicht ins Internet exponiert. Falls bereits ein Reverse Proxy auf dem Server läuft, keinen zweiten auf denselben Ports starten: die vorhandenen [Caddy-](../deploy/Caddyfile.example) bzw. [nginx-Beispiele](../deploy/nginx-location.example) und die [systemd-Anleitung](betrieb.md) verwenden.

```sh
git clone https://github.com/Felijello/Gymi.git
cd Gymi
cp deploy/compose.env.example .env
# In .env GYMI_DOMAIN auf die eigene Domain setzen.
# Für den Elternsprechtag beide APP_PARENT_EVENING-Schalter auf 1 setzen.
docker compose config --quiet
docker compose up -d --build
docker compose ps
```

Entscheidend ist der Eingangstest unter `https://<domain>/s/eingang`. Eine Klasse suchen, Route starten und beide Stockwerkspläne testen. Die Schulkarte und ihre Wege sind im Code enthalten; für eine andere Schule müssen Plan und Routen angepasst werden.

## Daten aus der laufenden Version übernehmen

Das öffentliche Repository enthält weder Zugangsdaten noch eine Kopie des laufenden Datenbestands. Bestätigte Raumbelegungen und Fotos können getrennt über eine freigegebene Sicherung übernommen werden. Für den Umzug keine Anmeldedaten kopieren, sondern Konten auf dem neuen Server neu anlegen. Hinweise zu Sicherung und Wiederherstellung stehen in [Betrieb](betrieb.md).

Für den **Elternsprechtag am 21.12.2026** sind die freigegebene [Raumliste](../event-data/elternsprechtag-2026-12-21.json) und die [öffentlichen Lehrerkürzel](../event-data/teacher-codes.json) im Repo. Docker Compose bindet den Ordner serverseitig und schreibgeschützt ein; kein separater Import ist nötig. Setze in .env APP_PARENT_EVENING=1 und APP_PARENT_EVENING_PUBLIC_INFO=1 und führe docker compose up -d aus.

Unter https://<domain>/s/eingang testweise einen Lehrernamen oder HUL suchen. Die Raumliste wird am 21.12. um 20:00 Uhr Wiener Zeit automatisch ausgeblendet. Ohne Freigabe funktionieren Klasse, Raum und Gebäudeplan weiterhin. Für einen eigenen Node-Betrieb beide JSON-Dateien entweder im APP_DATA_DIR hinterlegen oder APP_PARENT_EVENING_DATA_DIR auf den freigegebenen Ordner setzen. Veröffentliche keine anderen Listen ohne Freigabe.

Die öffentliche Schulversion nutzt die im Code enthaltene Raumbelegung und Kartenwege. Die Live-Datenbank mit Admin-Konten und Sitzungen wird nicht benötigt. Neue Admin-Konten auf dem eigenen Server anlegen. Kein docker compose down -v ausführen, wenn die Daten erhalten bleiben sollen.

## Bestehende QR-Codes

Ein neuer Host ersetzt einen gedruckten QR-Code nicht. Solange alte Schilder hängen, die bisherige Domain behalten und zur neuen Domain samt Pfad weiterleiten. Erst nach erfolgreichem HTTPS- und Routentest `APP_FINAL_ORIGIN=1` für neue Schilder setzen.
