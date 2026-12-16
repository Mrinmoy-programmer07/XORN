import type { DiagnosticEvent } from "@/core/analysis";
export function DiagnosticPanel({
  diagnostics,
}: {
  diagnostics: readonly DiagnosticEvent[];
}) {
  return (
    <section aria-labelledby="diagnostic-analysis-title">
      <h3 id="diagnostic-analysis-title">Diagnostics and investigation</h3>
      {diagnostics.map((item) => (
        <details key={item.id} className="analysis-diagnostic">
          <summary>
            {item.category} / {item.confidence}
          </summary>
          <p>{item.summary}</p>
          {item.original && <pre tabIndex={0}>{item.original}</pre>}
          {item.contractId && (
            <p className="analysis-mono">{item.contractId}</p>
          )}
          <p>{item.action}</p>
          {item.evidence.map((ref) => (
            <a key={ref} href={`#evidence-${ref}`}>
              View supporting evidence
            </a>
          ))}
        </details>
      ))}
    </section>
  );
}
