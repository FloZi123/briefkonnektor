# Spur (Web-App, Testfassung)

Persoenliches Notizbuch, in dem sich Impulse zu einem Netz verbinden: Journal, Moment, Roulette, Ziele, Auswertung.
Ersetzt in diesem Verzeichnis die fruehere Flinkbrief-App (im Git-Verlauf weiter vorhanden).

## Aufbau
| Datei | Zweck |
|---|---|
| `index.html` | Anmeldung, Speicher-/KI-Anbindung, drei Bereiche (Heute, Netz, Erkennen). Erzeugt, nicht von Hand aendern |
| `app.js` | Die App selbst. Erzeugt aus `_src/app-source.html` |
| `api/ai.js` | KI-Anfragen: prueft Supabase-Anmeldung, Tester-Liste, Tageslimit, ruft Anthropic |
| `_src/` | Quellen und `build.py` (wird nicht ausgeliefert) |

Neu bauen: `python3 web/_src/build.py web/_src/app-source.html`, danach `web/_src/dist/index.html` und `app.js` nach `web/` kopieren.
`app-source.html` ist der Stand des Claude-Artefakts "Seelennetz"; neue Funktionen entstehen dort und werden hierher uebernommen.

## Betrieb
- Vercel-Projekt `flinkbrief` (Root `web/`), Umgebungsvariablen: `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY`
- Supabase-Projekt `SPUR`: Tabellen `spur_docs` (Eintraege je Nutzer, RLS), `spur_testers` (Einladungsliste), `spur_usage` (Tageslimit)
- Tester freischalten: `insert into spur_testers (email) values ('adresse@beispiel.de');` (klein geschrieben)
- Anmeldung per E-Mail-Link; die App-Adresse muss in Supabase unter Authentication > URL Configuration stehen

## Offen vor einer oeffentlichen Fassung
Impressum und Datenschutzerklaerung, eigener E-Mail-Versand fuer Anmelde-Links, eigene Domain, Designsystem.
