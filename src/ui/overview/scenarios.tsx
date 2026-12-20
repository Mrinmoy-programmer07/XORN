import Link from "next/link";
import { scenarios } from "@/core/playground/registry";
import { CardRail } from "@/ui/components/card-rail";

const outcome: Record<(typeof scenarios)[number]["expected"], string> = {
  NO_FLAGS: "No flags",
  HIGH_RISK: "High risk",
  SIMULATION_FAILED: "Simulation failed",
  BINDING_REJECTED: "Binding rejected",
};

/** The six predefined Playground scenarios on a floating card rail. */
export function Scenarios() {
  return (
    <section className="px-scenarios" aria-labelledby="scenarios-title">
      <div className="px-section-head">
        <p className="px-kicker" aria-hidden="true">
          <span className="px-num">04</span>
        </p>
        <h2 id="scenarios-title" className="px-h2">
          Six scenarios, one of them honest
        </h2>
        <p className="px-lede">
          Predefined unsigned Testnet scenarios. Each shows its designed outcome
          here; the real result only exists after you run it, and the two are
          reported separately.
        </p>
      </div>
      <CardRail label="Playground scenarios">
        {scenarios.map((scenario) => (
          <article
            key={scenario.id}
            className="px-card px-scenario"
            data-alarm={scenario.expected !== "NO_FLAGS" || undefined}
          >
            <p className="px-card-kicker">{scenario.category}</p>
            <h3 className="px-h3">{scenario.title}</h3>
            <p>{scenario.description}</p>
            <p className="px-scenario-outcome">
              Designed outcome: <strong>{outcome[scenario.expected]}</strong>
              {scenario.ruleIds.length > 0 && (
                <span className="px-num"> {scenario.ruleIds.join(", ")}</span>
              )}
            </p>
            <Link href="/playground" className="px-link">
              Run it in the Playground
            </Link>
          </article>
        ))}
      </CardRail>
    </section>
  );
}
