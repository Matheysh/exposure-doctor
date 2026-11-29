# Exposure Doctor (Valhiem, Track 1: A/B test with Flagsmith)

Debugging aid for "empty exposure" (experiment runs, nobody counted in a variant), plus a real A/B test of how the aid is presented.

- **A · symptom_first**: pick a symptom, get ranked likely causes with fixes.
- **B · checklist**: the full list of causes, worked top to bottom.
- Primary metric: time from exposure to "This fixed it". Secondary: share of exposed users who reach a fix.

**Live demo:** https://nambertjones.github.io/exposure-doctor/

Hosted statically on GitHub Pages. The experiment data lives in Flagsmith (Experiments dashboard). The local `server.js` event log and `/results.html` only work when you run the app locally.

## Run
1. Flagsmith: create feature `triage_layout`, multivariate, control value `symptom_first` 50% and variation value `checklist` 50%. Enable it.
2. Put the environment's client-side key in `docs/config.js` (`FLAGSMITH_ENV_KEY`).
3. `node server.js` then open http://localhost:3000 (results at `/results.html`).

Without a key the app uses a clearly labelled local fallback split; the results page defaults to `flagsmith` traffic only, so fallback data never counts as the experiment.

Events are appended to `events.jsonl`. Analysis is a two-proportion z-test on fix rate and a permutation test on median time-to-fix, using each identity's first exposure.

## How we use Flagsmith (native Experimentation)
- `flagsmith.init({ enableEvents: true })`, then `identify(stableUuid)`.
- `getExperimentFlag("triage_layout")` records the exposure after the variant resolves.
- Pre-registered metric: `trackEvent("fix_confirmed")` (user clicked "This fixed it" at least once), flushed immediately and on `pagehide`.
- Primary results come from the Flagsmith Experiments dashboard; `/results.html` is our own backup log for cross-checking.

## Live probe (what makes this different from a static code scanner)
"Test my Flagsmith setup live" calls the real Flagsmith API with a client key, samples 30 fresh identities and reports what is actually served: invalid key, mistyped flag key (with "did you mean"), disabled flag, 0%/100% split, non-sticky assignment. "Try on a broken demo setup" runs it against a deliberately broken mock API.
