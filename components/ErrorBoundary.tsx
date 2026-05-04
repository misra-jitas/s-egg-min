"use client";

import { useEffect } from "react";
import { boundaryCopy } from "@/lib/auth/copy";

export function ErrorBoundary({
  error,
  reset,
  body,
  size = "sm",
}: {
  error: Error & { digest?: string };
  reset: () => void;
  body: string;
  size?: "sm" | "md";
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  const wrapperWidth = size === "md" ? "max-w-md" : "max-w-sm";
  const padding = size === "md" ? "p-6" : "p-4";
  const headingSize = size === "md" ? "text-base" : "";
  return (
    <main className="min-h-screen flex items-center justify-center px-6">
      <div
        className={`${wrapperWidth} w-full border border-rose-200 rounded-lg ${padding} bg-rose-50 text-sm`}
      >
        <h1 className={`font-semibold mb-2 ${headingSize}`}>{boundaryCopy.errorTitle}</h1>
        <p className="text-slate-700 mb-3">{body}</p>
        <button
          onClick={reset}
          className="rounded-md bg-slate-900 text-white px-3 py-1.5 text-sm"
        >
          {boundaryCopy.errorRetry}
        </button>
      </div>
    </main>
  );
}
