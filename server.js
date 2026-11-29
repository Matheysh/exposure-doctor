// Zero-dependency server: static files + event log + experiment analysis.
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = process.env.PORT || 3000;
const PUB = path.join(__dirname, "public");
const LOG = path.join(__dirname, "events.jsonl");
const MIME = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css" };

const readEvents = () =>
  fs.existsSync(LOG)
    ? fs.readFileSync(LOG, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l))
    : [];

const median = (a) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y), m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

// Standard normal CDF (Abramowitz-Stegun)
function phi(z) {
  const t = 1 / (1 + 0.2316419 * Math.abs(z));
  const d = 0.3989423 * Math.exp((-z * z) / 2);
  const p = d * t * (0.3193815 + t * (-0.3565638 + t * (1.781478 + t * (-1.821256 + t * 1.330274))));
  return z > 0 ? 1 - p : p;
}

function twoPropTest(x1, n1, x2, n2) {
  if (!n1 || !n2) return null;
  const p = (x1 + x2) / (n1 + n2), se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2));
  if (!se) return null;
  const z = (x1 / n1 - x2 / n2) / se;
  return { z, p: 2 * (1 - phi(Math.abs(z))) };
}

// Permutation test on difference of medians of time-to-fix.
function permMedianTest(a, b, iters = 5000) {
  if (a.length < 2 || b.length < 2) return null;
  const obs = Math.abs(median(a) - median(b)), all = [...a, ...b];
  let ge = 0;
  for (let i = 0; i < iters; i++) {
    for (let j = all.length - 1; j > 0; j--) {
      const k = Math.floor(Math.random() * (j + 1));
      [all[j], all[k]] = [all[k], all[j]];
    }
    if (Math.abs(median(all.slice(0, a.length)) - median(all.slice(a.length))) >= obs) ge++;
  }
  return { p: (ge + 1) / (iters + 1) };
}

function analyse(source) {
  const ev = readEvents().filter((e) => source === "all" || e.source === source);
  const byUid = {};
  for (const e of ev) {
    const u = (byUid[e.uid] ||= { variant: null, exposed: null, resolved: null, source: e.source });
    if (e.type === "exposure" && u.exposed === null) { u.exposed = e.t; u.variant = e.variant; }
    if (e.type === "resolved" && u.resolved === null) u.resolved = e;
  }
  const out = {};
  for (const v of ["symptom_first", "checklist"]) {
    const us = Object.values(byUid).filter((u) => u.variant === v && u.exposed !== null);
    const times = us.filter((u) => u.resolved).map((u) => u.resolved.ms);
    out[v] = { exposed: us.length, resolved: times.length, rate: us.length ? times.length / us.length : null, medianMs: median(times), times };
  }
  const a = out.symptom_first, b = out.checklist;
  // Empty-exposure check on our own experiment: the thing the tool diagnoses.
  const warnings = [];
  if (!a.exposed || !b.exposed) warnings.push("EMPTY EXPOSURE: a variant has zero exposed users. Open the Exposure Doctor on yourself.");
  return {
    source, variants: out, warnings,
    rateTest: twoPropTest(a.resolved, a.exposed, b.resolved, b.exposed),
    timeTest: permMedianTest(a.times, b.times),
    sources: [...new Set(readEvents().map((e) => e.source))],
  };
}

http.createServer((req, res) => {
  const url = new URL(req.url, "http://x");
  if (req.method === "POST" && url.pathname === "/api/event") {
    let body = "";
    req.on("data", (c) => { body += c; if (body.length > 1e4) req.destroy(); });
    req.on("end", () => {
      try {
        const e = JSON.parse(body);
        if (typeof e.type !== "string" || typeof e.uid !== "string") throw 0;
        fs.appendFileSync(LOG, JSON.stringify(e) + "\n");
        res.writeHead(204).end();
      } catch { res.writeHead(400).end(); }
    });
    return;
  }
  // Deliberately BROKEN mock Flagsmith API (for demo/testing the live probe offline):
  // the experiment flag is enabled but every identity gets "symptom_first" (0% split).
  if (url.pathname.startsWith("/mock/api/v1/")) {
    const feat = (n, v) => ({ feature: { name: n }, enabled: true, feature_state_value: v });
    res.writeHead(200, { "content-type": "application/json", "access-control-allow-origin": "*" });
    if (url.pathname.endsWith("/flags/")) return res.end(JSON.stringify([feat("triage_layout", "symptom_first"), feat("dark_mode", null)]));
    if (url.pathname.endsWith("/identities/")) return res.end(JSON.stringify({ flags: [feat("triage_layout", "symptom_first")] }));
  }
  if (url.pathname === "/api/results") {
    res.writeHead(200, { "content-type": "application/json" });
    return res.end(JSON.stringify(analyse(url.searchParams.get("source") || "all")));
  }
  const file = path.normalize(path.join(PUB, url.pathname === "/" ? "index.html" : url.pathname));
  if (!file.startsWith(PUB) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) return res.writeHead(404).end("Not found");
  res.writeHead(200, { "content-type": MIME[path.extname(file)] || "application/octet-stream" });
  fs.createReadStream(file).pipe(res);
}).listen(PORT, () => console.log(`Exposure Doctor on http://localhost:${PORT}`));
