import type { SecurityResponse } from "@/core/security";
import type { BuildResult } from "./draft";
import {
  reviewRequestSchema,
  reviewResultSchema,
  type ReviewRequest,
} from "./review-types";
/** Application orchestration only. Adapters supply trusted evidence and authentication;
 * there are no HTTP, framework, wallet SDK or signing dependencies here. */
export interface ReviewDependencies {
  build(
    request: Extract<ReviewRequest, { mode: "BUILD_AND_REVIEW" }>,
  ): Promise<BuildResult>;
  analyze(request: ReviewRequest, xdr: string): Promise<SecurityResponse>;
  issue(reviewId: string, analysis: SecurityResponse): string | null;
  id(): string;
}
export class TransactionReviewService {
  constructor(private readonly dependencies: ReviewDependencies) {}
  async review(input: unknown) {
    const request = reviewRequestSchema.parse(input);
    const built =
      request.mode === "BUILD_AND_REVIEW"
        ? await this.dependencies.build(request)
        : null;
    const xdr = built
      ? built.draft.unsignedXdr
      : (request as Extract<ReviewRequest, { mode: "INSPECT_XDR" }>).xdr;
    const analysis = await this.dependencies.analyze(request, xdr);
    const reviewId = this.dependencies.id();
    const reasons = [...analysis.security.eligibility.blockingReasons];
    let artifact: string | null = null;
    if (request.mode === "INSPECT_XDR")
      reasons.push(
        "Inspector is inspection-only and cannot authorize execution.",
      );
    else if (analysis.security.eligibility.eligibleForSigningReview) {
      artifact = this.dependencies.issue(reviewId, analysis);
      if (!artifact)
        reasons.push(
          "Authenticated review issuance is unavailable. Configure a valid server review secret and review again.",
        );
    }
    return reviewResultSchema.parse({
      reviewId,
      mode: request.mode,
      draft: built?.draft ?? null,
      originalXdr: xdr,
      preparedXdr:
        analysis.intelligence.simulation.prepared?.unsignedXdr ?? null,
      analysis,
      artifact,
      expiresAt: analysis.security.expiresAt,
      eligibility: {
        eligibleForSigningReview: !!artifact && reasons.length === 0,
        blockingReasons: reasons,
      },
      limitations: [
        ...analysis.security.limitations,
        "An authenticated review is reusable until expiry; it is not ownership proof, a wallet signature or permission to sign or submit.",
        "This review endpoint does not sign or submit. Execution requires separate explicit approvals and current account, ledger and wallet checks.",
      ],
    });
  }
}
