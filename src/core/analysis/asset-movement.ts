import type { AssetMovement, BalanceDifference } from "@/core/analysis";
export function corroborateMovements(
  input: readonly AssetMovement[],
  differences: readonly BalanceDifference[],
  reliableState: boolean,
) {
  const movements = input.map((movement) => ({
    ...movement,
    evidence: [...movement.evidence],
  }));
  const expected = new Map<string, bigint>(),
    inconsistencies: string[] = [];
  const key = (contract: string, account: string) => `${contract}:${account}`;
  for (const movement of movements) {
    const amount = BigInt(movement.amount);
    const from = key(movement.asset.contractId, movement.from),
      to = key(movement.asset.contractId, movement.to);
    expected.set(from, (expected.get(from) ?? 0n) - amount);
    expected.set(to, (expected.get(to) ?? 0n) + amount);
  }
  const observed = new Map(
    differences.map((d) => [key(d.asset.contractId, d.account), d]),
  );
  for (const [k, delta] of expected) {
    const state = observed.get(k);
    if (state && BigInt(state.delta) !== delta)
      inconsistencies.push(
        `Event net amount disagrees with ledger balance difference for ${state.account}.`,
      );
  }
  for (const [k, difference] of observed)
    if (!expected.has(k) && BigInt(difference.delta) !== 0n)
      inconsistencies.push(
        `Ledger balance change has no supported transfer event for ${difference.account}.`,
      );
  for (const movement of movements) {
    const from = observed.get(key(movement.asset.contractId, movement.from)),
      to = observed.get(key(movement.asset.contractId, movement.to));
    if (inconsistencies.length) {
      movement.confidence = "PARTIAL";
      movement.explanation =
        "Event and ledger evidence are inconsistent; effects cannot be concluded.";
    } else if (reliableState && from && to) {
      movement.confidence = "CORROBORATED";
      movement.evidence.push(...new Set([...from.evidence, ...to.evidence]));
      movement.explanation =
        "Aggregate event amounts agree with native before/after balances. This corroborates totals, not every internal execution step.";
    }
  }
  const complete =
    movements.length > 0 &&
    reliableState &&
    inconsistencies.length === 0 &&
    [...expected.keys()].every((k) => observed.has(k));
  return { movements, inconsistencies, complete };
}
