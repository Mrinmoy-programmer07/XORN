import Link from "next/link";

const checks = [
  {
    name: "Decode",
    title: "Read what the envelope says.",
    body: "Paste any Testnet envelope and XORN reads its structure: source, sequence, fee and every operation. Signatures are counted, not verified, and decoding alone never yields a verdict.",
    link: { href: "/inspector", label: "Inspect an envelope" },
  },
  {
    name: "Simulate",
    title: "Run it on real Testnet first.",
    body: "Supported native XLM transfers are built unsigned and simulated on Stellar Testnet. You see predicted asset movements, requested authorization and diagnostics. A request is not a grant.",
    link: { href: "/playground", label: "Try a Playground scenario" },
  },
  {
    name: "Compare",
    title: "Hold it against what you meant.",
    body: "The recipient, asset, amount and limits you declared yourself are compared with the evidence by deterministic rules. Unsupported or missing evidence stays inconclusive, never safe.",
    link: { href: "/docs#security", label: "How the rules decide" },
  },
  {
    name: "Approve",
    title: "Sign only what you reviewed.",
    body: "Only a fresh, eligible review unlocks Varial. Signing and submission are two separate explicit approvals, and any change to account, network, intent or transaction voids the review.",
    link: { href: "/transactions", label: "Create a secure transaction" },
  },
] as const;

/** Four checks as cards that float up and stack as you scroll. */
export function Checks() {
  return (
    <section className="px-checks" aria-labelledby="checks-title">
      <div className="px-checks-head">
        <p className="px-kicker" aria-hidden="true">
          <span className="px-num">03</span>
        </p>
        <h2 id="checks-title" className="px-h2">
          Four checks, one at a time
        </h2>
        <p className="px-lede">
          Supported analysis scope: native XLM SAC transfers on Stellar Testnet.
          Scope and evidence limits remain explicit at every step.
        </p>
      </div>
      <ol className="px-stack">
        {checks.map((check, index) => (
          <li
            key={check.name}
            className="px-stack-item"
            style={{ "--i": index } as React.CSSProperties}
          >
            <article className="px-card px-stack-card">
              <p className="px-stack-no px-num" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </p>
              <div>
                <p className="px-card-kicker">{check.name}</p>
                <h3 className="px-h3">{check.title}</h3>
                <p>{check.body}</p>
                <Link href={check.link.href} className="px-link">
                  {check.link.label}
                </Link>
              </div>
            </article>
          </li>
        ))}
      </ol>
    </section>
  );
}
