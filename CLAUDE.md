# Briefkonnektor / Spur – Arbeitsregeln für Claude Code

## Zwei Produkte, ein Repo
| Pfad | Produkt | Status |
|---|---|---|
| `src/`, `api/`, `test/` | **Briefkonnektor** – MCP-Server (B2B, KI-neutral: Claude, ChatGPT, Gemini) | Grundgerüst, OAuth/DCR und Lettershop-Adapter offen |
| `web/` | **Spur** – Web-App (Testfassung): Notizbuch, in dem sich Impulse zu einem Netz verbinden | Testfassung für eingeladene Adressen |

`web/` enthielt bis Dezember 2026 **Flinkbrief** (Next.js, Stripe, Pingen). Florian hat Flinkbrief am 11.12.2026 beendet; der Code liegt im Git-Verlauf vor dem Spur-Commit.
Pro Auftrag nur eines der beiden Produkte anfassen. Doku: `README.md` (Konnektor), `web/README.md` (Spur).

## Immer auf Branch
Nie auf `main` arbeiten – Vercel deployt `main` automatisch live (Projekt `flinkbrief`, Root `web/`). Branch + Preview-URL, kein Merge ohne Florian.

## Spur (`web/`)
- `web/index.html` und `web/app.js` sind erzeugt. Quellen liegen in `web/_src/`, neu bauen mit `python3 web/_src/build.py web/_src/app-source.html`.
- `web/_src/app-source.html` ist der Stand des Claude-Artefakts „Seelennetz“. Neue Funktionen entstehen dort und werden übernommen.
- `web/api/ai.js` ist die einzige Server-Funktion. Sie liest `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `ANTHROPIC_API_KEY` aus den Vercel-Umgebungsvariablen. Nie Schlüssel in den Code schreiben.
- Datenbank: Supabase-Projekt `SPUR`, Tabellen `spur_docs`, `spur_testers`, `spur_usage`. Die alten Flinkbrief-Tabellen `orders` und `interest` liegen noch daneben.
- Einträge der Nutzer sind privat. Nie für Auswertungen, Tests oder Vertrieb lesen.
- Leitlinie: Bedienung schlank und einfach, bestes Ergebnis für den Nutzer, Genauigkeit ohne übertriebene Komplexität.
- Sprache: Deutsch, klar. Fragen im Roulette verständlich formulieren; das Journal ist direkt, aber alltagstauglich.
- Designsystem „Spur · Nacht" (Claude-Artefakt „Spur", Typ Design System): Werte in `web/_src/theme.css`, liegt als letzte Style-Schicht über den App-Styles. Farben der Zeichenflächen tauscht `build.py`. Neue Oberflächen nur mit diesen Werten bauen.
- Offen: Impressum/Datenschutz, eigener E-Mail-Versand für Anmelde-Links, eigene Domain.

## UNANTASTBAR ohne ausdrücklichen Auftrag von Florian
- `src/**` – Renderer und Carrier-Adapter des Konnektors
- `web/api/ai.js` – Prüfungen für Anmeldung, Tester-Liste und Tageslimit nicht lockern

## Konnektor-Arbeit (`src/`, `api/`)
Keine Design-Skills. Testen mit `npm test` (Mock-Carrier) und `npm run pingen:check`. Nüchtern, Tabellen, Code.
