"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-md w-full border border-rose-200 rounded-lg p-6 bg-rose-50 text-sm">
        <h1 className="font-semibold text-base mb-2">Something went wrong</h1>
        <p className="text-slate-700 mb-3">
          An unexpected error occurred. The team has been notified.
        </p>
        <button
          onClick={reset}
          className="rounded-md bg-slate-900 text-white px-3 py-1.5 text-sm"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
