"""Baut die Web-Fassung (dist/index.html, dist/app.js) aus der Artefakt-Datei des Seelennetzes."""
import re, sys, hashlib, pathlib

src = pathlib.Path(sys.argv[1]).read_text(encoding="utf-8")
here = pathlib.Path(__file__).parent
dist = here / "dist"
dist.mkdir(exist_ok=True)

i = src.rindex("<script>"); j = src.rindex("</script>")
app = src[i + 8:j]
page = src[:i]

def de_claude(t):
    t = t.replace("Ohne deine Claude-Erlaubnis", "Ohne KI-Zugang")
    t = re.sub(r'(?<=[">(])Claude ', "Die KI ", t)
    t = re.sub(r'(?<=[.!?…] )Claude ', "Die KI ", t)
    t = t.replace(" Claude ", " die KI ").replace("Claude-", "KI-").replace(" Claude.", " die KI.").replace(" Claude,", " die KI,")
    return t

app = de_claude(app)
app = app.replace("Gespeichert bei diesem Artefakt, nur für dich lesbar", "In deinem Konto gespeichert")
app = app.replace("Nur in diesem Browser gespeichert", "Nicht verbunden. Einträge liegen vorerst nur in diesem Browser")
left = [m.group(0) for m in re.finditer(r".{30}Claude.{30}", app)]
# Designsystem „Spur · Nacht": Farben und Schrift der Zeichenflaechen
goal_old = 'else if (n.item.g) { ctx.strokeStyle = "#d9b760"; ctx.fillStyle = "#d9b760";'
if goal_old in app:
    app = app.replace(goal_old, 'else if (n.item.g) { ctx.strokeStyle = "#7fc8a9"; ctx.fillStyle = "#7fc8a9";')
else:
    print("REST: Ziel-Farbe im Netz nicht gefunden")
for a, b in (("#d9b760", "#f2b544"), ("#8fa3a8", "#9aa3af"), ("#e6ece8", "#e8eaed"), ("#27404a", "#3a4453"), ("#11222a", "#171b22"), ("#9fc3cc", "#6b7a8f"), ("Karla, sans-serif", "Manrope, sans-serif")):
    app = app.replace(a, b)
(dist / "app.js").write_text(app, encoding="utf-8")
build = hashlib.sha1(app.encode("utf-8")).hexdigest()[:10]

# Seite: Kopf und Markup uebernehmen, Namen tauschen
head_end = page.index("</head>")
head = page[:head_end]
body = page[head_end + len("</head>"):]
body = body[body.index("<main>") + len("<main>"):body.rindex("</main>")]
head = re.sub(r'<meta name="claude:search"[^>]*>\s*', "", head)
head = head.replace("<title>Seelennetz</title>", "<title>Spur</title>")
head, nfont = re.subn(r'<link href="https://fonts\.googleapis\.com/css2\?[^"]*" rel="stylesheet">', '<link href="https://fonts.googleapis.com/css2?family=Manrope:wght@400;500;600;700&display=swap" rel="stylesheet">', head)
if nfont != 1:
    print("REST: Schrift-Link nicht ersetzt")
body = de_claude(body).replace("<h1>Seelennetz</h1>", "<h1>Spur</h1>")
left += [m.group(0) for m in re.finditer(r".{30}(Claude|Seelennetz).{30}", body)]

shell_css = (here / "shell.css").read_text(encoding="utf-8")
theme_css = (here / "theme.css").read_text(encoding="utf-8")
gate = (here / "gate.html").read_text(encoding="utf-8")
def tab(go, name, icon, cur=""):
    return ('<button type="button" data-go="' + go + '"' + cur + '><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' + icon + '</svg>' + name + '</button>')
shim = (here / "shim.js").read_text(encoding="utf-8")

out = (head + "<style>\n" + shell_css + "</style>\n"
       + '<meta name="robots" content="noindex">\n<meta name="theme-color" content="#0E1116">\n</head>\n<body>\n'
       + gate + "\n<main hidden>" + body + "</main>\n<style>\n" + theme_css + "</style>\n"
       + '<nav class="tabs" id="tabs" aria-label="Bereiche" hidden>'
       + tab("heute", "Heute", '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2"/>', ' aria-current="true"')
       + tab("netz", "Netz", '<circle cx="6" cy="7" r="2.5"/><circle cx="18" cy="9" r="2.5"/><circle cx="11" cy="18" r="2.5"/><path d="M8.3 8l7.3 .7M7 9.3l3 6.4M16.6 11l-4.2 5"/>')
       + tab("erkennen", "Erkennen", '<path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.5"/>')
       + '</nav>\n'
       + '<div class="toast" id="toast" role="status" hidden>Festgehalten</div>\n'
       + '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>\n'
       + "<script>window.SPUR_BUILD=" + repr(build) + ";</script>\n<script>\n" + shim + "</script>\n</body>\n</html>\n")
(dist / "index.html").write_text(out, encoding="utf-8")
print("build", build, "index", len(out), "app", len(app))
for x in left:
    print("REST:", x)
