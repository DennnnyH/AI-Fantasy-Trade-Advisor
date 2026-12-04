import type { DashboardPayload } from "@/lib/types";

export function SourceBanner({ data }: { data: Pick<DashboardPayload, "mode" | "notice" | "espnError" | "stale"> }) {
  const real = data.mode === "espn";
  return (
    <div
      className={
        real
          ? "rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-100"
          : "rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100"
      }
    >
      <p className="font-medium">{real ? "Real ESPN data" : "Demo data"}</p>
      <p className="mt-1 opacity-80">{data.notice}</p>
      {data.espnError ? <p className="mt-1 opacity-80">ESPN: {data.espnError}</p> : null}
    </div>
  );
}
