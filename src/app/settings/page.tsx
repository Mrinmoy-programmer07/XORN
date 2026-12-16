import type { Metadata } from "next";
import { Settings2 } from "lucide-react";
import { DevelopmentState } from "@/components/layout/development-state";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <DevelopmentState
      icon={Settings2}
      title="Settings"
      description="Testnet by default. Explicit boundaries at every step."
    >
      <p>
        The MVP is configured for Stellar Testnet only. This reflects
        application configuration, not a live RPC or wallet connection.
      </p>
      <p>
        Varial wallet sessions are managed in the shared header. Security policy
        controls are planned. No settings are saved here, and no Mainnet switch
        is provided.
      </p>
      <p>
        Future account, network, transaction or policy changes and stale
        simulation evidence will invalidate the previous review before signing
        or submission.
      </p>
    </DevelopmentState>
  );
}
