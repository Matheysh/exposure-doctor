# Submission checklist (deadline 8:00 PM IST, Nov 29)

## Required by the rules
- [ ] Public GitHub repo: https://github.com/NambertJones/exposure-doctor (done)
- [ ] README with setup steps and how Flagsmith is used (done; add video link, team, results)
- [ ] Short demo video of the working project
- [ ] Every team member registered with a WeMakeDevs account
- [ ] One submission per team, ownership agreed

## Before you record (10 min)
1. Open the live site in a fresh window. Debug line must say `via flagsmith`.
2. Flagsmith dashboard: Experiments tab shows the experiment **Running**.
3. Have the repo README open in a second tab.

## Video script (about 2:30)
**0:00 Problem (20s)**
"You launch an A/B test and the dashboard shows zero users in a variant. Wrong flag key, wrong environment, a 0% split, identity not passed. Teams lose days guessing. We built Exposure Doctor to find the cause fast."

**0:20 The product (45s)**
- Show symptom-first page: click "Everyone lands in control". Show ranked causes and a fix with code. Click "Copy fix".
- Open "Test my Flagsmith setup live". Click "Try on a broken demo setup". Point at: 30 fresh identities all got the same variant, split is 0%.
- (Optional) paste the real key and flag `triage_layout`, run it, show a healthy 50/50 result.

**1:05 Flagsmith's role (45s)**
- Dashboard: multivariate flag `triage_layout`, 50/50.
- Metric `fix_confirmed`, experiment running, primary metric set before any data.
- Repo `docs/app.js`: `getExperimentFlag` for exposure, `trackEvent("fix_confirmed")` for conversion, stable identity.
- "Delete Flagsmith and there is no variant to show."

**1:50 What we learned (30s)**
- Show the Experiments results: exposures per variant, fix rate. Say the sample size out loud.
- If not conclusive: "Direction is X, but the interval is wide, so we would keep it running before rolling out."

**2:20 Close (10s)**
"The product is a debugging aid. The experiment is about how to present it. Live link in the README."

## Do not
- Do not claim a winner the data does not support.
- Do not click "This fixed it" repeatedly to fake data. Judges penalize synthetic results.
- Do not change the metric after seeing results.

## Getting real traffic today
Post the live link to your team chat, college and dev communities, the hackathon Discord, and ask each person to try one symptom and click "This fixed it" only if it genuinely applies. Aim for a few hundred identified sessions; report the real number.
