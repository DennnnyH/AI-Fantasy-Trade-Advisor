import { DashboardView } from "@/components/dashboard-view";

export default function LivePage() {
  return (
    <div className="space-y-4">
      <h2 className="text-2xl font-semibold">Live games</h2>
      <p className="text-sm text-muted-foreground">
        The tracker below uses the same simulated slate as the dashboard. A live NBA provider is
        not connected.
      </p>
      <DashboardView />
    </div>
  );
}
