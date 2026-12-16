import type { AssetAggregate, AssetMovement } from "@/core/analysis";
export function aggregateMovements(
  movements: readonly AssetMovement[],
  reviewedAccount: string | null,
  complete: boolean,
): AssetAggregate[] {
  if (!reviewedAccount) return [];
  const groups = new Map<string, AssetMovement[]>();
  for (const movement of movements)
    groups.set(movement.asset.contractId, [
      ...(groups.get(movement.asset.contractId) ?? []),
      movement,
    ]);
  return [...groups.values()].map((rows) => {
    let incoming = 0n,
      outgoing = 0n;
    const senders = new Set<string>(),
      recipients = new Set<string>();
    for (const row of rows) {
      const amount = BigInt(row.amount);
      if (row.from === reviewedAccount) {
        outgoing += amount;
        recipients.add(row.to);
      }
      if (row.to === reviewedAccount) {
        incoming += amount;
        senders.add(row.from);
      }
    }
    return {
      asset: rows[0]!.asset,
      reviewedAccount,
      supportedInflow: incoming.toString(),
      supportedOutflow: outgoing.toString(),
      supportedNet: (incoming - outgoing).toString(),
      predictedInflow: complete ? incoming.toString() : null,
      predictedOutflow: complete ? outgoing.toString() : null,
      predictedNet: complete ? (incoming - outgoing).toString() : null,
      movementCount: rows.length,
      uniqueRecipients: [...recipients],
      uniqueSenders: [...senders],
      completeness: complete ? "SUPPORTED" : "PARTIAL",
      limitations: complete
        ? [
            "Totals cover supported transfer effects only; transaction fees are separate.",
          ]
        : [
            "Supported-event subtotals are incomplete; missing effects must not be read as zero.",
          ],
    };
  });
}
