export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-3 w-28 rounded-full bg-sand" />
      <div className="mt-4 h-10 w-2/3 max-w-md rounded-xl bg-sand/80" />
      <div className="mt-10 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <div key={i} className="h-48 rounded-[var(--radius-card)] bg-sand/50" />
        ))}
      </div>
    </div>
  );
}
