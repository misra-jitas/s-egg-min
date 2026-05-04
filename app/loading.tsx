export default function Loading() {
  return (
    <section className="min-h-screen flex flex-col">
      <div aria-hidden="true" className="border-b border-slate-200 px-6 py-4">
        <div className="h-6 w-40 bg-slate-100 rounded animate-pulse" />
      </div>
      <main className="flex-1 flex items-center justify-center px-6">
        <div className="max-w-xl text-center space-y-4">
          <div className="h-10 w-72 mx-auto bg-slate-100 rounded animate-pulse" />
          <div className="h-4 w-48 mx-auto bg-slate-100 rounded animate-pulse" />
          <div className="h-10 w-32 mx-auto bg-slate-100 rounded animate-pulse" />
        </div>
      </main>
    </section>
  );
}
