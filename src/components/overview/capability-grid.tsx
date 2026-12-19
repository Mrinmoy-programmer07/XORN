import { Braces, Fingerprint, GitBranch, ScanLine } from "lucide-react";
import { GlassPanel } from "@/components/ui/glass-panel";

export function CapabilityGrid() {
  return (
    <section className="capabilities" aria-labelledby="capabilities-title">
      <div className="section-heading">
        <h2 id="capabilities-title">
          Less blind trust.
          <br />
          <span className="muted">More understanding.</span>
        </h2>
        <div>
          <span className="planned-label">Supported analysis scope</span>
          <p>
            The infrastructure for a more
            <br />
            informed signature.
          </p>
        </div>
      </div>
      <div className="capability-grid">
        <GlassPanel className="capability-card decoder-card">
          <div className="capability-topline">
            <ScanLine size={27} aria-hidden="true" />
            <span>Decoding available</span>
          </div>
          <h3>
            Understand the
            <br />
            transaction.
          </h3>
          <p>
            Decode transaction structure and compare supported predicted asset
            movements before reviewed Testnet execution.
          </p>
          <div className="decoder-visual" aria-hidden="true">
            <span className="code-fragment">XDR</span>
            <div className="decoder-line" />
            <Braces size={48} strokeWidth={1.2} />
            <div className="decoder-fields">
              <span>Source account</span>
              <span>Asset identity</span>
              <span>Recipient</span>
            </div>
          </div>
        </GlassPanel>
        <GlassPanel className="capability-card authorization-card">
          <div className="capability-topline">
            <GitBranch size={27} aria-hidden="true" />
            <span>Authorization evidence available</span>
          </div>
          <h3>
            Follow the
            <br />
            authorization.
          </h3>
          <p>
            Inspect requested permissions and their relationships. A request is
            not a grant.
          </p>
          <div className="authorization-visual" aria-hidden="true">
            <div className="auth-root">
              <GitBranch size={30} />
            </div>
            <div className="auth-branches">
              <span>Contract</span>
              <span>Action</span>
            </div>
          </div>
        </GlassPanel>
        <GlassPanel className="capability-card intent-card">
          <div className="capability-topline">
            <Fingerprint size={27} aria-hidden="true" />
            <span>Intent verification available</span>
          </div>
          <h3>
            Keep intent
            <br />
            independent.
          </h3>
          <p>
            Compare evidence against the recipients, assets, amounts, and
            permissions you declared.
          </p>
          <div className="intent-visual" aria-hidden="true">
            <Fingerprint size={112} strokeWidth={0.8} />
            <span>
              Your declaration.
              <br />
              Your boundaries.
            </span>
          </div>
        </GlassPanel>
      </div>
    </section>
  );
}
