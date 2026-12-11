// Spur: KI-Anfragen. Prueft Anmeldung (Supabase), Tester-Liste und Tageslimit, ruft dann die Anthropic-API.
const MODELS = { quick: "claude-haiku-5-5", default: "claude-sonnet-5-5", complex: "claude-sonnet-5-5" };
const DAILY_LIMIT = 200;
const MAX_PROMPT = 120000;

function serviceHeaders(service, extra) {
  const h = Object.assign({ apikey: service }, extra || {});
  if (service.startsWith("eyJ")) h.Authorization = "Bearer " + service;
  return h;
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") return res.status(405).json({ code: "invalid_argument" });

  const url = process.env.SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const key = process.env.ANTHROPIC_API_KEY;
  if (!url || !service) return res.status(503).json({ code: "unavailable" });

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  if (!token) return res.status(401).json({ code: "not_signed_in" });

  try {
    const ur = await fetch(url + "/auth/v1/user", { headers: { apikey: service, Authorization: "Bearer " + token } });
    if (!ur.ok) return res.status(401).json({ code: "not_signed_in" });
    const user = await ur.json();
    const email = String(user.email || "").toLowerCase();
    if (!user.id || !email) return res.status(401).json({ code: "not_signed_in" });

    const tr = await fetch(url + "/rest/v1/spur_testers?select=email&email=eq." + encodeURIComponent(email), { headers: serviceHeaders(service) });
    const testers = tr.ok ? await tr.json() : [];
    if (!Array.isArray(testers) || !testers.length) return res.status(403).json({ code: "not_granted" });

    const body = req.body && typeof req.body === "object" ? req.body : {};
    const prompt = typeof body.prompt === "string" ? body.prompt : "";
    if (!prompt || prompt.length > MAX_PROMPT) return res.status(400).json({ code: "invalid_argument" });
    const model = MODELS[typeof body.tier === "string" ? body.tier : "default"] || MODELS.default;

    if (!key) return res.status(503).json({ code: "unavailable", message: "KI-Schluessel fehlt" });

    const lr = await fetch(url + "/rest/v1/rpc/spur_count_call", {
      method: "POST",
      headers: serviceHeaders(service, { "Content-Type": "application/json" }),
      body: JSON.stringify({ p_user: user.id, p_limit: DAILY_LIMIT }),
    });
    if (!lr.ok) return res.status(503).json({ code: "unavailable" });
    if ((await lr.json()) === false) return res.status(429).json({ code: "rate_limited" });

    const ar = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model, max_tokens: 2500, messages: [{ role: "user", content: prompt }] }),
    });
    if (!ar.ok) {
      console.error("anthropic status", ar.status);
      return res.status(502).json({ code: ar.status === 429 || ar.status === 529 ? "rate_limited" : "upstream_error" });
    }
    const out = await ar.json();
    const text = Array.isArray(out.content) ? out.content.filter((c) => c.type === "text").map((c) => c.text).join("") : "";
    return res.status(200).json({ text });
  } catch (e) {
    console.error("ai error", e && e.message);
    return res.status(502).json({ code: "upstream_error" });
  }
}
