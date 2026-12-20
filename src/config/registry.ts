import "server-only";
import manifest from "../../contracts/xorn-registry/deployments/testnet.json";
import {
  registryAddressSchema,
  registryFingerprintSchema,
} from "@/core/registry/contracts";
export function getRegistryConfig() {
  const address = process.env.XORN_REGISTRY_CONTRACT_ID;
  if (!address) return null;
  const contractId = registryAddressSchema.parse(address);
  const wasmHash = registryFingerprintSchema.parse(manifest.wasmSha256);
  if (
    manifest.network !== "TESTNET" ||
    manifest.schemaVersion !== 1 ||
    (manifest.contractId && manifest.contractId !== contractId)
  )
    throw new Error("Unsupported registry configuration.");
  return { contractId, wasmHash };
}
