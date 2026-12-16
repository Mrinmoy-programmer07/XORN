import type { IntentSnapshot } from "./intent";
import type { SupportedAsset } from "@/core/stellar/assets";
export type DraftStatus =
  | "CREATED"
  | "VALIDATED"
  | "BUILT"
  | "SIMULATING"
  | "SIMULATED"
  | "SIMULATION_FAILED"
  | "RESTORE_REQUIRED"
  | "UNSUPPORTED"
  | "EXPIRED"
  | "INVALIDATED";
export interface TransactionDraft {
  id: string;
  intentId: string;
  network: "TESTNET";
  sourceAccount: string;
  recipient: string;
  asset: SupportedAsset;
  amount: string;
  unsignedXdr: string;
  hash: string;
  accountSequence: string;
  transactionSequence: string;
  createdAt: string;
  expiresAt: string;
  timeBounds: { minTime: string; maxTime: string };
  preliminaryFee: string;
  status: DraftStatus;
}
export interface BuildResult {
  intent: IntentSnapshot;
  draft: TransactionDraft;
}
