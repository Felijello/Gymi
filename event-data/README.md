# Lehrerkürzel

`teacher-codes.json` enthält ausschließlich bestätigte Zuordnungen von Namen zu Kürzeln aus dem [öffentlichen Lehrer:innenteam des Gymnasiums Neusiedl](https://www.gymnasium-neusiedl.at/lehrerinnenteam/), abgeglichen am 17. Dezember 2026. Nicht eindeutig bestätigte Zuordnungen bleiben aus.

Docker Compose bindet diesen Ordner serverseitig und schreibgeschützt ein. Für einen Betrieb ohne Compose wird die Datei als `teacher-codes.json` in das konfigurierte `APP_DATA_DIR` kopiert. Sie enthält keine Raumzuweisungen, Termine oder Kontaktdaten. Die Einstellungen für die Sichtbarkeit des Elternsprechtags werden dadurch nicht geändert.
