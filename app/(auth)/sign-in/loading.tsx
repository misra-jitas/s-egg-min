export default function Loading() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div
        aria-hidden="true"
        className="border border-slate-200 rounded-lg p-4 max-w-sm w-full space-y-3"
      >
        <div className="h-7 w-24 bg-slate-100 rounded animate-pulse" />
        <div className="h-9 bg-slate-100 rounded animate-pulse" />
        <div className="h-9 bg-slate-100 rounded animate-pulse" />
        <div className="h-9 bg-slate-100 rounded animate-pulse" />
      </div>
    </main>
  );
}
