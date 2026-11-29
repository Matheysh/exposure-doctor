// Live probe: tests a REAL Flagsmith environment (client key) for empty-exposure causes.
// Unlike a static code scan, it observes what the API actually serves.
(function () {
  const lev = (a, b) => {
    const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
    for (let j = 1; j <= b.length; j++) d[0][j] = j;
    for (let i = 1; i <= a.length; i++)
      for (let j = 1; j <= b.length; j++)
        d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    return d[a.length][b.length];
  };

  // In-browser broken demo setup (base === "mock:"): flag enabled, but every identity gets control (0% split).
  function mockApi(path) {
    const feat = (n, v) => ({ feature: { name: n }, enabled: true, feature_state_value: v });
    if (path.startsWith("flags/")) return { status: 200, body: [feat("triage_layout", "symptom_first"), feat("dark_mode", null)] };
    return { status: 200, body: { flags: [feat("triage_layout", "symptom_first")] } };
  }

  async function api(base, key, path, opts = {}) {
    if (base === "mock:") return mockApi(path);
    const r = await fetch(base + path, { ...opts, headers: { "X-Environment-Key": key, "content-type": "application/json" } });
    return { status: r.status, body: r.ok ? await r.json() : null };
  }
  const valueOf = (flags, name) => {
    const f = flags.find((x) => x.feature.name === name);
    return f ? { enabled: f.enabled, value: f.feature_state_value } : null;
  };

  // Returns [{cause, level: 'fail'|'warn'|'pass', detail}] using ids from causes.js
  window.runProbe = async function ({ base, key, flag, samples = 30 }) {
    const out = [];
    const add = (cause, level, detail) => out.push({ cause, level, detail });
    if (base !== "mock:") base = base.replace(/\/?$/, "/");

    let flags;
    try {
      const r = await api(base, key, "flags/");
      if (r.status === 401 || r.status === 403) return [{ cause: "wrong_env", level: "fail", detail: `Environment key rejected (HTTP ${r.status}). Key is invalid, or belongs to a different environment/project.` }];
      if (!r.body) return [{ cause: "wrong_env", level: "fail", detail: `Unexpected HTTP ${r.status} from ${base}flags/.` }];
      flags = r.body;
    } catch (e) {
      return [{ cause: "wrong_env", level: "fail", detail: "Network/CORS error reaching the Flagsmith API. Check the API URL (self-hosted?) and ad-blockers." }];
    }
    add("wrong_env", "pass", `Key accepted; environment serves ${flags.length} feature(s).`);

    const names = flags.map((f) => f.feature.name);
    const cur = valueOf(flags, flag);
    if (!cur) {
      const near = names.map((n) => [n, lev(n.toLowerCase(), flag.toLowerCase())]).sort((a, b) => a[1] - b[1])[0];
      add("wrong_key", "fail", `No feature named "${flag}" in this environment.` + (near && near[1] <= 4 ? ` Did you mean "${near[0]}"?` : ` Available: ${names.slice(0, 6).join(", ") || "none"}.`));
      return out;
    }
    add("wrong_key", "pass", `Feature "${flag}" exists.`);
    if (!cur.enabled) add("flag_disabled", "fail", "Feature exists but is DISABLED in this environment; multivariate values are not served.");
    else add("flag_disabled", "pass", "Feature is enabled.");

    // Anonymous evaluation = what you get when identify() is never called.
    add("no_identity", "warn", `Without an identity the environment default is served ("${cur.value}") to everyone. Split % only applies to identified users.`);

    // Sample synthetic identities to observe the real split.
    const counts = {};
    const ids = Array.from({ length: samples }, () => "probe-" + crypto.randomUUID());
    for (const id of ids) {
      const r = await api(base, key, "identities/", { method: "POST", body: JSON.stringify({ identifier: id }) });
      const v = valueOf(r.body?.flags || [], flag)?.value;
      counts[v] = (counts[v] || 0) + 1;
    }
    const kinds = Object.keys(counts);
    const summary = kinds.map((k) => `${k}: ${counts[k]}`).join(", ");
    if (kinds.length < 2) add("split_zero", "fail", `${samples} fresh identities ALL got "${kinds[0]}". The split is effectively 0%/100% (or a segment override wins). Observed: ${summary}.`);
    else {
      const minShare = Math.min(...Object.values(counts)) / samples;
      add("split_zero", minShare < 0.2 ? "warn" : "pass", `Observed split over ${samples} identities: ${summary}.`);
    }

    // Same identity twice must give the same value.
    const same = [];
    for (let i = 0; i < 2; i++) {
      const r = await api(base, key, "identities/", { method: "POST", body: JSON.stringify({ identifier: ids[0] }) });
      same.push(valueOf(r.body?.flags || [], flag)?.value);
    }
    add("unstable_identity", same[0] === same[1] ? "pass" : "fail", same[0] === same[1] ? "Same identity gets the same variant on repeat." : `Same identity got "${same[0]}" then "${same[1]}": assignment is not sticky.`);
    return out;
  };
})();
