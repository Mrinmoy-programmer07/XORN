import "server-only";
/** Canonical base64url encoding of exactly 32 random bytes. Never returned to clients. */
export function reviewSecret(
  value = process.env.XORN_REVIEW_SECRET,
): Buffer | null {
  if (!value || !/^[A-Za-z0-9_-]{43}$/.test(value)) return null;
  const bytes = Buffer.from(value, "base64url");
  return bytes.length === 32 && bytes.toString("base64url") === value
    ? bytes
    : null;
}
