import Link from "next/link";

export default function NotFound() {
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-md w-full text-center">
        <h1 className="text-4xl font-semibold tracking-tight">Not found</h1>
        <p className="mt-3 text-slate-600">
          We couldn&apos;t find what you were looking for.
        </p>
        <Link
          href="/"
          className="mt-6 inline-block rounded-md bg-slate-900 text-white px-5 py-2.5"
        >
          Back home
        </Link>
      </div>
    </main>
  );
}
