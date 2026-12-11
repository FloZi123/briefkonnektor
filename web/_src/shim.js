/* Spur: Anmeldung, Speicher, KI, Sprache, Download. Stellt window.claude.use bereit, damit app.js unveraendert laeuft. */
(function () {
  var SB_URL = "https://viibykpoqbxksqyyrwni.supabase.co";
  var SB_KEY = "sb_publishable_8IWtZRAXAQoUTLS5NEVppA_bQ1OJPaB";
  var $ = function (id) { return document.getElementById(id); };
  var gate = $("gate"), main = document.querySelector("main"), tabs = $("tabs");
  var sb = null, session = null, started = false, checking = false;

  function say(t, err) { var m = $("gate-msg"); m.textContent = t || ""; m.className = err ? "gate-msg err" : "gate-msg"; }
  function showLogin() { gate.hidden = false; $("gate-form").hidden = false; $("gate-out").hidden = true; }

  if (!window.supabase || !window.supabase.createClient) { gate.hidden = false; say("Die Anmeldung konnte nicht geladen werden. Prüfe deine Verbindung und lade die Seite neu.", true); return; }
  sb = window.supabase.createClient(SB_URL, SB_KEY);

  /* ---------- Speicher ---------- */
  var cache = {}, loaded = {}, loading = {}, subs = {}, errs = {}, sig = {}, writes = 0;
  function snapDoc(id, data) { return { id: id, exists: data != null, data: function () { return data == null ? undefined : data; }, metadata: { fromCache: false, hasPendingWrites: false } }; }
  function emit(coll) { (subs[coll] || []).slice().forEach(function (fn) { try { fn(); } catch (e) { console.error(e); } }); }
  function load(coll, quiet) {
    return sb.from("spur_docs").select("id,data").eq("coll", coll).then(function (r) {
      if (r.error) throw r.error;
      if (quiet && writes > 0) return;
      var m = {}; (r.data || []).forEach(function (x) { m[x.id] = x.data; });
      var s = JSON.stringify(m), changed = s !== sig[coll] || !loaded[coll];
      cache[coll] = m; sig[coll] = s; loaded[coll] = true; if (changed) emit(coll);
    });
  }
  function sub(coll, fn, err) {
    (subs[coll] = subs[coll] || []).push(fn); if (err) (errs[coll] = errs[coll] || []).push(err);
    if (loaded[coll]) setTimeout(fn, 0);
    else if (!loading[coll]) loading[coll] = load(coll).catch(function (e) { loading[coll] = null; (errs[coll] || []).forEach(function (f) { try { f({ code: "unavailable", message: String(e && e.message || e) }); } catch (x) {} }); });
    return function () { subs[coll] = (subs[coll] || []).filter(function (f) { return f !== fn; }); };
  }
  function fail(e) { return { code: "unavailable", message: String(e && e.message || e) }; }
  function docRef(coll, id) {
    return {
      id: id, path: coll + "/" + id,
      set: function (data) {
        var copy = JSON.parse(JSON.stringify(data)); writes++;
        return sb.from("spur_docs").upsert({ user_id: session.user.id, coll: coll, id: id, data: copy, updated_at: new Date().toISOString() }, { onConflict: "user_id,coll,id" }).then(function (r) {
          writes--; if (r.error) throw fail(r.error);
          (cache[coll] = cache[coll] || {})[id] = copy; sig[coll] = JSON.stringify(cache[coll]);
        }, function (e) { writes--; throw fail(e); });
      },
      "delete": function () {
        writes++;
        return sb.from("spur_docs").delete().eq("coll", coll).eq("id", id).then(function (r) {
          writes--; if (r.error) throw fail(r.error);
          if (cache[coll]) { delete cache[coll][id]; sig[coll] = JSON.stringify(cache[coll]); }
        }, function (e) { writes--; throw fail(e); });
      },
      get: function () { return (loaded[coll] ? Promise.resolve() : load(coll)).then(function () { return snapDoc(id, cache[coll][id]); }); },
      onSnapshot: function (next, err) { return sub(coll, function () { next(snapDoc(id, (cache[coll] || {})[id])); }, err); }
    };
  }
  function query(coll, order, lim) {
    return {
      path: coll,
      orderBy: function (f, d) { return query(coll, { f: f, d: d === "desc" ? -1 : 1 }, lim); },
      limit: function (n) { return query(coll, order, n); },
      doc: function (id) { return docRef(coll, id || ("d" + Date.now().toString(36) + Math.random().toString(36).slice(2, 8))); },
      onSnapshot: function (next, err) {
        return sub(coll, function () {
          var m = cache[coll] || {}, docs = Object.keys(m).sort().map(function (id) { return snapDoc(id, m[id]); });
          if (order) docs.sort(function (a, b) { var x = a.data()[order.f], y = b.data()[order.f]; return (x > y ? 1 : x < y ? -1 : 0) * order.d; });
          if (lim) docs = docs.slice(0, lim);
          next({ docs: docs, size: docs.length, empty: !docs.length, metadata: { fromCache: false, hasPendingWrites: false }, docChanges: function () { return []; } });
        }, err);
      }
    };
  }
  var db = { doc: function (path) { var p = String(path).split("/"); return docRef(p[0], p.slice(1).join("/")); }, collection: function (c) { return query(String(c), null, 0); } };
  function refresh() { if (document.hidden || writes > 0) return; Object.keys(loaded).forEach(function (c) { load(c, true).catch(function () {}); }); }
  setInterval(refresh, 45000); document.addEventListener("visibilitychange", refresh);

  /* ---------- KI ---------- */
  function sample(prompt, opts) {
    return sb.auth.getSession().then(function (r) {
      var t = r.data && r.data.session && r.data.session.access_token;
      return fetch("/api/ai", { method: "POST", headers: { "Content-Type": "application/json", "Authorization": "Bearer " + t }, body: JSON.stringify({ prompt: String(prompt), tier: (opts && opts.modelTier) || "default" }) });
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (j) {
        if (!res.ok || typeof j.text !== "string") throw { code: j.code || "upstream_error", message: j.message || "" };
        return { text: j.text, truncated: false };
      });
    });
  }

  /* ---------- Sprache ---------- */
  function makeDictation() {
    var SR = window.SpeechRecognition || window.webkitSpeechRecognition; if (!SR) return null;
    var rec = null, state = "idle", hS = [], hP = [], hF = [], first = true;
    function set(s, reason) { state = s; hS.forEach(function (h) { try { h({ state: s, reason: reason }); } catch (e) {} }); }
    return {
      onState: function (h) { hS.push(h); return function () {}; }, onPartial: function (h) { hP.push(h); return function () {}; }, onFinal: function (h) { hF.push(h); return function () {}; },
      active: function () { return state !== "idle"; },
      start: function () {
        if (state !== "idle") return Promise.resolve();
        return new Promise(function (resolve, reject) {
          var done = false; rec = new SR(); rec.lang = "de-DE"; rec.continuous = true; rec.interimResults = true; set("starting");
          rec.onstart = function () { done = true; set("listening"); resolve(); };
          rec.onerror = function (e) { var c = e.error === "not-allowed" || e.error === "service-not-allowed" ? "not_granted" : e.error === "no-speech" || e.error === "aborted" ? "stopped" : "upstream_error"; if (!done) { done = true; reject({ code: c, message: e.error }); } rec._reason = c; };
          rec.onresult = function (e) {
            var part = "";
            for (var i = e.resultIndex; i < e.results.length; i++) { var r = e.results[i], t = r[0].transcript; if (r.isFinal) { t = t.trim(); if (t) { hF.forEach(function (h) { h({ text: (first ? "" : " ") + t }); }); first = false; } } else part += t; }
            hP.forEach(function (h) { h({ text: part }); });
          };
          rec.onend = function () { var why = rec && rec._reason; rec = null; hP.forEach(function (h) { h({ text: "" }); }); set("idle", why || "stopped"); };
          try { rec.start(); } catch (x) { done = true; set("idle", "upstream_error"); reject({ code: "upstream_error", message: String(x) }); }
        });
      },
      stop: function () { return new Promise(function (resolve) { if (!rec) return resolve(); var r = rec, prev = r.onend; r.onend = function () { prev(); resolve(); }; set("finishing"); try { r.stop(); } catch (e) { resolve(); } }); }
    };
  }

  /* ---------- Download ---------- */
  var downloads = { save: function (o) { try { var blob = o.data instanceof Blob ? o.data : new Blob([String(o.data)], { type: "text/plain;charset=utf-8" }), u = URL.createObjectURL(blob), a = document.createElement("a"); a.href = u; a.download = o.filename || "spur.txt"; document.body.appendChild(a); a.click(); a.remove(); setTimeout(function () { URL.revokeObjectURL(u); }, 4000); return Promise.resolve(); } catch (e) { return Promise.reject({ code: "upstream_error" }); } } };

  var caps = { db: db, sample: sample, dictation: makeDictation(), downloads: downloads };
  function use(name) { return Promise.resolve(caps[name] || null); }

  /* ---------- Drei Bereiche ---------- */
  function setView(v) {
    main.setAttribute("data-view", v);
    var B = tabs.querySelectorAll("button"); for (var i = 0; i < B.length; i++) B[i].setAttribute("aria-current", B[i].getAttribute("data-go") === v);
    try { localStorage.setItem("spur-view", v); } catch (e) {}
    window.scrollTo(0, 0); window.dispatchEvent(new Event("resize"));
  }
  function setupViews() {
    var map = [[".entry", "heute"], [".net", "heute netz"], ["#time-wrap", "netz"], [".charge", "heute netz"], ["#detail", "netz"], ["details.more", "netz"], ["#goals", "erkennen"], ["#tone", "erkennen"], ["#prof", "erkennen"], ["section.ausw", "erkennen"]];
    map.forEach(function (m) { var L = main.querySelectorAll(":scope > " + m[0]); for (var i = 0; i < L.length; i++) L[i].setAttribute("data-tab", m[1]); });
    var B = tabs.querySelectorAll("button"); for (var i = 0; i < B.length; i++) (function (b) { b.addEventListener("click", function () { setView(b.getAttribute("data-go")); }); })(B[i]);
    main.addEventListener("click", function (ev) { if (main.getAttribute("data-view") !== "erkennen") return; var t = ev.target.closest ? ev.target.closest(".links button:not(.cut), .themen button, #goal-list .txt") : null; if (t) setView("netz"); });
    var more = main.querySelector("details.more"), row = document.createElement("p"); row.className = "note acct";
    var out = document.createElement("button"); out.type = "button"; out.className = "mini"; out.textContent = "Abmelden"; out.addEventListener("click", function () { sb.auth.signOut(); });
    row.appendChild(document.createTextNode("Angemeldet als " + (session.user.email || "") + " ")); row.appendChild(out); if (more) more.appendChild(row);
    var count = $("count"), toast = $("toast"), last = parseInt(count ? count.textContent : "0", 10) || 0, timer = null;
    if (count && window.MutationObserver) new MutationObserver(function () { var n = parseInt(count.textContent, 10) || 0; if (last !== null && n > last && main.getAttribute("data-view") === "heute") { toast.hidden = false; clearTimeout(timer); timer = setTimeout(function () { toast.hidden = true; }, 2200); } last = n; }).observe(count, { childList: true, characterData: true, subtree: true });
    var v = "heute"; try { v = localStorage.getItem("spur-view") || "heute"; } catch (e) {}
    setView(v === "netz" || v === "erkennen" ? v : "heute");
  }

  /* ---------- Anmeldung ---------- */
  function enter() {
    if (started || checking || !session) return; checking = true; say("Einen Moment …");
    sb.rpc("spur_is_tester").then(function (r) {
      checking = false;
      if (r.error) { showLogin(); say("Die Anmeldung konnte nicht geprüft werden. Lade die Seite neu.", true); return; }
      if (!r.data) { gate.hidden = false; $("gate-form").hidden = true; $("gate-out").hidden = false; say((session.user.email || "Diese Adresse") + " ist für die Testfassung noch nicht freigeschaltet.", true); return; }
      started = true; window.SPUR_KEY = "spur-v1-" + session.user.id; window.claude = { use: use };
      gate.hidden = true; main.hidden = false; tabs.hidden = false;
      var s = document.createElement("script"); s.src = "app.js?v=" + (window.SPUR_BUILD || "1"); s.onload = setupViews; s.onerror = function () { main.hidden = true; gate.hidden = false; say("Die App konnte nicht geladen werden. Lade die Seite neu.", true); }; document.body.appendChild(s);
    }, function () { checking = false; showLogin(); say("Keine Verbindung. Lade die Seite neu.", true); });
  }
  sb.auth.onAuthStateChange(function (ev, s) {
    var had = !!session; session = s;
    setTimeout(function () { if (s) enter(); else if (started) location.reload(); else if (had || ev === "INITIAL_SESSION" || ev === "SIGNED_OUT") { showLogin(); } }, 0);
  });
  $("gate-form").addEventListener("submit", function (ev) {
    ev.preventDefault(); var email = $("gate-email").value.trim(), btn = $("gate-send"); if (!email) { $("gate-email").focus(); return; }
    btn.disabled = true; say("Der Link wird verschickt …");
    sb.auth.signInWithOtp({ email: email, options: { emailRedirectTo: location.origin + location.pathname } }).then(function (r) {
      btn.disabled = false;
      if (r.error) say(/rate|limit/i.test(r.error.message || "") ? "Gerade wurden zu viele Links angefordert. Versuch es in ein paar Minuten noch einmal." : "Der Link konnte nicht verschickt werden. Prüfe die Adresse und versuch es noch einmal.", true);
      else say("Der Anmelde-Link ist unterwegs an " + email + ". Öffne ihn auf diesem Gerät.");
    }, function () { btn.disabled = false; say("Keine Verbindung. Versuch es noch einmal.", true); });
  });
  $("gate-signout").addEventListener("click", function () { sb.auth.signOut(); });
})();
