# Exposure Doctor

**Debug "empty exposure" in Flagsmith experiments, and A/B test how the debugging aid is presented.**
Toggle Wars (WeMakeDevs x Flagsmith), Track 01: Test Something Real.

- **Live demo:** https://matheysh.github.io/exposure-doctor/
- **Demo video:** https://youtu.be/GOXE-SyV0cc
- **Team:** _add names_

## The problem
An experiment runs, but nobody is counted in a variant ("empty exposure"). Causes are boring and silent: a mistyped flag key, the wrong environment key, a 0% split, no identity passed, an identity that changes per visit, a segment override, reading the flag before init finishes, an exposure event that never fires. Teams lose days guessing.

## The product
1. **Symptom triage:** pick what you see, get ranked likely causes, each with why / how to check / fix / code.
2. **Live probe:** paste a client-side environment key and a flag key. The probe calls the real Flagsmith API and samples 30 fresh identities, then reports what is actually served: rejected key, mistyped flag ("did you mean"), disabled flag, 0%/100% split, non-sticky assignment. A static code scanner cannot see these. "Try on a broken demo setup" runs it against a deliberately broken setup, no key needed.

## The experiment (pre-registered)
| | |
|---|---|
| Question | Does symptom-first triage get more people to a confirmed fix than the full checklist? |
| Flag | `triage_layout` (multivariate), control `symptom_first` 50%, `checklist` 50% |
| Unit | Identified visitor (stable UUID in localStorage) |
| Primary metric | `fix_confirmed`: visitor clicks "This fixed it" at least once (Occurrence, higher is better) |
| Decided before data | Metric, split and direction were fixed before any traffic. They were not changed afterwards. |
| Exposure | `getExperimentFlag("triage_layout")`, called once per page load right after `init` and `identify` finish |

## How Flagsmith is used (and why removing it breaks the app)
- **Multivariate flag + Experimentation:** the layout a visitor sees is decided only by Flagsmith. Without it the app has no variant to show.
- **Native SDK calls** (`@flagsmith/flagsmith` 12.6): `init({ enableEvents: true })`, `identify(stableId)`, `getExperimentFlag()` for exposure, `trackEvent("fix_confirmed")` for conversion, `flushEvents()` on `pagehide`.
- **Admin side:** flag, metric and experiment live in Flagsmith; results are read from the Experiments dashboard.
- **Flagsmith client API in the probe:** `GET /flags/` and `POST /identities/` to observe real bucketing.
- **Fallback:** if Flagsmith is unreachable the page uses a labelled local split, and those visits are not part of the experiment.

## The tool follows its own advice
Stable identity, flag read only after init and identify have finished, metric name matched exactly to the event, events flushed on page hide.

## Results
_Fill in from the Flagsmith Experiments dashboard before submitting: exposures per variant, fix rate per variant, win probability and interval. State the sample size. If the interval crosses zero, say the direction is suggestive but not conclusive._

## Limitations (honest)
- Small, self-selected traffic from a hackathon; effect sizes will be noisy.
- The conversion is self-reported ("This fixed it"), not verified.
- The cause catalog is hand-written from common Flagsmith pitfalls, not mined from real incidents.
- The live probe needs the API to allow browser requests with a client-side key; self-hosted setups may need the API URL changed.

## Run locally
```
node server.js        # http://localhost:3000, local backup log at /results.html
```
Put your client-side environment key in `docs/config.js`. The site itself is plain static files in `docs/` (served by GitHub Pages).

## Layout
- `docs/index.html`, `docs/app.js`: UI, Flagsmith wiring, both variants
- `docs/causes.js`: cause catalog and ranking
- `docs/probe.js`: live probe
- `server.js`, `docs/results.html`: optional local event log and analysis (z-test, permutation test)
