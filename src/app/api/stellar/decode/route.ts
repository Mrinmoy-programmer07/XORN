import { withTransactionAccess } from "@/server/transaction-http";
import { apiHandler } from "@/server/api-handler";
import { z } from "zod";
import { getStellarConfig } from "@/config/stellar";
import { stellarNetworkSchema } from "@/core/shared";
import { decodeTransaction } from "@/core/stellar/decoder";
import { BlockchainError } from "@/core/stellar/errors";
import { simulationEligibility } from "@/core/simulation/validation";
import { errorResponse, readLimitedJson } from "@/server/stellar-http";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function handle(request: Request) {
  try {
    const config = getStellarConfig();
    const body = await readLimitedJson(
      request,
      Math.ceil(config.maxXdrBytes / 3) * 4 + 8192,
    );
    const parsed = z
      .strictObject({ xdr: z.string().min(1), network: stellarNetworkSchema })
      .safeParse(body);
    if (!parsed.success)
      throw new BlockchainError(
        "INVALID_REQUEST",
        "Provide only xdr and explicit TESTNET network fields.",
      );
    const transaction = decodeTransaction(
      parsed.data.xdr,
      parsed.data.network,
      config.maxXdrBytes,
    );
    return Response.json(
      {
        transaction,
        supportedOperations: transaction.operations.filter(
          (op) =>
            op.kind !== "UNSUPPORTED" && op.kind !== "INVOKE_HOST_FUNCTION",
        ),
        unsupportedOperations: transaction.operations.filter(
          (op) =>
            op.kind === "UNSUPPORTED" || op.kind === "INVOKE_HOST_FUNCTION",
        ),
        warnings: transaction.limitations,
        coverage: transaction.coverage,
        simulation: simulationEligibility(
          transaction.rawEnvelopeXdr,
          "TESTNET",
        ),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (error) {
    return errorResponse(error);
  }
}

export function POST(request: Request) {
  return apiHandler("/api/stellar/decode", () =>
    withTransactionAccess(() => handle(request)),
  );
}
