// Fill in your Flagsmith *client-side* environment key (public by design).
// Create a feature named "triage_layout" with a multivariate split:
//   control value "symptom_first" 50%, variation value "checklist" 50%.
window.CONFIG = {
  FLAGSMITH_ENV_KEY: "K9HGjvX2sSZ8cioqgzzWdz", // e.g. "Ab12Cd34..." ; empty => local fallback (clearly labelled in UI)
  FLAG_KEY: "triage_layout",
  VARIANTS: ["symptom_first", "checklist"],
};
