import "server-only";
import type { StellarConfig } from "@/config/stellar";
import { boundedRequest, createStellarClient } from "@/core/stellar/client";
import {
  createSorobanReader,
  assertTestnetConfig,
  type SorobanReader,
} from "@/core/stellar/soroban";
import { verifyNativeAsset } from "@/core/stellar/assets";
import { BlockchainError, safeBlockchainError } from "@/core/stellar/errors";
import {
  emptySimulation,
  simulationResultSchema,
  type SimulationResult,
} from "@/core/simulation";
import { fromBaseUnits } from "@/utils/amount";
import {
  SIMULATION_FRESHNESS_MS,
  nativeContractId,
} from "@/core/transactions/input";
import { validateSimulationTransaction } from "./validation";
import { normalizeSimulation } from "./normalizer";
import { prepareUnsigned } from "./preparation";
export async function simulateUnsigned(
  xdr: string,
  network: unknown,
  config: StellarConfig,
  reader: SorobanReader = createSorobanReader(config),
  clock: () => Date = () => new Date(),
): Promise<SimulationResult> {
  let result = emptySimulation("UNAVAILABLE", clock());
  try {
    assertTestnetConfig(config);
    const validated = validateSimulationTransaction(
      xdr,
      network,
      clock().getTime(),
    );
    result.originalHash = validated.decoded.hash;
    result.expiresAt = validated.expiresAt;
    const verifiedAsset = await verifyNativeAsset(config, reader);
    // Identity is rechecked immediately before simulation, independently of the registry read.
    await createStellarClient(config, reader).getNetwork();
    const parsed = normalizeSimulation(
      await boundedRequest(
        () => reader.simulateTransaction(validated.transaction),
        config.timeoutMs,
      ),
      clock(),
    );
    result = {
      ...parsed.result,
      simulationId: result.simulationId,
      authorizationMode: reader.authorizationMode ?? "UNKNOWN",
      verifiedAsset,
      originalHash: validated.decoded.hash,
      expiresAt: validated.expiresAt,
    };
    result.transaction = {
      sourceAccount: validated.transaction.source,
      recipient: validated.recipient,
      amount: validated.amount,
      contractId: nativeContractId(),
      decimals: 7,
    };
    result.fees.preliminary = validated.transaction.fee;
    result.fees.preliminaryXlm = fromBaseUnits(validated.transaction.fee, 7);
    const end = Math.min(
      Date.parse(result.timestamp) + SIMULATION_FRESHNESS_MS,
      Date.parse(validated.expiresAt),
    );
    if (end <= clock().getTime())
      throw new BlockchainError(
        "TRANSACTION_EXPIRED",
        "The transaction expired during simulation.",
      );
    result.validUntil = new Date(end).toISOString();
    if (result.status === "SUCCESS" && parsed.success) {
      try {
        result.prepared = prepareUnsigned(
          validated.transaction,
          parsed.success,
        );
        result.fees.prepared = result.prepared.fee;
        result.fees.preparedXlm = result.prepared.feeXlm;
      } catch (error) {
        result.preparationError = safeBlockchainError(error).toJSON();
      }
    }
    const checked = simulationResultSchema.safeParse(result);
    if (!checked.success)
      throw new BlockchainError(
        "INVALID_RPC_RESPONSE",
        "The normalized simulation evidence is incomplete or inconsistent.",
        true,
      );
    const normalized = checked.data;
    if (JSON.stringify(normalized).length > 2 * 1024 * 1024)
      throw new BlockchainError(
        "VALUE_LIMIT_EXCEEDED",
        "Normalized simulation evidence is too large.",
      );
    return normalized;
  } catch (error) {
    const safe = safeBlockchainError(error);
    const unsupported = [
      "UNSUPPORTED_TRANSACTION",
      "UNSUPPORTED_SIMULATION",
      "INVALID_XDR",
    ].includes(safe.code);
    return {
      ...emptySimulation(unsupported ? "UNSUPPORTED" : "UNAVAILABLE", clock()),
      simulationId: result.simulationId,
      originalHash: result.originalHash,
      expiresAt: result.expiresAt,
      error: {
        ...safe.toJSON(),
        action:
          safe.action ?? "Check inputs and Testnet availability, then retry.",
      },
    };
  }
}
