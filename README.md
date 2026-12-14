# Gym ND Navi

QR-Wegweiser für das Gymnasium Neusiedl am See. KRAF ist der interne Projektname.

## Auf eigener Domain hosten

[Docker-Schnellstart mit HTTPS und Anleitung zur Datenübergabe](docs/eigene-domain.md).

## Lokal starten

Voraussetzungen sind Node.js 24 und npm. Der Server rendert HTML. SQLite und die WebP-Fotos liegen gemeinsam im Datenordner.

```sh
npm ci
npm run build
APP_MODE=demo npm run seed:demo
APP_MODE=demo APP_INSECURE_LOCAL=1 npm start
```

Die Demo läuft auf [http://localhost:3000](http://localhost:3000). Für Formulare diese Hostadresse verwenden. Im lokalen HTTP-Betrieb zeigen QR-Codes auf die konfigurierte HTTPS-Adresse. Für einen QR-Test mit HTTPS den Browser-Testlauf oder einen HTTPS-Reverse-Proxy verwenden.

## Schulkarte und Raumbelegung

`APP_MODE=school APP_SCHOOL_MAP=1` schaltet die gezeichnete Schulkarte ein. Die App startet bei „Eingang“. Räume, Klassen und feste Orte sind als Start oder Ziel suchbar. Ein QR-Link unter `/s/<feste-ort-id>` setzt den Startpunkt. „Weiter“ schaltet die Anweisung und den Kartenausschnitt um. Die App erfasst keinen Live-Standort.

Die Karte ist anhand der fotografierten Stockwerkspläne vereinfacht nachgezeichnet. Vor dem Schuleinsatz die Treppenverbindungen, Türpositionen und den Bereich 5A bei der Bibliothek vor Ort bestätigen. Die Maße im SVG sind Zeichnungskoordinaten. Der eingezeichnete Aufzug ist ein Orientierungspunkt. Die Routen über beide Stockwerke verwenden Treppen.

Unter `/admin/raumplan` lädt das Schulteam ein Foto pro Stockwerk hoch. Die Vorschau zeigt erkannte Einträge und lässt Korrekturen zu. Erst „Raumbelegung veröffentlichen“ übernimmt die Klassenlabels und das Schuljahr in SQLite. Die Wege und die QR-Adressen beziehen sich auf feste Orte. Aktuelle Klassen können auch direkt in der Tabelle eingetragen werden. Der Bibliotheksbereich hat auf der Fotovorlage keine lesbare Raumnummer und ist in der Tabelle als eigener Eintrag verfügbar.

- Für lokale Erkennung `APP_PLAN_TESSERACT=/usr/bin/tesseract` setzen und das englische Sprachpaket installieren. `deploy/Dockerfile.oracle-test` bringt beides bereits mit. Die Analyse läuft auf dem eigenen Server.
- Optional `APP_PLAN_GEMINI_MODEL=gemini-3.5-flash-lite` und `GEMINI_API_KEY` serverseitig setzen. Im Formular erscheint Google Gemini als zusätzlicher Anbieter. Erst bei Auswahl und bestätigter Übermittlung sendet der Server beide Fotos an Google. Modellverfügbarkeit und kostenloses Kontingent stehen in der [Gemini-Preisliste](https://aistudio.google.com/docs/pricing#gemini-3.5-flash-lite).

## Pflegebereich

```sh
APP_MODE=demo npm run admin -- set team.konto
APP_MODE=demo npm run admin -- list
APP_MODE=demo npm run admin -- revoke team.konto
```

Das Passwort wird verdeckt im Terminal eingegeben. `set` legt ein Konto an oder ersetzt sein Passwort und beendet alte Sitzungen. `revoke` sperrt das Konto sofort. Für Schuldaten denselben Modus und Datenordner wie im laufenden Dienst verwenden. Anmelden unter `/admin`.

1. Startpunkte und Ziele unter „Startpunkte“ und „Ziele“ anlegen. Ein Ziel kann direkt an einem bestätigten Startpunkt liegen. Dann erscheint „Du bist schon am Ziel“.
2. Fotos in Gehrichtung unter „Fotos“ hochladen. Pro Wegabschnitt je ein freigegebenes Foto, Alternativtext und eine verständliche Anweisung eintragen.
3. In der Abdeckungsmatrix ein Start-Ziel-Paar wählen. „Schritt hinzufügen“, „Nach oben“, „Nach unten“ und „Entfernen“ übernehmen die aktuellen Eingaben in den Entwurf. Die Vorschau zeigt den gespeicherten Stand im Handyformat.
4. Vor der Freigabe den Weg vor Ort abgehen. Ankunftsmerkmal, Schrittreihenfolge und Bilder prüfen. Stufenfreiheit pro Weg gesondert prüfen. Beim Veröffentlichen werden alle Schritte gemeinsam übernommen. Ein weiterer Entwurf oder ein späterer Rückzug ist jederzeit möglich.
5. Unter „QR-Schilder“ stehen PNG-Dateien und die A4-Druckansicht bereit. „Alle Schilder drucken“ legt je Startpunkt eine Seite an. Im Browser A4 und 100 % wählen sowie Kopf- und Fußzeilen ausschalten.

Startpunkt-IDs sind dauerhaft. Freigegebene Wege bleiben bei einer reinen Namenskorrektur verfügbar. Vor einer tatsächlichen Standortverlegung mit einem bereits gedruckten Schild den alten Startpunkt deaktivieren und einen neuen anlegen. Änderungen an Lageangaben und Deaktivierungen ziehen betroffene Veröffentlichungen zurück. Bei einer erneuten Aktivierung müssen diese Wege erneut bestätigt werden. Die Pflegeoberfläche verwendet Deaktivierung und Rückzug. Sie bietet keine Löschung von Orten oder Bilddateien an. Fotos mit Bezug zu einem Entwurf bleiben dadurch referenzierbar. Wird ein Foto aus Datenschutzgründen dauerhaft entfernt, zuerst jede öffentliche Verwendung zurückziehen und den Datenbestand mit dem Betriebsteam bereinigen.

## Daten- und Adressgrenzen

| Variable | Standard und Bedeutung |
| --- | --- |
| `APP_MODE` | `school`, leerer Schulbestand. `demo` markiert jede öffentliche Seite und die Schilder. |
| `APP_DATA_DIR` | `data/school` oder `data/demo`. Ein vorhandener Bestand ist fest an seinen Modus gebunden. |
| `APP_ORIGIN` | `https://localhost:3000`. Kanonische HTTPS-Adresse ohne Pfad. |
| `APP_FINAL_ORIGIN` | `0`. Setze `1` erst für die bestätigte endgültige HTTPS-Adresse. Dann stehen A4 und PNG für bestätigte Schul-Startpunkte zur Verfügung. |
| `APP_BIND`, `PORT` | `127.0.0.1`, `3000`. Im VM-Betrieb bleibt der Port intern. |
| `APP_INSECURE_LOCAL` | `0`. Die Option `1` gilt ausschließlich für Loopback mit expliziter lokaler Adresse. |

Der Seed erzeugt fünf fiktive Startpunkte, zwölf fiktive Ziele, acht veröffentlichte Beispielwege und einen Entwurf. Die fünf Fälle „Am Startpunkt“ ergänzen die Demo. Die übrigen Matrixfelder bleiben zur Demonstration der Abdeckungsprüfung offen. Die Schilderillustrationen sind synthetische Muster. Der Schulbestand startet leer und wird erst mit bestätigten Informationen befüllt. Gedruckte Links hängen an der Domain und der unveränderlichen ID. Bei einem Domainwechsel nach dem Druck den bisherigen HTTPS-Host mit Pfadweiterleitung erhalten.

## Prüfung und Betrieb

```sh
npm run lint
npm run typecheck
npm run build
npx playwright install chromium webkit
NAVI_CAPTURES=1 npm test
npm audit --omit=dev
```

Browser-Tests verwenden eine isolierte Demo-Datenbank, ein zufällig erzeugtes Testpasswort und lokales HTTPS mit einem temporären Zertifikat. Zum Test gehören Chromium am Desktop, Chromium bei 320 CSS-Pixeln und WebKit mit emulierter iPhone-Ansicht. `PW_CHROMIUM` kann auf ein vorhandenes Chromium zeigen.

[Deployment und Datensicherung](docs/betrieb.md) · [Sicherheitsprüfung](docs/sicherheit.md) · [Vor-Ort-Abnahme](docs/vor-ort.md)

## Vercel-Demo

Das [Vercel-Profil](docs/vercel.md) stellt die öffentliche Navigation mit ausschließlich synthetischen Demodaten bereit. Für den Pflegebetrieb ist weiterhin der selbst gehostete Modus beschrieben.
