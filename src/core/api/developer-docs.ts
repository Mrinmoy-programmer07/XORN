export const developerEndpoints = [
  {
    id: "health",
    method: "GET",
    path: "/api/v1/health",
    description: "API availability and actual Testnet RPC readiness.",
    request: "No body.",
    response:
      "apiVersion, network, available, readiness, timestamp, boundary, limitations",
    errors: "429; unavailable RPC is reported in readiness.",
  },
  {
    id: "capabilities",
    method: "GET",
    path: "/api/v1/capabilities",
    description: "Supported envelopes, operations, assets, rules and limits.",
    request: "No body.",
    response:
      "engineVersion, ruleSetVersion, rules, limits, limitations, boundary",
    errors: "429, 500 invalid server configuration.",
  },
  {
    id: "decode",
    method: "POST",
    path: "/api/v1/decode",
    description:
      "Structural decoding; signatures are retained but not verified.",
    request:
      "Required: xdr (bounded Base64). Optional: network (TESTNET only).",
    response:
      "transaction: hash, source, sequence, operations, signatures, coverage; boundary",
    errors: "400 malformed/unsupported XDR or network; 413 size; 429 quota.",
  },
  {
    id: "simulate",
    method: "POST",
    path: "/api/v1/simulate",
    description:
      "Real recording-mode simulation of a supported unsigned native SAC transfer.",
    request: "Required: xdr. Optional: network (TESTNET only).",
    response:
      "simulation status, exact fees, prepared unsigned payload, requested auth, diagnostics, ledger; boundary",
    errors:
      "400 signed/invalid input; 413 size; 429 quota. FAILED/RESTORE_REQUIRED/UNAVAILABLE are domain outcomes.",
  },
  {
    id: "analyze",
    method: "POST",
    path: "/api/v1/analyze",
    description:
      "Existing simulation, intelligence and deterministic independent-intent review.",
    request:
      "Required: xdr and independent intent (schema 1.1). Optional: network and restrictive policy.",
    response:
      "report, simulation, intelligence, boundary. No eligibility, wallet context or authenticated artifact.",
    errors:
      "400 invalid intent/policy/signed XDR; 413 size; 429 quota; 503 upstream failure. HIGH_RISK and INCONCLUSIVE are valid results.",
  },
] as const;
export type DeveloperEndpoint = (typeof developerEndpoints)[number]["id"];
