import type {
  AssetMovement,
  AuthorizationNode,
  DiagnosticEvent,
} from "./analysis";
import type { StellarNetwork } from "./shared";

export type SimulationStatus =
  "SUCCESS" | "FAILED" | "RESTORE_REQUIRED" | "UNSUPPORTED" | "UNAVAILABLE";

interface SimulationBase {
  network: StellarNetwork;
  limitations: readonly string[];
  diagnostics: readonly DiagnosticEvent[];
}

/** Application-owned normalized union; this does not model an unverified RPC response. */
export type SimulationResult = SimulationBase &
  (
    | {
        status: "SUCCESS";
        ledger: number;
        movements: readonly AssetMovement[];
        authorizations: readonly AuthorizationNode[];
      }
    | { status: "FAILED"; ledger?: number; reason: string }
    | { status: "RESTORE_REQUIRED"; ledger?: number; reason: string }
    | { status: "UNSUPPORTED"; reason: string }
    | { status: "UNAVAILABLE"; reason: string }
  );
