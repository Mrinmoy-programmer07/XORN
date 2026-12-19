export function advisoryMessage(report) {
  switch (report.verdict) {
    case "NO_FLAGS":
      return "No detected flags within supported scope. This is not approval or a safety guarantee; present exact payload and evidence for independent user review.";
    case "WARNING":
      return "Warnings require review; do not treat this as verification.";
    case "HIGH_RISK":
      return "High-risk findings detected. Stop the proposed workflow and present findings.";
    case "INCONCLUSIVE":
      return "Required evidence is missing or unsupported. Obtain new supported analysis; never infer safety.";
    case "SIMULATION_FAILED":
      return "Simulation failed. Show actual diagnostics without guessing contract-specific causes.";
    default:
      throw new Error(
        "Unsupported verdict; no positive decision is available.",
      );
  }
}
