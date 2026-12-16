import type { AssetAggregate } from "@/core/analysis";
import { fromAggregateBaseUnits } from "@/utils/amount";
export function AssetSummary({
  aggregates,
}: {
  aggregates: readonly AssetAggregate[];
}) {
  return (
    <section aria-labelledby="asset-summary-title">
      <h3 id="asset-summary-title">Supported movement totals</h3>
      {!aggregates.length && (
        <p>
          Totals are unavailable. Missing movement evidence is not a zero
          balance change.
        </p>
      )}
      {aggregates.map((row) => (
        <div key={row.asset.contractId} className="analysis-asset-summary">
          <p>
            {row.asset.symbol} / {row.completeness}. Transaction fee estimates
            are separate.
          </p>
          <dl className="transaction-summary">
            <div>
              <dt>Gross supported outflow</dt>
              <dd>
                {fromAggregateBaseUnits(
                  row.supportedOutflow,
                  row.asset.decimals,
                )}{" "}
                {row.asset.symbol} ({row.supportedOutflow} base units)
              </dd>
            </div>
            <div>
              <dt>Supported inflow</dt>
              <dd>
                {fromAggregateBaseUnits(
                  row.supportedInflow,
                  row.asset.decimals,
                )}{" "}
                {row.asset.symbol}
              </dd>
            </div>
            <div>
              <dt>Supported net change / base units</dt>
              <dd>{row.supportedNet}</dd>
            </div>
            <div>
              <dt>Total predicted outflow</dt>
              <dd>
                {row.predictedOutflow === null
                  ? "Unknown: incomplete evidence"
                  : `${fromAggregateBaseUnits(row.predictedOutflow, row.asset.decimals)} ${row.asset.symbol}`}
              </dd>
            </div>
            <div>
              <dt>Unique outflow recipients</dt>
              <dd>
                {row.uniqueRecipients.length
                  ? row.uniqueRecipients.map((address) => (
                      <span className="analysis-mono" key={address}>
                        {address}
                      </span>
                    ))
                  : "None among supported events; not proof of no recipients."}
              </dd>
            </div>
          </dl>
          {row.limitations.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </div>
      ))}
    </section>
  );
}
