// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  Asset,
  Networks,
  Operation,
  StrKey,
  TransactionBuilder,
  Address,
  nativeToScVal,
  xdr,
} from "@stellar/stellar-sdk/base";
import {
  classifyAddress,
  requireStandardAccount,
} from "@/core/stellar/address";
import { decodeTransaction } from "@/core/stellar/decoder";
import { decodeScVal } from "@/core/stellar/scval";
import { BlockchainError } from "@/core/stellar/errors";
import {
  toBaseUnits,
  fromBaseUnits,
  compareAmounts,
  addAmounts,
  subtractAmounts,
  MAX_CLASSIC_AMOUNT,
  MAX_TOKEN_AMOUNT,
} from "@/utils/amount";
import {
  SOURCE,
  RECIPIENT,
  CONTRACT,
  MUXED,
  payment,
  transaction,
  invocation,
  signedFixture,
} from "../fixtures/stellar";

function code(action: () => unknown, expected: string) {
  try {
    action();
    throw new Error("Expected failure");
  } catch (error) {
    expect(error).toBeInstanceOf(BlockchainError);
    expect((error as BlockchainError).code).toBe(expected);
  }
}
describe("checksum-aware public addresses", () => {
  it.each([
    [SOURCE, "ACCOUNT"],
    [CONTRACT, "CONTRACT"],
    [MUXED, "MUXED_ACCOUNT"],
    [StrKey.encodeSha256Hash(new Uint8Array(32)), "UNSUPPORTED"],
    ["G".repeat(56), "INVALID"],
    [SOURCE.slice(0, -1) + (SOURCE.endsWith("A") ? "B" : "A"), "INVALID"],
    ["", "INVALID"],
    [1, "INVALID"],
  ])("classifies %s", (address, kind) =>
    expect(classifyAddress(address)).toBe(kind),
  );
  it("restricts account services to standard accounts", () => {
    expect(requireStandardAccount(SOURCE)).toBe(SOURCE);
    code(() => requireStandardAccount(MUXED), "UNSUPPORTED_ADDRESS_TYPE");
    code(() => requireStandardAccount(CONTRACT), "UNSUPPORTED_ADDRESS_TYPE");
  });
});
describe("exact financial quantities", () => {
  it.each([
    ["10.25", 7, "102500000"],
    ["0", 7, "0"],
    ["1", 0, "1"],
    ["9007199254740993", 7, "90071992547409930000000"],
    ["0.0000001", 7, "1"],
    ["1.00000001", 8, "100000001"],
  ] as const)(
    "converts %s without floating point",
    (human, decimals, units) => {
      expect(toBaseUnits(human, decimals)).toBe(units);
      expect(fromBaseUnits(units, decimals)).toBe(human);
    },
  );
  it.each([
    "",
    "-1",
    "+1",
    "1e7",
    "NaN",
    "Infinity",
    "01",
    " 1",
    "1\n",
    "1.",
    ".1",
    "1,000",
    "0.00000001",
  ])("rejects malformed/excess precision %s", (value) =>
    code(() => toBaseUnits(value, 7), "INVALID_AMOUNT"),
  );
  it.each([-1, 39, 1.5, NaN, Infinity, undefined])(
    "requires known supported decimals %s",
    (decimals) =>
      code(
        () => toBaseUnits("1", decimals as number),
        "INVALID_TOKEN_DECIMALS",
      ),
  );
  it("enforces protocol limits and exact arithmetic", () => {
    expect(toBaseUnits("922337203685.4775807", 7, MAX_CLASSIC_AMOUNT)).toBe(
      MAX_CLASSIC_AMOUNT.toString(),
    );
    code(
      () => toBaseUnits("922337203685.4775808", 7, MAX_CLASSIC_AMOUNT),
      "INVALID_AMOUNT",
    );
    expect(fromBaseUnits(MAX_TOKEN_AMOUNT.toString(), 0)).toBe(
      MAX_TOKEN_AMOUNT.toString(),
    );
    expect(compareAmounts("9007199254740993", "9007199254740992")).toBe(1);
    expect(compareAmounts("1", "1")).toBe(0);
    expect(compareAmounts("0", "1")).toBe(-1);
    expect(addAmounts("9007199254740993", "1")).toBe("9007199254740994");
    expect(subtractAmounts("9007199254740993", "1")).toBe("9007199254740992");
    code(() => subtractAmounts("0", "1"), "INVALID_AMOUNT");
    code(() => addAmounts(MAX_TOKEN_AMOUNT.toString(), "1"), "INVALID_AMOUNT");
    code(() => fromBaseUnits("01", 7), "INVALID_AMOUNT");
  });
});
describe("real envelope structural decoding", () => {
  it("retains existing authorization entries without interpreting grants", () => {
    const contractFn = new xdr.InvokeContractArgs({
      contractAddress: Address.fromString(CONTRACT).toScAddress(),
      functionName: "transfer",
      args: [xdr.ScVal.scvI128(new xdr.Int128Parts({ hi: 0n, lo: 100n }))],
    });
    const auth = new xdr.SorobanAuthorizationEntry({
      credentials: xdr.SorobanCredentials.sorobanCredentialsSourceAccount(),
      rootInvocation: new xdr.SorobanAuthorizedInvocation({
        function:
          xdr.SorobanAuthorizedFunction.sorobanAuthorizedFunctionTypeContractFn(
            contractFn,
          ),
        subInvocations: [],
      }),
    });
    const operation = Operation.invokeHostFunction({
      func: xdr.HostFunction.hostFunctionTypeInvokeContract(contractFn),
      auth: [auth],
    });
    const decoded = decodeTransaction(
      transaction([operation]).toXdr(),
      "TESTNET",
    );
    expect(decoded.operations[0]).toMatchObject({
      kind: "CONTRACT_INVOCATION",
      authorizationEntries: [{ rawXdr: auth.toXdr("base64") }],
    });
    expect(JSON.stringify(decoded)).not.toContain('"GRANTED"');
  });
  it("retains unsupported host function semantics explicitly", () => {
    const operation = Operation.invokeHostFunction({
      func: xdr.HostFunction.hostFunctionTypeUploadContractWasm(
        new Uint8Array([0, 97, 115, 109]),
      ),
    });
    const decoded = decodeTransaction(
      transaction([operation]).toXdr(),
      "TESTNET",
    );
    expect(decoded.operations[0]).toMatchObject({
      kind: "INVOKE_HOST_FUNCTION",
      rawXdr: operation.toXdr("base64"),
    });
    expect(decoded.coverage.unsupportedOperations).toBe(1);
  });
  it("decodes payment, memo, fee, exact sequence, bounds and network hash", () => {
    const tx = transaction();
    const decoded = decodeTransaction(tx.toXdr(), "TESTNET");
    expect(decoded.sourceAccount).toBe(SOURCE);
    expect(decoded.sequence).toBe("9007199254740994");
    expect(decoded.fee).toBe("100");
    expect(decoded.feeXlm).toBe("0.00001");
    expect(decoded.hash).toBe(Buffer.from(tx.hash()).toString("hex"));
    expect(decoded.operations[0]).toMatchObject({
      kind: "PAYMENT",
      destination: RECIPIENT,
      amount: "102500000",
      asset: { kind: "NATIVE" },
    });
    expect(decoded.timeBounds?.maxTime).toBe("2000000000");
    expect(decoded.ledgerBounds?.minLedger).toBe(1);
    expect(decoded.memo).toBeTruthy();
    expect(decoded.signatures).toEqual({
      present: false,
      count: 0,
      verified: false,
    });
    expect(decoded.coverage.securityAnalysis).toBe("NOT_RUN");
    expect(JSON.stringify(decoded)).not.toContain('"SAFE"');
  });
  it("keeps operation sources, multiple operations and signed envelopes inspection-only", () => {
    const decoded = decodeTransaction(
      transaction([payment(RECIPIENT), payment(MUXED)]).toXdr(),
      "TESTNET",
    );
    expect(decoded.operationCount).toBe(2);
    expect(decoded.operations[0]?.sourceAccount).toBe(RECIPIENT);
    expect(decoded.operations[1]?.sourceAccount).toBe(MUXED);
    expect(
      decodeTransaction(signedFixture().toXdr(), "TESTNET").signatures,
    ).toMatchObject({ present: true, count: 1, verified: false });
  });
  it("inspects contract arguments and Soroban data without predicting effects", () => {
    const decoded = decodeTransaction(invocation().toXdr(), "TESTNET");
    expect(decoded.operations[0]).toMatchObject({
      kind: "CONTRACT_INVOCATION",
      contractId: CONTRACT,
      functionName: "transfer",
      arguments: [
        { type: "scvAddress", value: SOURCE },
        { value: RECIPIENT },
        { type: "scvI128", value: "900719925474099312345" },
      ],
    });
    expect(decoded.sorobanData).toBeTruthy();
    expect(decoded.limitations.join(" ")).toContain("do not prove predicted");
  });
  it("supports prioritized classic and footprint operations and retains unsupported operations", () => {
    const operations = [
      Operation.createAccount({ destination: RECIPIENT, startingBalance: "1" }),
      Operation.changeTrust({
        asset: new Asset("USD", RECIPIENT),
        limit: "50",
      }),
      Operation.setOptions({ homeDomain: "example.test", masterWeight: 1 }),
      Operation.accountMerge({ destination: RECIPIENT }),
      Operation.extendFootprintTtl({ extendTo: 100 }),
      Operation.restoreFootprint(),
      Operation.manageData({ name: "unsupported", value: "data" }),
    ];
    const decoded = operations.map((op) =>
      decodeTransaction(transaction([op]).toXdr(), "TESTNET"),
    );
    expect(decoded.map((tx) => tx.operations[0]?.kind)).toEqual([
      "CREATE_ACCOUNT",
      "CHANGE_TRUST",
      "SET_OPTIONS",
      "ACCOUNT_MERGE",
      "EXTEND_FOOTPRINT_TTL",
      "RESTORE_FOOTPRINT",
      "UNSUPPORTED",
    ]);
    expect(decoded[6]?.coverage.unsupportedOperations).toBe(1);
    expect(decoded[6]?.operations[0]?.rawXdr).toBe(
      operations[6]?.toXdr("base64"),
    );
  });
  it.each(["!!!", "abcd", "", "AAAA===", "AB==", "AAAA\u0000"])(
    "rejects invalid Base64 or XDR %s",
    (input) => code(() => decodeTransaction(input, "TESTNET"), "INVALID_XDR"),
  );
  it("rejects trailing bytes and oversized input, and requires an explicit Testnet context", () => {
    code(
      () =>
        decodeTransaction(
          Buffer.concat([
            Buffer.from(transaction().toXdr(), "base64"),
            Buffer.alloc(4),
          ]).toString("base64"),
          "TESTNET",
        ),
      "INVALID_XDR",
    );
    code(
      () => decodeTransaction("A".repeat(100000), "TESTNET"),
      "XDR_SIZE_LIMIT_EXCEEDED",
    );
    code(
      () => decodeTransaction(transaction().toXdr(), undefined),
      "NETWORK_MISMATCH",
    );
    code(
      () => decodeTransaction(transaction().toXdr(), "MAINNET"),
      "NETWORK_MISMATCH",
    );
    expect(
      decodeTransaction(
        transaction()
          .toXdr()
          .match(/.{1,32}/g)!
          .join("\n"),
        "TESTNET",
      ).operationCount,
    ).toBe(1);
  });
  it("explicitly rejects fee-bump envelopes", () =>
    code(
      () =>
        decodeTransaction(
          TransactionBuilder.buildFeeBumpTransaction(
            SOURCE,
            "100",
            transaction(),
            Networks.TESTNET,
          ).toXdr(),
          "TESTNET",
        ),
      "UNSUPPORTED_TRANSACTION",
    ));
});
describe("bounded typed ScVal decoding", () => {
  it.each([
    "u32",
    "i32",
    "u64",
    "i64",
    "u128",
    "i128",
    "u256",
    "i256",
  ] as const)("preserves exact %s integers", (type) => {
    const value = type.endsWith("32")
      ? 123n
      : type.endsWith("64")
        ? 9007199254740993n
        : type.endsWith("128")
          ? 1n << 120n
          : 1n << 250n;
    const input = type.endsWith("32") ? Number(value) : value;
    expect(decodeScVal(nativeToScVal(input, { type })).value).toBe(
      value.toString(),
    );
  });
  it.each([true, "text", 1n << 120n, -(1n << 120n)])(
    "preserves value %s",
    (value) => {
      const sc =
        typeof value === "bigint"
          ? nativeToScVal(value, { type: "i128" })
          : nativeToScVal(value);
      expect(decodeScVal(sc).value).toEqual(
        typeof value === "bigint" ? value.toString() : value,
      );
    },
  );
  it("preserves address, symbol, bytes, void, vector and map structure", () => {
    expect(decodeScVal(Address.fromString(CONTRACT).toScVal()).value).toBe(
      CONTRACT,
    );
    expect(decodeScVal(xdr.ScVal.scvSymbol("symbol")).value).toBe("symbol");
    expect(decodeScVal(xdr.ScVal.scvVoid()).value).toBeNull();
    expect(
      decodeScVal(xdr.ScVal.scvBytes(new Uint8Array([1, 2]))).value,
    ).toEqual({ encoding: "base64", data: "AQI=" });
    const map = xdr.ScVal.scvMap([
      new xdr.ScMapEntry({
        key: xdr.ScVal.scvSymbol("key"),
        val: xdr.ScVal.scvVec([xdr.ScVal.scvU64(9007199254740993n)]),
      }),
    ]);
    expect(JSON.stringify(decodeScVal(map))).toContain("9007199254740993");
    const unsupported = decodeScVal(xdr.ScVal.scvLedgerKeyContractInstance());
    expect(unsupported.supported).toBe(false);
    expect(unsupported.rawXdr).toBeTruthy();
  });
  it("rejects recursion, node and byte overflow", () => {
    let nested = xdr.ScVal.scvVoid() as xdr.ScVal;
    for (let i = 0; i < 34; i++) nested = xdr.ScVal.scvVec([nested]);
    code(() => decodeScVal(nested), "VALUE_LIMIT_EXCEEDED");
    code(
      () =>
        decodeScVal(
          xdr.ScVal.scvVec([xdr.ScVal.scvVoid(), xdr.ScVal.scvVoid()]),
          { depth: 3, nodes: 2, bytes: 1000 },
        ),
      "VALUE_LIMIT_EXCEEDED",
    );
    code(
      () =>
        decodeScVal(xdr.ScVal.scvBytes(new Uint8Array(100)), {
          depth: 3,
          nodes: 2,
          bytes: 10,
        }),
      "VALUE_LIMIT_EXCEEDED",
    );
  });
});
