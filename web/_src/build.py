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
(dist / "app.js").write_text(app, encoding="utf-8")
build = hashlib.sha1(app.encode("utf-8")).hexdigest()[:10]

# Seite: Kopf und Markup uebernehmen, Namen tauschen
head_end = page.index("</head>")
head = page[:head_end]
body = page[head_end + len("</head>"):]
body = body[body.index("<main>") + len("<main>"):body.rindex("</main>")]
head = re.sub(r'<meta name="claude:search"[^>]*>\s*', "", head)
head = head.replace("<title>Seelennetz</title>", "<title>Spur</title>")
body = de_claude(body).replace("<h1>Seelennetz</h1>", "<h1>Spur</h1>")
left += [m.group(0) for m in re.finditer(r".{30}(Claude|Seelennetz).{30}", body)]

shell_css = (here / "shell.css").read_text(encoding="utf-8")
gate = (here / "gate.html").read_text(encoding="utf-8")
shim = (here / "shim.js").read_text(encoding="utf-8")

out = (head + "<style>\n" + shell_css + "</style>\n"
       + '<meta name="robots" content="noindex">\n<meta name="theme-color" content="#0b161c">\n</head>\n<body>\n'
       + gate + "\n<main hidden>" + body + "</main>\n"
       + '<nav class="tabs" id="tabs" aria-label="Bereiche" hidden>'
       + '<button type="button" data-go="heute" aria-current="true">Heute</button>'
       + '<button type="button" data-go="netz">Netz</button>'
       + '<button type="button" data-go="erkennen">Erkennen</button></nav>\n'
       + '<div class="toast" id="toast" role="status" hidden>Festgehalten</div>\n'
       + '<script src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/dist/umd/supabase.min.js"></script>\n'
       + "<script>window.SPUR_BUILD=" + repr(build) + ";</script>\n<script>\n" + shim + "</script>\n</body>\n</html>\n")
(dist / "index.html").write_text(out, encoding="utf-8")
print("build", build, "index", len(out), "app", len(app))
for x in left:
    print("REST:", x)
