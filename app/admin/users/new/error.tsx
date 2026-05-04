"use client";

import { useEffect } from "react";

export default function ErrorPage({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div className="max-w-sm w-full border border-rose-200 rounded-lg p-4 bg-rose-50 text-sm">
        <h1 className="font-semibold mb-2">Something went wrong</h1>
        <button onClick={reset} className="rounded-md bg-slate-900 text-white px-3 py-1.5 text-sm mt-2">
          Try again
        </button>
      </div>
    </main>
  );
}
