import { baseUnitAmountSchema } from "@/core/shared";
import { phase5Fixture } from "./phase5";
import { captureIntent } from "@/core/transactions/intent";
import { transferForm } from "./phase4";
import { securityIntentSchema } from "@/core/security/intent";
import {
  createReviewContext,
  type SecurityEngineInput,
} from "@/core/security/engine";
// Offline synthetic evidence and separately declared form expectations only.
export async function phase6Fixture() {
  const f = await phase5Fixture(),
    now = new Date(f.simulation.timestamp);
  const intent = securityIntentSchema.parse(
    captureIntent(
      { ...transferForm, maximumFee: baseUnitAmountSchema.parse("100000") },
      now,
    ),
  );
  const input: SecurityEngineInput = {
    originalXdr: f.built.draft.unsignedXdr,
    intelligence: { simulation: f.simulation, report: f.report },
    intent,
    now,
    latestLedger: f.simulation.ledger,
    ledgerCloseTime: String(Math.floor(now.getTime() / 1000)),
    rpcVerified: true,
  };
  return { ...f, input, intent, context: createReviewContext(input) };
}
