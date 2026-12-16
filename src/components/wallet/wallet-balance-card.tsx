"use client";
import { useWallet } from "@/providers/wallet-provider";
import { fromBaseUnits } from "@/utils/amount";
export function WalletBalanceCard() {
  const { state } = useWallet();
  const account = state.account?.account;
  return (
    <section
      className="wallet-balances"
      aria-label="Account balances"
      aria-busy={state.balanceStatus === "LOADING"}
    >
      <h3>Account balances</h3>
      {state.balanceStatus === "LOADING" ? (
        <p role="status">Retrieving Testnet account…</p>
      ) : !account ? (
        <p>Balances unavailable. No amount is assumed.</p>
      ) : !account.exists ? (
        <>
          <p>
            Your Varial wallet is connected, but this account has not been
            funded on Stellar Testnet.
          </p>
          <p>
            Use the{" "}
            <a
              href="https://laboratory.stellar.org/account/fund"
              target="_blank"
              rel="noreferrer"
            >
              official Testnet funding tools
            </a>
            , then refresh. XORN does not fund accounts.
          </p>
        </>
      ) : (
        <>
          <p>Funded Testnet account · classic asset totals</p>
          <ul>
            {account.balances.map((balance) => (
              <li
                key={
                  balance.asset.kind === "NATIVE"
                    ? "native"
                    : `${balance.asset.code}:${balance.asset.issuer}`
                }
              >
                <strong>
                  {fromBaseUnits(balance.total, 7)}{" "}
                  {balance.asset.kind === "NATIVE" ? "XLM" : balance.asset.code}
                </strong>
                {balance.asset.kind === "CLASSIC" && (
                  <>
                    <span className="wallet-address">
                      Issuer: {balance.asset.issuer}
                    </span>
                    <span>
                      Trustline authorization:{" "}
                      {balance.trustline?.authorized === null
                        ? "unknown"
                        : balance.trustline?.authorized
                          ? "authorized"
                          : "not authorized"}
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
          {account.unsupportedBalances.length > 0 && (
            <p>
              {account.unsupportedBalances.length} unsupported balance entries
              are not displayed as totals.
            </p>
          )}
          <p>
            Total balances are not spendable funds. Arbitrary Soroban token
            balances are unavailable.
          </p>
        </>
      )}
      {state.lastRefreshed && (
        <p>
          Retrieved{" "}
          <time dateTime={state.lastRefreshed}>
            {new Date(state.lastRefreshed).toISOString()}
          </time>
        </p>
      )}
    </section>
  );
}
