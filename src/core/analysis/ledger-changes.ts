import { StrKey, xdr } from "@stellar/stellar-sdk/base";
import type { AnalysisAsset, BalanceDifference } from "@/core/analysis";
import type { SimulationResult } from "@/core/simulation";
import { readEvidence } from "./bound";
export function analyzeLedgerChanges(
  sim: SimulationResult,
  assets: readonly AnalysisAsset[],
  references: readonly string[],
) {
  const differences: BalanceDifference[] = [],
    limitations: string[] = [];
  let unsupported = 0;
  const native = assets.find((a) => a.identity.kind === "NATIVE");
  if (sim.status !== "SUCCESS" || sim.evidence.stateChanges === null || !native)
    return {
      differences,
      unsupported,
      available: false,
      limitations: [
        "Usable native balance before/after evidence is unavailable.",
      ],
    };
  const seen = new Set<string>();
  for (const [i, change] of sim.evidence.stateChanges.entries())
    try {
      if (!change.beforeXdr || !change.afterXdr)
        throw new Error(
          "Missing before or after state; creation/deletion is not treated as a zero balance.",
        );
      const key = readEvidence(change.keyXdr, (b) => xdr.LedgerKey.fromXdr(b));
      const before = readEvidence(change.beforeXdr, (b) =>
          xdr.LedgerEntry.fromXdr(b),
        ),
        after = readEvidence(change.afterXdr, (b) =>
          xdr.LedgerEntry.fromXdr(b),
        );
      if (
        key.type !== "account" ||
        before.data.type !== "account" ||
        after.data.type !== "account"
      )
        throw new Error(
          "Only native account ledger balances are implemented; trustlines and contract storage remain unsupported.",
        );
      const account = StrKey.encodeEd25519PublicKey(
        key.account.accountId.ed25519.toBytes(),
      );
      const old = before.data.account,
        newer = after.data.account;
      if (
        old.accountId.toXdr("base64") !==
          key.account.accountId.toXdr("base64") ||
        newer.accountId.toXdr("base64") !==
          key.account.accountId.toXdr("base64") ||
        old.balance < 0n ||
        newer.balance < 0n
      )
        throw new Error("Ledger identity or native balance is invalid.");
      if (seen.has(account))
        throw new Error(
          "Duplicate state-change evidence for one account is ambiguous.",
        );
      seen.add(account);
      differences.push({
        id: `${references[i]}:balance`,
        asset: native,
        account,
        before: old.balance.toString(),
        after: newer.balance.toString(),
        delta: (newer.balance - old.balance).toString(),
        evidence: [references[i]!],
      });
    } catch (error) {
      unsupported++;
      if (limitations.length < 12)
        limitations.push(
          error instanceof Error ? error.message : "Malformed ledger state.",
        );
    }
  return { differences, unsupported, available: true, limitations };
}
