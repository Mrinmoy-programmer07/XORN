import { createHash } from "node:crypto";
const sets = new Set([
  "expectedRecipients",
  "permittedContracts",
  "permittedAuthorizationActions",
  "allowedRecipients",
  "allowedAssets",
  "allowedContracts",
  "allowedAuthorizationActions",
  "requiredCoverage",
]);
export function canonicalize(value: unknown, key = ""): string {
  if (typeof value === "number" && !Number.isFinite(value))
    throw new Error("Non-finite canonical number.");
  if (value === null || typeof value !== "object") {
    const json = JSON.stringify(value);
    if (json === undefined) throw new Error("Non-JSON canonical value.");
    return json;
  }
  if (Array.isArray(value)) {
    const rows = value.map((v) => canonicalize(v));
    if (sets.has(key)) rows.sort();
    return `[${rows.join(",")}]`;
  }
  const entries = Object.entries(value)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalize(v, k)}`).join(",")}}`;
}
export const fingerprint = (value: unknown) =>
  createHash("sha256").update(canonicalize(value), "utf8").digest("hex");
