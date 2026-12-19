import { z } from "zod";
import {
  analyzeRequestSchema,
  analyzeResponseSchema,
  decodeRequestSchema,
  decodeResponseSchema,
  simulateRequestSchema,
  simulateResponseSchema,
  healthResponseSchema,
  capabilitiesSchema,
  type AnalyzeRequest,
  type DecodeRequest,
  type SimulateRequest,
} from "./contracts.js";
import {
  createHttp,
  parseConfig,
  type RequestOptions,
  type XornClientConfig,
} from "./http.js";
import { XornError } from "./errors.js";
function validate<T>(schema: z.ZodType<T>, input: unknown) {
  if (
    input &&
    typeof input === "object" &&
    "network" in input &&
    input.network !== undefined &&
    input.network !== "TESTNET"
  )
    throw new XornError(
      "UNSUPPORTED_NETWORK",
      "Only Stellar Testnet is supported.",
    );
  const value = schema.safeParse(input);
  if (!value.success)
    throw new XornError(
      value.error.issues.some((i) => i.path[0] === "xdr")
        ? "INVALID_XDR"
        : "INVALID_REQUEST",
      "Request does not match the supported XORN schema. Declare independent intent and restrictive policy; use exact base-unit strings.",
    );
  return value.data;
}
export class XornClient {
  private readonly request;
  constructor(config: XornClientConfig) {
    this.request = createHttp(parseConfig(config));
  }
  health(options?: RequestOptions) {
    return this.request("health", healthResponseSchema, undefined, options);
  }
  getCapabilities(options?: RequestOptions) {
    return this.request("capabilities", capabilitiesSchema, undefined, options);
  }
  async decode(input: DecodeRequest, options?: RequestOptions) {
    return this.request(
      "decode",
      decodeResponseSchema,
      validate(decodeRequestSchema, input),
      options,
    );
  }
  async simulate(input: SimulateRequest, options?: RequestOptions) {
    return this.request(
      "simulate",
      simulateResponseSchema,
      validate(simulateRequestSchema, input),
      options,
    );
  }
  async analyze(input: AnalyzeRequest, options?: RequestOptions) {
    const declared = validate(analyzeRequestSchema, input);
    const result = await this.request(
      "analyze",
      analyzeResponseSchema,
      declared,
      options,
    );
    if (
      JSON.stringify(result.report.intent) !==
        JSON.stringify(declared.intent) ||
      Object.entries(declared.policy ?? {}).some(
        ([key, value]) =>
          JSON.stringify(result.report.policy[key]) !== JSON.stringify(value),
      )
    )
      throw new XornError(
        "INVALID_RESPONSE",
        "Analysis does not preserve the independent intent or policy.",
      );
    return result;
  }
}
