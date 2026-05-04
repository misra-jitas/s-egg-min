export default function Loading() {
  return (
    <main className="min-h-screen flex flex-col">
      <div aria-hidden="true" className="border-b border-slate-200 px-6 py-4">
        <div className="h-6 w-40 bg-slate-100 rounded animate-pulse" />
      </div>
      <div className="flex-1 max-w-2xl mx-auto w-full px-6 py-8 space-y-3">
        <div className="h-6 w-24 bg-slate-100 rounded animate-pulse" />
        <div className="h-9 bg-slate-100 rounded animate-pulse" />
        <div className="h-32 bg-slate-100 rounded animate-pulse" />
      </div>
    </main>
  );
}
