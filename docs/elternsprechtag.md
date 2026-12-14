# Elternsprechtag am 21.12.2026

Der Eingangscode bleibt unverändert. Im Schulmodus erscheint auf der Startseite
„Elternsprechtag“, sobald die freigegebene Liste geladen wird. Die Namenssuche
läuft im Browser ohne Suchanfragen an den Server. Vor- und Nachname, Namensanfänge,
Umlaute und einfache Tippfehler werden berücksichtigt. Ein Treffer zeigt den Raum,
nicht die Anwesenheitszeit, und öffnet direkt die verfügbare Route.

**Lokal testen:** Bestehenden Schulmodus mit `APP_SCHOOL_MAP=1` und
`APP_INSECURE_LOCAL=1` auf Loopback starten. Die Liste liegt als
`elternsprechtag-2026-12-21.json` in `APP_DATA_DIR`.

**Vor dem Einsatz:** Sonderräume und die tatsächlichen Türen vor Ort prüfen.
Für den Termin am 21.12.2026 ist die [freigegebene Raumliste](../event-data/elternsprechtag-2026-12-21.json)
im Repository verfügbar. Die Installation lädt sie aus dem privaten
Server-Datenverzeichnis; der [Hosting-Leitfaden](eigene-domain.md) erklärt
den Import und die beiden erforderlichen Schalter. Das Verzeichnis im Navi
und die Namenssuche blenden sich ab 20:00 Uhr Wiener Zeit automatisch aus.
Bei kurzfristigen Änderungen die Veranstaltungsdatei atomar austauschen.
Schlüssel für die Raumzuordnung sind Trakt, Stockwerk und Bezeichnung aus dem
Eventplan. Unbekannte Zuordnungen zeigen nur die offizielle Raumangabe.

Das Format ist ein JSON-Array mit name, tract (1 bis 6), floor (eg oder
og) und room. [Diese Beispieldatei](elternsprechtag.beispiel.json) enthält
nur fiktive Namen und kann als Vorlage für weitere Veranstaltungen dienen.
Neue Listen nur mit entsprechender Freigabe veröffentlichen.
