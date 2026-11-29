# Paste-ready submission text

**Project name:** Exposure Doctor

**Track:** 01, Test Something Real

**One-liner:** Find why your A/B test shows zero users in a variant, and fix it, with a live probe of your real Flagsmith setup. We A/B tested how to present that help.

**Repo:** https://github.com/Matheysh/exposure-doctor
**Live app:** https://matheysh.github.io/exposure-doctor/
**Demo video:** https://youtu.be/GOXE-SyV0cc

**Problem:** Experiments often run with "empty exposure": nobody is counted in a variant. Causes are silent (wrong flag key, wrong environment, 0% split, identity not passed, unstable identity, flag read before init) and teams lose days guessing.

**What we built:** A symptom-first triage page with ranked causes and copy-paste fixes, plus a live probe that calls the real Flagsmith API with your client key, samples 30 fresh identities, and reports what is actually served.

**How Flagsmith is used:** Multivariate flag `triage_layout` (50/50) decides which layout each visitor sees. Native Experimentation SDK calls: `enableEvents`, `identify`, `getExperimentFlag` (exposure), `trackEvent("fix_confirmed")` (conversion). Experiment and primary metric are defined and read in the Flagsmith dashboard. Remove Flagsmith and there is no variant to show.

**The experiment:** Symptom-first triage vs full checklist. Primary metric `fix_confirmed` (visitor confirms a fix at least once), chosen before any data.

**What we learned:** (paste from README Results once the dashboard has data; state the sample size and whether the interval crosses zero)

**Limitations:** Small self-selected hackathon traffic, self-reported conversion, hand-written cause catalog.
