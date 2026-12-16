import type { Metadata } from "next";
import { TransactionWalletWorkspace } from "@/components/wallet/transaction-wallet-workspace";
export const metadata: Metadata = { title: "Transactions" };
export default function TransactionsPage() {
  return <TransactionWalletWorkspace />;
}
