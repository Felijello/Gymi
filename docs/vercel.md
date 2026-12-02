# Gym ND Navi auf Vercel

Das Vercel-Profil betreibt die öffentliche QR-Navigation mit ausschließlich synthetischen Demodaten. Der Build rendert die Seiten aus einem frischen, schreibgeschützten Demo-Bestand und kopiert nur die öffentlich freigegebenen WebP-Dateien in das Ausgabe-Verzeichnis. Die Zielsuche nutzt im Browser dieselbe Normalisierung wie der laufende Express-Dienst. Lokale Daten, Passwörter, Datenbankdateien und echte Schulbilder sind in der Ausgabe nicht enthalten.

## Build und Test

```sh
npm ci
npm run build:vercel
```

`vercel.json` stellt die gerenderten Routen mit ihren lesbaren Pfaden bereit. Node.js 24 wird zum Bauen verwendet. Für einen temporären Deploy ohne verknüpftes Projekt kann die offizielle Vercel-CLI aus einem sauberen Quellverzeichnis gestartet werden.

```sh
npx vercel deploy . --temporary
```

Vor der Weitergabe HTTPS, Startseite, einen direkten Startpunkt, die Zielsuche, alle Schritte bis zur Ankunft und die WebP-Auslieferung prüfen. Das Vercel-Profil stellt ausschließlich die öffentlichen Seiten und freigegebenen Bilder bereit. Die endgültige Schuladresse muss vor dem physischen Druck bestätigt werden.

## Dauerhafte Pflege

Der vollständige Pflegebereich steht im normalen selbst gehosteten Profil bereit. Eine dauerhafte Vercel-Version mit Pflegebereich braucht einen autorisierten Projektzugang sowie einen persistenten Datenbank- und privaten Medienspeicher. Lokale Dateien einer Vercel Function sind nur für vorübergehende Verarbeitung geeignet. Dauerhaftes Hosting und die Freigabe echter Schulrouten bleiben separate Schritte.
