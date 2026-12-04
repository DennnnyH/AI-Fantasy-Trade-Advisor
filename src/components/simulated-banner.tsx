export function SimulatedBanner({ notice }: { notice: string }) {
  return (
    <div className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
      <p className="font-medium">Simulated data</p>
      <p className="mt-1 text-amber-100/80">{notice}</p>
    </div>
  );
}
