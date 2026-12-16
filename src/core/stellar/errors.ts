export type BlockchainErrorCode =
  | "INVALID_XDR"
  | "XDR_SIZE_LIMIT_EXCEEDED"
  | "INVALID_ADDRESS"
  | "UNSUPPORTED_ADDRESS_TYPE"
  | "UNSUPPORTED_TRANSACTION"
  | "UNSUPPORTED_OPERATION"
  | "INVALID_AMOUNT"
  | "INVALID_TOKEN_DECIMALS"
  | "ACCOUNT_NOT_FOUND"
  | "NETWORK_MISMATCH"
  | "RPC_UNAVAILABLE"
  | "RPC_UNHEALTHY"
  | "RPC_TIMEOUT"
  | "INVALID_RPC_RESPONSE"
  | "VALUE_LIMIT_EXCEEDED"
  | "INVALID_REQUEST"
  | "INVALID_TRANSACTION_INPUT"
  | "INVALID_RECIPIENT"
  | "INVALID_TRANSFER_AMOUNT"
  | "UNSUPPORTED_ASSET"
  | "ASSET_CONTRACT_UNAVAILABLE"
  | "ACCOUNT_NOT_FUNDED"
  | "TRANSACTION_BUILD_FAILED"
  | "UNSUPPORTED_SIMULATION"
  | "SIMULATION_FAILED"
  | "SIMULATION_UNAVAILABLE"
  | "RESTORE_REQUIRED"
  | "TRANSACTION_PREPARATION_FAILED"
  | "TRANSACTION_EXPIRED"
  | "STALE_SIMULATION";

export class BlockchainError extends Error {
  constructor(
    public readonly code: BlockchainErrorCode,
    message: string,
    public readonly retryable = false,
    public readonly context?: Record<string, string | number>,
    public readonly action?: string,
  ) {
    super(message);
    this.name = "BlockchainError";
  }
  toJSON() {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
      ...(this.context ? { context: this.context } : {}),
      ...(this.action ? { action: this.action } : {}),
    };
  }
}

export function safeBlockchainError(error: unknown): BlockchainError {
  return error instanceof BlockchainError
    ? error
    : new BlockchainError(
        "RPC_UNAVAILABLE",
        "The blockchain service is unavailable.",
        true,
      );
}
