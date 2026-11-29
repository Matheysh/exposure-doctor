(function () {
  const { FLAGSMITH_ENV_KEY, FLAG_KEY, VARIANTS } = window.CONFIG;
  const $ = (s) => document.querySelector(s);
  const LOCAL = ["localhost", "127.0.0.1"].includes(location.hostname);

  // Stable identity (the very bug our own tool warns about: don't change this per visit).
  const uid = (localStorage.ed_uid = localStorage.ed_uid || crypto.randomUUID());

  // Pre-registered metric: fix_confirmed (user clicked "This fixed it" at least once).
  const NATIVE = { resolved: "fix_confirmed" };
  const send = (type, extra = {}) => {
    if (state.source === "flagsmith" && NATIVE[type]) {
      try { flagsmith.trackEvent(NATIVE[type], { metadata: { cause: extra.cause, ms: extra.ms } }); flagsmith.flushEvents(); } catch (e) { console.warn(e); }
    }
    if (!LOCAL) return;
    const body = JSON.stringify({ type, uid, variant: state.variant, source: state.source, t: Date.now(), ...extra });
    navigator.sendBeacon ? navigator.sendBeacon("/api/event", new Blob([body], { type: "application/json" }))
      : fetch("/api/event", { method: "POST", body, keepalive: true });
  };

  const state = { variant: null, source: null, exposedAt: null, resolved: false };

  // Deterministic local bucketing, used ONLY when no Flagsmith key is configured.
  function localBucket(id) {
    let h = 0;
    for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return VARIANTS[h % VARIANTS.length];
  }

  async function resolveVariant() {
    if (FLAGSMITH_ENV_KEY && window.flagsmith) {
      try {
        // Await init BEFORE reading the flag or firing exposure (cause: read_before_init).
        await flagsmith.init({ environmentID: FLAGSMITH_ENV_KEY, enableEvents: true, cacheFlags: false });
        await flagsmith.identify(uid);
        // getExperimentFlag also records the exposure for the identified user.
        const v = flagsmith.getExperimentFlag(FLAG_KEY).value;
        if (VARIANTS.includes(v)) return { variant: v, source: "flagsmith" };
        console.warn("Flag value not recognised:", v, "keys:", Object.keys(flagsmith.getAllFlags()));
      } catch (e) {
        console.warn("Flagsmith init failed", e);
      }
    }
    return { variant: localBucket(uid), source: "local-fallback" };
  }

  // ---------- Shared cause card ----------
  function causeCard(c, opts = {}) {
    const el = document.createElement("details");
    el.className = "cause";
    if (opts.open) el.open = true;
    el.innerHTML = `
      <summary><span class="t">${c.title}</span>${opts.badge ? `<span class="badge">${opts.badge}</span>` : ""}</summary>
      <p><b>Why:</b> ${c.why}</p>
      <p><b>Check:</b> ${c.check}</p>
      <p><b>Fix:</b> ${c.fix}</p>
      <pre><code></code></pre>
      <div class="row">
        <button class="copy">Copy fix</button>
        <button class="done primary">This fixed it</button>
      </div>`;
    el.querySelector("code").textContent = c.code;
    el.querySelector(".copy").onclick = (e) => {
      navigator.clipboard?.writeText(c.code);
      e.target.textContent = "Copied";
      send("fix_copied", { cause: c.id, ms: Date.now() - state.exposedAt });
    };
    el.querySelector(".done").onclick = (e) => {
      if (state.resolved) return;
      state.resolved = true;
      e.target.textContent = "Logged, nice";
      send("resolved", { cause: c.id, ms: Date.now() - state.exposedAt });
      $("#thanks").hidden = false;
    };
    el.addEventListener("toggle", () => el.open && send("cause_opened", { cause: c.id }));
    return el;
  }

  // ---------- Variant A: symptom-first triage ----------
  function renderSymptomFirst(root) {
    root.innerHTML = `<h2>What do you see?</h2><div class="symptoms"></div><div id="result"></div>`;
    const wrap = root.querySelector(".symptoms");
    window.SYMPTOMS.forEach((s) => {
      const b = document.createElement("button");
      b.className = "symptom";
      b.innerHTML = `<b>${s.label}</b><small>${s.hint}</small>`;
      b.onclick = () => {
        send("symptom_selected", { symptom: s.id, ms: Date.now() - state.exposedAt });
        const res = root.querySelector("#result");
        res.innerHTML = `<h3>Likely causes, most likely first</h3>`;
        window.rankCauses(s.id).forEach((c, i) =>
          res.appendChild(causeCard(c, { open: i === 0, badge: i === 0 ? "most likely" : "" })));
        res.scrollIntoView({ behavior: "smooth" });
      };
      wrap.appendChild(b);
    });
  }

  // ---------- Variant B: full checklist ----------
  function renderChecklist(root) {
    root.innerHTML = `<h2>Empty-exposure checklist</h2>
      <p class="muted">Work top to bottom. Tick what you have ruled out.</p><ol class="checklist"></ol>`;
    const ol = root.querySelector(".checklist");
    [...window.CAUSES].sort((a, b) => b.weight - a.weight).forEach((c) => {
      const li = document.createElement("li");
      li.innerHTML = `<label><input type="checkbox"> <span>Ruled out</span></label>`;
      li.querySelector("input").onchange = (e) => send("checklist_tick", { cause: c.id, on: e.target.checked });
      li.appendChild(causeCard(c));
      ol.appendChild(li);
    });
  }

  async function main() {
    const { variant, source } = await resolveVariant();
    state.variant = variant;
    state.source = source;
    $("#debug").textContent = `identity ${uid.slice(0, 8)} · variant ${variant} · via ${source}`;
    if (source === "local-fallback") $("#banner").hidden = false;
    (variant === "checklist" ? renderChecklist : renderSymptomFirst)($("#app"));
    state.exposedAt = Date.now();
    // One exposure per identity, fired only after the variant is rendered.
    send("exposure");
  }
  addEventListener("pagehide", () => { try { window.flagsmith && flagsmith.flushEvents(); } catch {} });
  main();
  initProbe();

  // ---------- Live probe (product feature, shown in both variants) ----------
  function initProbe() {
    const el = $("#probe");
    el.innerHTML = `<details><summary><b>Test my Flagsmith setup live</b> <span class="badge">new</span></summary>
      <p class="muted">Queries the real Flagsmith API with your client-side key, samples 30 fresh identities and shows what is actually served. Nothing is stored except what Flagsmith itself does for identified requests.</p>
      <div class="form">
        <input id="pk" placeholder="Client-side environment key" autocomplete="off">
        <input id="pf" placeholder="Feature key, e.g. triage_layout">
        <input id="pb" value="https://edge.api.flagsmith.com/api/v1/" aria-label="API base URL">
        <div class="row"><button id="prun" class="primary">Run probe</button><button id="pdemo">Try on a broken demo setup</button></div>
      </div><div id="pout"></div></details>`;
    const run = async (cfg) => {
      const out = $("#pout"); out.textContent = "Probing…";
      send("probe_run", { demo: cfg.base === "mock:" });
      const rows = await window.runProbe(cfg);
      out.innerHTML = "";
      const icon = { fail: "✖", warn: "▲", pass: "✔" };
      rows.sort((a, b) => ({ fail: 0, warn: 1, pass: 2 }[a.level] - { fail: 0, warn: 1, pass: 2 }[b.level]));
      rows.forEach((r) => {
        const c = window.CAUSES.find((x) => x.id === r.cause);
        const d = document.createElement("div");
        d.className = "probe " + r.level;
        d.innerHTML = `<b>${icon[r.level]} ${c.title}</b><div></div>`;
        d.lastChild.textContent = r.detail;
        if (r.level !== "pass") d.appendChild(causeCard(c, { open: r.level === "fail" }));
        out.appendChild(d);
      });
    };
    $("#prun").onclick = () => run({ base: $("#pb").value, key: $("#pk").value.trim(), flag: $("#pf").value.trim() });
    $("#pdemo").onclick = () => run({ base: "mock:", key: "demo", flag: "triage_layout" });
  }
})();
