import { Address, Asset, Operation, type xdr } from "@stellar/stellar-sdk/base";
import type { AssetIdentity, InspectedOperation } from "../transaction";
import { MAX_CLASSIC_AMOUNT, toBaseUnits } from "../../utils/amount";
import { decodeScVal } from "./scval";
import { BlockchainError } from "./errors";

export function decodeOperation(
  raw: xdr.Operation,
  index: number,
): InspectedOperation {
  const base = {
    index,
    operationType: raw.body.type,
    rawXdr: raw.toXdr("base64"),
  };
  const op = Operation.fromXdrObject(raw);
  const source = op.source ? { sourceAccount: op.source } : {};
  switch (op.type) {
    case "payment": {
      const issuer = op.asset.getIssuer();
      if (!op.asset.isNative() && !issuer)
        throw new BlockchainError(
          "INVALID_XDR",
          "Classic asset issuer is missing.",
        );
      const asset: AssetIdentity = op.asset.isNative()
        ? { kind: "NATIVE" }
        : { kind: "CLASSIC", code: op.asset.getCode(), issuer: issuer! };
      return {
        ...base,
        ...source,
        kind: "PAYMENT",
        destination: op.destination,
        asset,
        amount: toBaseUnits(op.amount, 7, MAX_CLASSIC_AMOUNT),
      };
    }
    case "createAccount":
      return {
        ...base,
        ...source,
        kind: "CREATE_ACCOUNT",
        details: {
          destination: op.destination,
          startingBalance: toBaseUnits(
            op.startingBalance,
            7,
            MAX_CLASSIC_AMOUNT,
          ),
        },
      };
    case "changeTrust":
      return {
        ...base,
        ...source,
        kind: "CHANGE_TRUST",
        details: {
          asset:
            op.line instanceof Asset
              ? { code: op.line.getCode(), issuer: op.line.getIssuer() }
              : { type: "LIQUIDITY_POOL", raw: raw.body.toJson() },
          limit: toBaseUnits(op.limit, 7, MAX_CLASSIC_AMOUNT),
        },
      };
    case "setOptions":
      return {
        ...base,
        ...source,
        kind: "SET_OPTIONS",
        details: raw.body.toJson(),
      };
    case "accountMerge":
      return {
        ...base,
        ...source,
        kind: "ACCOUNT_MERGE",
        details: { destination: op.destination },
      };
    case "extendFootprintTtl":
      return {
        ...base,
        ...source,
        kind: "EXTEND_FOOTPRINT_TTL",
        details: { extendTo: op.extendTo },
      };
    case "restoreFootprint":
      return {
        ...base,
        ...source,
        kind: "RESTORE_FOOTPRINT",
        details: raw.body.toJson(),
      };
    case "invokeHostFunction": {
      const authorizationEntries = (op.auth ?? []).map((entry) => ({
        rawXdr: entry.toXdr("base64"),
        details: entry.toJson(),
      }));
      if (op.func.type === "hostFunctionTypeInvokeContract") {
        const invocation = op.func.invokeContract;
        let functionName: string;
        try {
          functionName = new TextDecoder("utf-8", {
            fatal: true,
            ignoreBOM: true,
          }).decode(invocation.functionName.bytes);
        } catch {
          return {
            ...base,
            ...source,
            kind: "UNSUPPORTED",
            reason:
              "Contract function name is not valid UTF-8; raw operation retained.",
          };
        }
        return {
          ...base,
          ...source,
          kind: "CONTRACT_INVOCATION",
          contractId: Address.fromScAddress(
            invocation.contractAddress,
          ).toString(),
          functionName,
          arguments: invocation.args.map((value) => decodeScVal(value)),
          authorizationEntries,
        };
      }
      return {
        ...base,
        ...source,
        kind: "INVOKE_HOST_FUNCTION",
        details: {
          hostFunctionType: op.func.type,
          raw: op.func.toJson(),
          authorizationEntries,
          interpretation: "UNSUPPORTED_HOST_FUNCTION_SEMANTICS",
        },
      };
    }
    default:
      return {
        ...base,
        ...source,
        kind: "UNSUPPORTED",
        reason:
          "Structural decoding for this operation is not implemented; raw operation retained.",
      };
  }
}
