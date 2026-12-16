import { StrKey, xdr } from "@stellar/stellar-sdk/base";
import { decodeScVal } from "@/core/stellar/scval";
import { checkXdrResources } from "@/core/stellar/resource-limits";
import { BlockchainError } from "@/core/stellar/errors";
export function rawXdr(value: { toXdr(format: "base64"): string }) {
  checkXdrResources(value, { depth: 48, nodes: 8192, bytes: 65536 });
  const encoded = value.toXdr("base64");
  if (encoded.length > 90000)
    throw new BlockchainError(
      "VALUE_LIMIT_EXCEEDED",
      "Simulation evidence exceeds the supported size.",
    );
  return encoded;
}
export function diagnosticEvidence(event: xdr.DiagnosticEvent) {
  const raw = rawXdr(event),
    body = event.event.body.v0;
  if (body.topics.length > 16)
    throw new BlockchainError(
      "VALUE_LIMIT_EXCEEDED",
      "Too many diagnostic event topics.",
    );
  return {
    type: event.event.type.name,
    contractId: event.event.contractId
      ? StrKey.encodeContract(event.event.contractId.toBytes())
      : null,
    inSuccessfulContractCall: event.inSuccessfulContractCall,
    topics: body.topics.map((value) => decodeScVal(value)),
    data: decodeScVal(body.data),
    rawXdr: raw,
    trust: "UNTRUSTED" as const,
  };
}
export function authorizationEvidence(entry: xdr.SorobanAuthorizationEntry) {
  return {
    credentialType: entry.credentials.type,
    rootInvocationXdr: rawXdr(entry.rootInvocation),
    rawXdr: rawXdr(entry),
    authorization: "REQUESTED" as const,
  };
}
