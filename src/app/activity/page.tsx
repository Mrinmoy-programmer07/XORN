import type { Metadata } from "next";
import { ActivityList } from "@/components/activity/activity-list";
import { ConfirmationPanel } from "@/components/transactions/execution-panel";
export const metadata: Metadata = { title: "Local activity" };
export default function ActivityPage() {
  return (
    <div className="page-content">
      <h1 className="page-title">Local activity</h1>
      <ConfirmationPanel />
      <ActivityList />
    </div>
  );
}
