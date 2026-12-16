"use client";
import type { AuthorizationEntry, AuthorizationNode } from "@/core/analysis";
import { CopyEvidence } from "@/components/transactions/copy-evidence";
function ScopeNode({
  node,
  depth = 0,
}: {
  node: AuthorizationNode;
  depth?: number;
}) {
  if (depth > 8)
    return <p>Depth limit reached; inspect the raw authorization.</p>;
  return (
    <li>
      <details open={depth === 0}>
        <summary>
          {node.functionName ?? node.invocationType} / {node.support}
        </summary>
        <p>
          Authorizing identity:{" "}
          <span className="analysis-mono">{node.authorizer ?? "Unknown"}</span>
        </p>
        {node.contractId && (
          <>
            <p className="analysis-mono">{node.contractId}</p>
            <CopyEvidence
              label="Copy contract address"
              value={node.contractId}
            />
          </>
        )}
        <details>
          <summary>Decoded arguments ({node.arguments.length})</summary>
          <pre tabIndex={0}>{JSON.stringify(node.arguments, null, 2)}</pre>
          {node.arguments.every((arg) => arg.supported) && (
            <CopyEvidence
              label="Copy supported arguments"
              value={JSON.stringify(node.arguments)}
            />
          )}
        </details>
        <a href={`#evidence-${node.evidence[0]}`}>
          View supporting authorization evidence
        </a>
        {node.limitations.map((text) => (
          <p key={text}>{text}</p>
        ))}
        {node.children.length > 0 && (
          <ul className="authorization-children">
            {node.children.map((child) => (
              <ScopeNode key={child.id} node={child} depth={depth + 1} />
            ))}
          </ul>
        )}
      </details>
    </li>
  );
}
export function AuthorizationTree({
  entries,
}: {
  entries: readonly AuthorizationEntry[];
}) {
  return (
    <div className="authorization-trees">
      {entries.map((entry) => (
        <section key={entry.id} aria-label="Recorded authorization entry">
          <p>
            <strong>{entry.credentialType}</strong> / REQUESTED /{" "}
            {entry.support}
          </p>
          <p>
            Identity:{" "}
            <span className="analysis-mono">
              {entry.authorizer ?? "Unavailable"}
            </span>{" "}
            ({entry.identitySource})
          </p>
          <p>
            Signature state: {entry.signatureState}. No signature validity is
            established.
          </p>
          {entry.nonce !== null && (
            <p>
              Nonce {entry.nonce}; expiration ledger {entry.expirationLedger}.
            </p>
          )}
          {entry.root ? (
            <ul className="authorization-root">
              <ScopeNode node={entry.root} />
            </ul>
          ) : (
            <p>
              Authorization tree unavailable or outside supported limits. Raw
              entry is preserved.
            </p>
          )}
          {entry.limitations.map((text) => (
            <p key={text}>{text}</p>
          ))}
        </section>
      ))}
    </div>
  );
}
