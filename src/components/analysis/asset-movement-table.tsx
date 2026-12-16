import type { AssetMovement } from "@/core/analysis";
export function AssetMovementTable({
  movements,
}: {
  movements: readonly AssetMovement[];
}) {
  return (
    <section aria-labelledby="predicted-movements-title">
      <h3 id="predicted-movements-title">Predicted asset movements</h3>
      {movements.length ? (
        <div
          className="analysis-table-scroll"
          role="region"
          aria-label="Supported predicted movements"
          tabIndex={0}
        >
          <table>
            <caption>
              Supported transfer evidence only; confidence is not a safety
              verdict.
            </caption>
            <thead>
              <tr>
                <th scope="col">Asset / amount</th>
                <th scope="col">Sender / recipient</th>
                <th scope="col">Direction / evidence</th>
              </tr>
            </thead>
            <tbody>
              {movements.map((row) => (
                <tr key={row.id}>
                  <td>
                    <strong>
                      {row.humanAmount} {row.asset.symbol}
                    </strong>
                    <br />
                    {row.amount} base units
                    <br />
                    <span className="analysis-mono">
                      {row.asset.contractId}
                    </span>
                  </td>
                  <td>
                    <span className="analysis-mono">{row.from}</span>
                    <span className="analysis-transfer-label">to</span>
                    <span className="analysis-mono">{row.to}</span>
                  </td>
                  <td>
                    {row.direction}
                    <br />
                    <span className="analysis-confidence">
                      {row.confidence}
                    </span>
                    <p>{row.explanation}</p>
                    <a href={`#evidence-${row.evidence[0]}`}>
                      View movement evidence
                    </a>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p>
          No supported movements could be established. This does not prove zero
          outflow or no effects.
        </p>
      )}
    </section>
  );
}
