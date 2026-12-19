import "server-only";
import { StrKey, xdr } from "@stellar/stellar-sdk/base";
import { z } from "zod";
import { ApiError } from "@/core/api/errors";
import { boundedRequest, createStellarClient } from "@/core/stellar/client";
import type { SorobanReader } from "@/core/stellar/soroban";
import type { StellarConfig } from "@/config/stellar";
import { checkXdrResources } from "@/core/stellar/resource-limits";
export async function verifySigningAccount(
  source: string,
  sequence: string,
  config: StellarConfig,
  reader: SorobanReader,
) {
  const latest = await createStellarClient(config, reader).getLatestLedger();
  const key = xdr.LedgerKey.account(
    new xdr.LedgerKeyAccount({
      accountId: xdr.PublicKey.publicKeyTypeEd25519(
        StrKey.decodeEd25519PublicKey(source),
      ),
    }),
  );
  const response = z
    .object({
      latestLedger: z.number().int().positive(),
      entries: z
        .array(
          z.object({
            key: z.custom<xdr.LedgerKey>(xdr.LedgerKey.is),
            val: z.custom<xdr.LedgerEntryData>(xdr.LedgerEntryData.is),
          }),
        )
        .length(1),
    })
    .parse(
      await boundedRequest(
        () => reader.getLedgerEntries(key),
        config.timeoutMs,
      ),
    );
  const entry = response.entries[0]!;
  checkXdrResources(entry.val, { depth: 32, nodes: 2048, bytes: 65536 });
  if (
    response.latestLedger < latest.sequence ||
    response.latestLedger - latest.sequence > 12 ||
    entry.key.toXdr("base64") !== key.toXdr("base64") ||
    entry.val.type !== "account"
  )
    throw new ApiError(
      "SIGNING_STATE_UNAVAILABLE",
      "Current source signing requirements could not be verified.",
      503,
      true,
    );
  const account = entry.val.account,
    thresholds = account.thresholds.toBytes();
  if (
    account.accountId.type !== "publicKeyTypeEd25519" ||
    StrKey.encodeEd25519PublicKey(account.accountId.ed25519.toBytes()) !==
      source ||
    account.signers.length !== 0 ||
    thresholds.length !== 4 ||
    thresholds[0]! === 0 ||
    thresholds.slice(1).some((weight) => weight > thresholds[0]!)
  )
    throw new ApiError(
      "UNSUPPORTED_SIGNING_ACCOUNT",
      "Only an active master key without additional signers, satisfying every configured threshold, is supported.",
    );
  if (account.seqNum + 1n !== BigInt(sequence))
    throw new ApiError(
      "SOURCE_SEQUENCE_CHANGED",
      "The source sequence changed. Discard this draft and review again.",
      409,
    );
  return {
    signer: source,
    sequence: account.seqNum.toString(),
    ledger: response.latestLedger,
  };
}
