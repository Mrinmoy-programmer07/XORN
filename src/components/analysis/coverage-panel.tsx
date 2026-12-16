import type { AnalysisCoverage } from "@/core/analysis";
export function CoveragePanel({
  coverage,
}: {
  coverage: readonly AnalysisCoverage[];
}) {
  return (
    <section aria-labelledby="analysis-coverage-title">
      <h3 id="analysis-coverage-title">Evidence and analysis coverage</h3>
      <dl className="analysis-coverage">
        {coverage.map((row) => (
          <div key={row.area}>
            <dt>
              {row.area.replaceAll("_", " ")}{" "}
              <span className="analysis-confidence">{row.status}</span>
            </dt>
            <dd>
              {row.explanation}
              {row.limitations.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
