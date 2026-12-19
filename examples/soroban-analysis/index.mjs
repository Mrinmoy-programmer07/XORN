import { XornClient } from "@xorn/sdk";
export async function inspectSoroban({ baseUrl, xdr, independentIntent }) {
  const client = new XornClient({ baseUrl, network: "TESTNET" });
  const result = await client.analyze({ xdr, intent: independentIntent });
  return {
    verdict: result.report.verdict,
    requestedScopes: result.report.authorizations,
    coverage: result.report.coverage,
    limitations: result.report.limitations,
  };
  // Requested scopes are not grants. Arbitrary contracts are outside full native-transfer scope.
}
