# Abnahme der Demo

Die Screenshots zeigen fiktive Orte, Wege und Illustrationen. Aktuelle PNG-Dateien und A4-Druckvorlagen erzeugt der Pflegebereich unter `/admin/druck` aus der konfigurierten HTTPS-Adresse.

## Screenshots

| Ansicht | Abnahmebild |
| --- | --- |
| Startpunktauswahl | [Chromium Desktop](start-desktop.png) |
| Zielsuche | [iPhone-Emulation in WebKit](ziele-iphone.png) |
| Schritt 1 | [iPhone-Emulation in WebKit](fotoweg-iphone.png) |
| Ankunft | [iPhone-Emulation in WebKit](ankunft-iphone.png) |
| Pflegebereich | [Chromium Desktop](pflege-desktop.png), [320 CSS-Pixel in Chromium](pflege-handy.png), [iPhone-Emulation in WebKit](pflege-iphone.png) |
| Interne Entwurfsvorschau | [320 CSS-Pixel in Chromium](entwurf-handy.png) |

Die App wurde im Cloud-Browser geöffnet. Die Bildschirmgrößen und iPhone-Bedieneigenschaften sind emuliert. Der physische Scan, das Abgehen der Wege und der Test mit Erstklässler:innen erfolgen im [Vor-Ort-Termin](../vor-ort.md).

Eine Sicherung des laufenden Demo-Bestands wurde in einen getrennten Datenordner zurückgespielt. Ein separater Dienst hat Weg und Foto vor und nach einem Neustart korrekt ausgeliefert.

Der abschließende Lauf hatte 24 bestandene Prüfungen. Neun Tests wurden in Browserprofilen übersprungen, in denen dieselbe Prüfung bereits an anderer Stelle lief oder für die das Profil nicht vorgesehen war. Geprüft wurden auch die verzögerte Zielsuche, ein ausfallendes Bild, 200 % Zoom am Desktop und automatisierte WCAG-Regeln. Der Neuaufbau mit `npm ci`, Lint, Typprüfung und Produktions-Audit waren erfolgreich.
