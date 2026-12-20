import Link from "next/link";

const modes = [
  {
    href: "/transactions",
    name: "Secure Transactions",
    line: "Build a native XLM transfer, declare your intent, simulate, review, then sign with Varial. Signing and submission are separate approvals.",
    needs: "Varial wallet",
  },
  {
    href: "/inspector",
    name: "Transaction Inspector",
    line: "Paste an envelope and read it. Inspection only; it can never sign or submit.",
    needs: "No wallet",
  },
  {
    href: "/playground",
    name: "Security Playground",
    line: "Six predefined unsigned Testnet scenarios with real analysis, including ones built to fail.",
    needs: "No wallet",
  },
] as const;

/** The three product modes as an editorial grid of lifting cards. */
export function Modes() {
  return (
    <section className="px-modes" aria-labelledby="modes-title">
      <div className="px-section-head">
        <p className="px-kicker" aria-hidden="true">
          <span className="px-num">05</span>
        </p>
        <h2 id="modes-title" className="px-h2">
          Three ways in
        </h2>
      </div>
      <ul className="px-mode-grid">
        {modes.map((mode, index) => (
          <li key={mode.href} style={{ "--i": index } as React.CSSProperties}>
            <Link href={mode.href} className="px-card px-mode">
              <span className="px-mode-no px-num" aria-hidden="true">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="px-mode-name">{mode.name}</span>
              <span className="px-mode-line">{mode.line}</span>
              <span className="px-mode-foot">
                <span className="px-tag">{mode.needs}</span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
