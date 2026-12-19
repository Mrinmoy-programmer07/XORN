export type XornErrorCode =
  | "INVALID_CONFIGURATION"
  | "INVALID_REQUEST"
  | "UNSUPPORTED_NETWORK"
  | "UNSUPPORTED_API_VERSION"
  | "INVALID_XDR"
  | "REQUEST_TIMEOUT"
  | "REQUEST_ABORTED"
  | "API_UNAVAILABLE"
  | "RPC_UNAVAILABLE"
  | "RATE_LIMITED"
  | "INVALID_RESPONSE"
  | "INTERNAL_ERROR";
export class XornError extends Error {
  readonly name = "XornError";
  constructor(
    public readonly code: XornErrorCode,
    message: string,
    public readonly status?: number,
    public readonly requestId?: string,
    public readonly retryable = false,
    public readonly serverCode?: string,
  ) {
    super(message);
  }
}
