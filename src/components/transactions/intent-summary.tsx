import type { IntentSnapshot } from "@/core/transactions/intent";
import { fromBaseUnits } from "@/utils/amount";
export function IntentSummary({ intent }: { intent: IntentSnapshot }) {
  return (
    <section
      className="intent-summary"
      aria-label="Independent transaction intent"
    >
      <h3>Your declared intent</h3>
      <p>
        Recorded from your form before construction. This declaration is
        independent of the resulting XDR; comparison is not implemented yet.
      </p>
      <dl className="transaction-summary">
        <div>
          <dt>Intended recipient</dt>
          <dd>{intent.expectedRecipients[0]}</dd>
        </div>
        <div>
          <dt>Intended amount / maximum asset outflow</dt>
          <dd>
            {fromBaseUnits(intent.expectedAmount, 7)} XLM ·{" "}
            {intent.maximumOutflow} base units
          </dd>
        </div>
        <div>
          <dt>Expected contract</dt>
          <dd>
            {intent.expectedAsset.kind === "CONTRACT"
              ? intent.expectedAsset.contractId
              : "Unavailable"}
          </dd>
        </div>
        <div>
          <dt>Intent snapshot</dt>
          <dd>
            {intent.id} · {intent.createdAt}
          </dd>
        </div>
        {intent.maximumFee && (
          <div>
            <dt>Declared fee limit (not evaluated)</dt>
            <dd>{intent.maximumFee} stroops</dd>
          </div>
        )}
      </dl>
    </section>
  );
}
