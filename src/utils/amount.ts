import { baseUnitAmountSchema, type BaseUnitAmount } from "../core/shared";
import { BlockchainError } from "../core/stellar/errors";

export const CLASSIC_DECIMALS = 7;
export const MAX_CLASSIC_AMOUNT = (1n << 63n) - 1n;
export const MAX_TOKEN_AMOUNT = (1n << 127n) - 1n;
function precision(decimals: number) {
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 38)
    throw new BlockchainError(
      "INVALID_TOKEN_DECIMALS",
      "Known token decimals must be an integer from 0 through 38.",
    );
}
function bounded(value: bigint, max: bigint): BaseUnitAmount {
  if (max < 0n || max > MAX_TOKEN_AMOUNT || value < 0n || value > max)
    throw new BlockchainError(
      "INVALID_AMOUNT",
      "Amount is outside the supported non-negative integer range.",
    );
  return baseUnitAmountSchema.parse(value.toString());
}
export function parseBaseUnits(value: string, max = MAX_TOKEN_AMOUNT): bigint {
  if (!baseUnitAmountSchema.safeParse(value).success)
    throw new BlockchainError(
      "INVALID_AMOUNT",
      "Use a canonical non-negative base-unit decimal string.",
    );
  const integer = BigInt(value);
  bounded(integer, max);
  return integer;
}
export function toBaseUnits(
  value: string,
  decimals: number,
  max = MAX_TOKEN_AMOUNT,
): BaseUnitAmount {
  precision(decimals);
  if (
    typeof value !== "string" ||
    value.length > 128 ||
    value.trim() !== value ||
    !/^(0|[1-9][0-9]*)(\.[0-9]+)?$/.test(value)
  )
    throw new BlockchainError(
      "INVALID_AMOUNT",
      "Use a non-negative decimal amount without exponents or separators.",
    );
  const [whole = "0", fraction = ""] = value.split(".");
  if (fraction.length > decimals)
    throw new BlockchainError(
      "INVALID_AMOUNT",
      "Amount exceeds the known token precision; rounding is not allowed.",
    );
  return bounded(
    BigInt(whole) * 10n ** BigInt(decimals) +
      BigInt(fraction.padEnd(decimals, "0") || "0"),
    max,
  );
}
export function fromBaseUnits(
  value: string,
  decimals: number,
  max = MAX_TOKEN_AMOUNT,
): string {
  precision(decimals);
  const integer = parseBaseUnits(value, max).toString();
  return formatDigits(integer, decimals);
}
/** Aggregate gross flows may exceed a single protocol amount. Still exact and bounded. */
export function fromAggregateBaseUnits(
  value: string,
  decimals: number,
): string {
  precision(decimals);
  return formatDigits(baseUnitAmountSchema.parse(value), decimals);
}
function formatDigits(integer: string, decimals: number) {
  if (!decimals) return integer;
  const padded = integer.padStart(decimals + 1, "0");
  const fraction = padded.slice(-decimals).replace(/0+$/, "");
  return padded.slice(0, -decimals) + (fraction ? `.${fraction}` : "");
}
export function compareAmounts(a: string, b: string): -1 | 0 | 1 {
  const x = parseBaseUnits(a),
    y = parseBaseUnits(b);
  return x < y ? -1 : x > y ? 1 : 0;
}
export function addAmounts(
  a: string,
  b: string,
  max = MAX_TOKEN_AMOUNT,
): BaseUnitAmount {
  return bounded(parseBaseUnits(a, max) + parseBaseUnits(b, max), max);
}
export function subtractAmounts(
  a: string,
  b: string,
  max = MAX_TOKEN_AMOUNT,
): BaseUnitAmount {
  return bounded(parseBaseUnits(a, max) - parseBaseUnits(b, max), max);
}
