"use client";
import { useWallet } from "@/providers/wallet-provider";
import { ConnectWalletButton } from "./connect-wallet-button";
import { WalletBalanceCard } from "./wallet-balance-card";
import { WalletNetworkWarning } from "./wallet-network-warning";
import { WalletStatus } from "./wallet-status";
import { TransactionForm } from "@/components/transactions/transaction-form";
import { ConfirmationPanel } from "@/components/transactions/execution-panel";
export function TransactionWalletWorkspace() {
  const { state, refreshBalances, disconnect } = useWallet();
  return (
    <div className="page-content wallet-workspace">
      <h1 className="page-title">Secure transactions</h1>
      <p className="page-description">
        Connect your account. Keep control of every next step.
      </p>
      <ConfirmationPanel />
      <section
        className="wallet-session-panel"
        aria-labelledby="wallet-session-title"
      >
        <h2 id="wallet-session-title">
          {state.status === "CONNECTED"
            ? "Your Varial account"
            : "Connect to Stellar Testnet"}
        </h2>
        <p>
          Varial shares your public account with XORN. Account balances are
          retrieved independently from verified Stellar Testnet services.
        </p>
        {state.status !== "CONNECTED" ? (
          <>
            <p>
              No wallet is connected. Connect Varial to view your account and
              supported balances.
            </p>
            <ConnectWalletButton label="Connect Varial Wallet" />
          </>
        ) : (
          <>
            <p>
              Connected ·{" "}
              {state.networkStatus === "TESTNET"
                ? "Stellar Testnet"
                : "Unsupported network"}
            </p>
            <p className="wallet-address">{state.address}</p>
            <WalletNetworkWarning />
            {state.networkStatus === "TESTNET" && <WalletBalanceCard />}
            <div className="wallet-actions">
              <button
                className="wallet-action"
                onClick={() => void refreshBalances()}
                disabled={state.balanceStatus === "LOADING"}
              >
                Refresh balances
              </button>
              <button
                className="wallet-text-action"
                onClick={() => void disconnect()}
              >
                Disconnect Wallet
              </button>
            </div>
          </>
        )}
        <WalletStatus />
      </section>
      {state.status === "CONNECTED" && state.networkStatus === "TESTNET" && (
        <TransactionForm />
      )}
      <section className="wallet-next-step">
        <h2>Simulation before security review</h2>
        <p>
          Unsigned native XLM transfers and real Testnet simulation are
          available. Supported movement and authorization intelligence follows
          simulation. Simulate and Verify adds independent intent and security
          policy review. Eligible supported transactions can be signed in Varial
          and submitted with two separate approvals.
        </p>
        <p>The Transaction Inspector remains available without a wallet.</p>
      </section>
    </div>
  );
}
