"use client";

import { createContext, useContext } from "react";
import {
  useTestnetPulse,
  type TestnetPulse,
} from "@/ui/hooks/use-testnet-pulse";

const PulseContext = createContext<TestnetPulse>({ status: "CHECKING" });

/** One shared Testnet poll for every live element on the Overview. */
export function PulseProvider({ children }: { children: React.ReactNode }) {
  const pulse = useTestnetPulse();
  return (
    <PulseContext.Provider value={pulse}>{children}</PulseContext.Provider>
  );
}

export function usePulse() {
  return useContext(PulseContext);
}
