export type ExecutionStage =
  | "REVIEW_ELIGIBLE"
  | "VALIDATING_REVIEW"
  | "AWAITING_WALLET_SIGNATURE"
  | "VALIDATING_SIGNATURE"
  | "AWAITING_SUBMISSION_APPROVAL"
  | "SUBMITTING"
  | "TRACKING"
  | "INVALIDATED";
const transitions: Record<ExecutionStage, readonly ExecutionStage[]> = {
  REVIEW_ELIGIBLE: ["VALIDATING_REVIEW", "INVALIDATED"],
  VALIDATING_REVIEW: ["AWAITING_WALLET_SIGNATURE", "SUBMITTING", "INVALIDATED"],
  AWAITING_WALLET_SIGNATURE: ["VALIDATING_SIGNATURE", "INVALIDATED"],
  VALIDATING_SIGNATURE: ["AWAITING_SUBMISSION_APPROVAL", "INVALIDATED"],
  AWAITING_SUBMISSION_APPROVAL: ["VALIDATING_REVIEW", "INVALIDATED"],
  SUBMITTING: ["TRACKING", "INVALIDATED"],
  TRACKING: [],
  INVALIDATED: [],
};
/** UI state cannot skip review/signature validation; trusted server gates remain independent. */
export function transitionExecutionStage(
  current: ExecutionStage,
  next: ExecutionStage,
): ExecutionStage {
  if (!transitions[current].includes(next))
    throw new Error("Invalid execution lifecycle transition");
  return next;
}
