import { XornClient, transactionIntentSchema } from "@xorn/sdk";
export function declareTransfer(
  { sourceAccount, recipient, amount, maximumFee },
  now = new Date(),
) {
  // Values come from the application's trusted user-action flow, never decoded XDR.
  const contractId = "CDLZFC3SYJYDZT7K67VZ75HPJVIEUVNIXF47ZG2FB2RMQQVU2HHGCYSC";
  const intent = transactionIntentSchema.parse({
    schemaVersion: "1.1",
    id: crypto.randomUUID(),
    createdAt: now.toISOString(),
    expiresAt: new Date(now.getTime() + 300000).toISOString(),
    intendedAction: "TOKEN_TRANSFER",
    action: "CONTRACT_INVOCATION",
    network: "TESTNET",
    sourceAccount,
    expectedAsset: { kind: "CONTRACT", contractId },
    expectedRecipients: [recipient],
    expectedAmount: amount,
    maximumOutflow: amount,
    maximumFee,
    permittedContracts: [contractId],
    permittedAuthorizationActions: ["transfer"],
    tokenDecimals: 7,
  });
  return Object.freeze({
    ...intent,
    expectedAsset: Object.freeze(intent.expectedAsset),
    expectedRecipients: Object.freeze(intent.expectedRecipients),
    permittedContracts: Object.freeze(intent.permittedContracts),
    permittedAuthorizationActions: Object.freeze(
      intent.permittedAuthorizationActions,
    ),
  });
}
export async function reviewPayment({
  baseUrl,
  xdr,
  independentIntent,
  policy,
}) {
  const client = new XornClient({ baseUrl, network: "TESTNET" });
  // Native SAC payment only; a classic payment can be decoded but has no full security scope.
  const result = await client.analyze({
    xdr,
    intent: transactionIntentSchema.parse(independentIntent),
    policy,
  });
  return {
    verdict: result.report.verdict,
    findings: result.report.findings,
    coverage: result.report.coverage,
    report: result.report,
  };
}
