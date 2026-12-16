import type { Metadata } from "next";
import { TransactionInspector } from "@/components/inspector/transaction-inspector";

export const metadata: Metadata = {
  title: "Transaction Inspector",
};

export default function InspectorPage() {
  return (
    <div className="page-content">
      <h1 className="page-title">Transaction Inspector</h1>
      <p className="page-description">
        Inspect transaction structure. Keep the evidence in context.
      </p>
      <TransactionInspector />
    </div>
  );
}
