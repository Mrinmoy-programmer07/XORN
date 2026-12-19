import { z } from "zod";
import { publicAccountSchema } from "./input";
import { transactionHashSchema } from "./execution-model";
export const activityRecordSchema = z.strictObject({
  hash: transactionHashSchema,
  source: publicAccountSchema,
  network: z.literal("TESTNET"),
  submittedAt: z.iso.datetime(),
  status: z.enum([
    "SUBMITTING",
    "PENDING_CONFIRMATION",
    "CONFIRMED",
    "FAILED",
    "UNKNOWN_OUTCOME",
    "NOT_FOUND",
    "UNKNOWN",
    "RPC_UNAVAILABLE",
  ]),
  reviewId: z.uuid(),
  ledger: z.number().int().positive().nullable(),
});
export type ActivityRecord = z.infer<typeof activityRecordSchema>;
const key = (source: string) =>
  `xorn.activity.TESTNET.${publicAccountSchema.parse(source)}`;
export function readActivity(source: string): ActivityRecord[] {
  try {
    const raw = localStorage.getItem(key(source));
    if (!raw || raw.length > 100000) return [];
    return z
      .array(activityRecordSchema)
      .max(100)
      .parse(JSON.parse(raw))
      .filter((r) => r.source === source);
  } catch {
    return [];
  }
}
export function saveActivity(input: ActivityRecord) {
  const record = activityRecordSchema.parse(input);
  try {
    const records = readActivity(record.source).filter(
      (r) => r.hash !== record.hash,
    );
    localStorage.setItem(
      key(record.source),
      JSON.stringify([record, ...records].slice(0, 100)),
    );
    window.dispatchEvent(new Event("xorn:activity"));
  } catch {
    /* Tracking remains available in memory if browser storage is unavailable. */
  }
}
export function clearActivity(source: string) {
  try {
    localStorage.removeItem(key(source));
    window.dispatchEvent(new Event("xorn:activity"));
  } catch {
    /* Storage may be disabled. */
  }
}
