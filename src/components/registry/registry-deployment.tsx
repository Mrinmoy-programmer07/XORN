import Link from "next/link";
import manifest from "../../../contracts/xorn-registry/deployments/testnet.json";
import { RegistryAddress } from "./registry-address";

/** Public historical deployment evidence; current availability is checked separately. */
export function RegistryDeployment() {
  if (
    manifest.status !== "VERIFIED" ||
    manifest.network !== "TESTNET" ||
    !manifest.contractId ||
    !manifest.explorerUrl
  )
    return <p>No independently verified registry deployment is recorded.</p>;
  return (
    <section
      id="registry-deployment"
      className="execution-panel"
      aria-labelledby="deployment-heading"
    >
      <h2 id="deployment-heading">Deployed Security Registry</h2>
      <p>Stellar Testnet · schema version {manifest.schemaVersion}</p>
      <RegistryAddress
        address={manifest.contractId}
        explorerUrl={manifest.explorerUrl}
      />
      <p>
        Deployment ledger {manifest.deploymentLedger}. User-authored report
        fingerprints and authorship only; registration does not certify safety
        or authorize execution.
      </p>
      <p>
        <Link href="/settings#security-registry">
          Check current availability or verify a registration
        </Link>
        .
      </p>
    </section>
  );
}
